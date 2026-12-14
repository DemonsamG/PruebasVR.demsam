/**
 * ============================================================================
 * EPISODIO TUTORIAL: GALERÍA 3D DE GASTRONOMÍA WIXÁRIKA (BiblioVR)
 * Archivo: src/components/wixarika/WixarikaGastronomyExhibition.jsx
 * ============================================================================
 *
 * ¡Bienvenidos a este episodio! En este archivo vamos a construir desde cero
 * la exposición museográfica en 3D dedicada a la gastronomía tradicional del
 * pueblo Wixárika dentro del Museo Virtual Wixárika (BiblioVR).
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Dentro de la sala circular sagrada del museo (el Kalihuey), el muro Este (+X)
 * alberga una colección de platillos ceremoniales y cotidianos Wixárika. Este
 * archivo toma los datos de esos platillos y los transforma en cuadros
 * monumentales tridimensionales completos: marco de madera oscura, filete
 * dorado, fotografía real cargada como textura, medallones ceremoniales
 * Tsikuri en las cuatro esquinas, luminaria superior de galería y cédula
 * museográfica bilingüe (español + lengua Wixárika) debajo de cada obra.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. React básico e intermedio: componentes funcionales, desestructuración de
 *    props con valores por defecto, renderizado condicional (ternario `? :`),
 *    listas con `.map()`, y los hooks `useState`, `useRef` y `useEffect` (con
 *    sus funciones de limpieza para evitar fugas de memoria).
 * 2. Three.js y React Three Fiber (R3F): sistema de coordenadas 3D `[x, y, z]`
 *    en metros, rotaciones en radianes `[rx, ry, rz]`, contenedores `<group>`,
 *    mallas `<mesh>`, geometrías básicas (`boxGeometry`, `planeGeometry`,
 *    `cylinderGeometry`) y materiales PBR (`meshStandardMaterial` con rugosidad
 *    y metalicidad) frente a materiales sin iluminación (`meshBasicMaterial`).
 * 3. Carga de texturas en GPU: cómo usar `THREE.TextureLoader`, corregir el
 *    espacio de color (`SRGBColorSpace`), activar mipmaps para nitidez a
 *    distancia y liberar memoria de video con `texture.dispose()`.
 * 4. Interacción híbrida (escritorio + Visor VR / WebXR): cómo conectar los
 *    eventos del mouse de R3F (`onClick`, `onPointerOver`, `onPointerOut`) y al
 *    mismo tiempo registrar la malla en el sistema de raycasting VR mediante
 *    `obj.userData`, `registerMesh` y `unregisterMesh`.
 * 5. Tipografía 3D accesible: uso de `Text` de `VRText.jsx` (en lugar del Text
 *    genérico de drei) para asegurar legibilidad en visores VR.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lee el catálogo de platillos desde `./wixarikaArtworksData.js`
 *   (`WIXARIKA_GASTRONOMY_DISHES`).
 * - Usa `./TsikuriDiamond.jsx` para los rombos ceremoniales ("Ojos de Dios")
 *   en las esquinas de cada cuadro.
 * - Usa `./VRText.jsx` para renderizar los títulos y nombres sagrados en 3D.
 * - Dispara efectos de sonido táctiles al seleccionar una obra mediante
 *   `SoundFX` de `../../services/audioService.js`.
 * - Notifica la selección al componente padre a través de `onSelectArtwork`,
 *   permitiendo abrir la ficha ampliada (`WixarikaArtworkModal.jsx`).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// SECCIÓN 1: IMPORTACIONES
// ----------------------------------------------------------------------------

// Importamos React junto con tres hooks fundamentales:
// - useState: guarda datos reactivos que, al cambiar, vuelven a dibujar el componente.
// - useEffect: ejecuta tareas secundarias (cargar imágenes, suscribir eventos) después del render.
// - useRef: guarda una referencia directa a un objeto real en memoria (aquí, una malla 3D de Three.js)
//   sin provocar un nuevo renderizado cuando cambia.
import React, { useState, useEffect, useRef } from 'react';
// Importamos el componente `Text` propio del proyecto (`VRText.jsx`).
// Regla clave de BiblioVR: siempre usamos este wrapper en vez del de `@react-three/drei`,
// porque garantiza alto contraste y legibilidad dentro de visores de Realidad Virtual.
import { Text } from './VRText.jsx';
// Importamos todo el motor gráfico 3D Three.js bajo el alias `THREE` para acceder a
// utilidades como `TextureLoader` y constantes de espacio de color/filtros de textura.
import * as THREE from 'three';
// Importamos el servicio de efectos de sonido (`SoundFX`) para dar retroalimentación
// auditiva ("clic") cuando el visitante toca o selecciona un cuadro.
import { SoundFX } from '../../services/audioService.js';
// Importamos el arreglo de datos con los platillos gastronómicos Wixárika
// (cada objeto trae id, título en español, nombre nativo, ruta de imagen, descripción, etc.).
import { WIXARIKA_GASTRONOMY_DISHES } from './wixarikaArtworksData.js';
// Importamos el subcomponente decorativo `TsikuriDiamond`, que dibuja el rombo
// ceremonial Wixárika (Tsikuri u "Ojo de Dios") para las esquinas del marco.
import { TsikuriDiamond } from './TsikuriDiamond.jsx';

// ----------------------------------------------------------------------------
// SECCIÓN 2: SUBCOMPONENTE DE CUADRO INDIVIDUAL (GastronomyFrame)
// ----------------------------------------------------------------------------

/**
 * Cuadro monumental 3D de platillo tradicional Wixárika
 * Diseñado con la misma escala, altura, materialidad y elegancia museográfica
 * que los cuadros de Deidades y Fiestas del Kalihuey.
 *
 * Recibe sus propiedades (props) desestructuradas directamente en los parámetros:
 * - dish: objeto con la información del platillo (id, title, nativeName, image, etc.).
 * - position: arreglo [x, y, z] en metros donde se colocará el cuadro en la sala.
 * - rotation: arreglo [rx, ry, rz] en radianes que define hacia dónde mira el cuadro.
 * - width: ancho del lienzo en metros (por defecto 1.45 m si el padre no lo especifica).
 * - height: alto del lienzo en metros (por defecto 1.15 m si el padre no lo especifica).
 * - onSelect: función callback que avisa al padre cuando el visitante selecciona el cuadro.
 * - registerMesh: función del sistema VR para registrar la malla como "interactuable" por el rayo.
 * - unregisterMesh: función para dar de baja la malla cuando el componente se desmonta.
 */
function GastronomyFrame({
  dish,
  position,
  rotation,
  width = 1.45,
  height = 1.15,
  onSelect,
  registerMesh,
  unregisterMesh
}) {
  // Referencia (`useRef`) que apuntará a la instancia `THREE.Mesh` del lienzo fotográfico.
  // La necesitamos para inyectarle metadatos (`userData`) y registrarla en el raycaster VR.
  const meshRef = useRef();
  // Estado para guardar la textura 3D (`THREE.Texture`) una vez descargada la fotografía.
  // Empieza en `null` mientras la imagen termina de cargar.
  const [texture, setTexture] = useState(null);
  // Estado booleano que indica si el cursor del mouse o el rayo VR está apuntando al cuadro.
  // Cuando es `true`, el marco y el bisel dorado se iluminan para dar feedback visual.
  const [isHovered, setIsHovered] = useState(false);

  // --------------------------------------------------------------------------
  // EFECTO 1: Carga asíncrona de la fotografía del platillo como textura 3D
  // --------------------------------------------------------------------------
  // Este `useEffect` se ejecuta al montar el cuadro y cada vez que cambie la URL `dish?.image`.
  useEffect(() => {
    // Bandera de seguridad: si el componente se desmonta antes de que termine la descarga,
    // evitamos llamar a `setTexture` sobre un componente que ya no existe.
    let isMounted = true;
    // Creamos un cargador de texturas de Three.js (convierte archivos PNG/JPG en texturas WebGL).
    const loader = new THREE.TextureLoader();
    // Permitimos carga CORS anónima para evitar bloqueos de seguridad en el navegador/canvas WebGL.
    loader.setCrossOrigin('anonymous');

    // Usamos encadenamiento opcional (`dish?.image`) por si `dish` fuera nulo o no tuviera imagen.
    if (dish?.image) {
      // Iniciamos la descarga asíncrona de la imagen:
      // 1er argumento: URL de la foto.
      // 2do argumento: callback de éxito que recibe la textura lista (`tex`).
      // 3er argumento: callback de progreso (aquí `undefined` porque no mostramos barra).
      // 4to argumento: callback de error por si falla la red o no existe el archivo.
      loader.load(
        dish.image,
        (tex) => {
          // Si el usuario ya salió de esta vista antes de terminar la carga, cancelamos.
          if (!isMounted) return;
          // Indicamos a Three.js que la foto viene en espacio de color estándar sRGB
          // (sin esto, los colores se verían lavados o demasiado oscuros en WebGL).
          tex.colorSpace = THREE.SRGBColorSpace;
          // Filtro de minificación trilineal: suaviza la imagen cuando se ve desde lejos sin parpadeos.
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          // Filtro de magnificación lineal: suaviza los píxeles cuando el visitante se acerca mucho.
          tex.magFilter = THREE.LinearFilter;
          // Generamos mipmaps (versiones reducidas precalculadas en GPU) para rendimiento y nitidez.
          tex.generateMipmaps = true;
          // Guardamos la textura configurada en el estado para que React re-renderice el lienzo.
          setTexture(tex);
        },
        undefined,
        // Si la imagen falla al cargar, avisamos en consola sin romper toda la escena 3D.
        (err) => console.warn(`[GastronomyFrame] Error cargando imagen ${dish.image}:`, err)
      );
    }

    // Función de limpieza ("cleanup") del useEffect: React la corre al desmontar el cuadro
    // o antes de volver a ejecutar el efecto si cambia `dish?.image`.
    return () => {
      // Marcamos como desmontado para ignorar respuestas tardías del loader.
      isMounted = false;
      // Si había una textura cargada en memoria de la tarjeta gráfica (VRAM), la liberamos
      // con `.dispose()` para prevenir fugas de memoria en visores VR con RAM limitada.
      if (texture) texture.dispose();
    };
  }, [dish?.image]);

  // --------------------------------------------------------------------------
  // EFECTO 2: Registro de la malla en el sistema de interacción VR (Raycaster)
  // --------------------------------------------------------------------------
  // En Realidad Virtual, el visor o los controles disparan un rayo invisible ("raycaster")
  // que busca objetos 3D registrados para saber a qué está apuntando el visitante.
  useEffect(() => {
    // Si la malla 3D todavía no está montada en `meshRef.current`, salimos de inmediato.
    if (!meshRef.current) return;
    // Guardamos la referencia en una constante local para usarla tanto al registrar como al limpiar.
    const obj = meshRef.current;
    // Definimos la acción al seleccionar este cuadro desde VR: sonar clic y notificar al padre.
    const handleClick = () => {
      SoundFX.playClick();
      // `onSelect?.(dish)` invoca la función solo si fue proporcionada por el padre.
      onSelect?.(dish);
    };

    // En Three.js, `obj.userData` es una "mochila" libre donde guardamos metadatos personalizados
    // que el raycaster del museo leerá cuando el rayo del usuario intercepte este cuadro.
    obj.userData = {
      // Identificador único de esta malla interactiva en la escena.
      id: `frame-gastro-${dish.id}`,
      // ID lógico de la obra/platillo dentro del catálogo de datos.
      artworkId: dish.id,
      // Objeto completo del platillo para que otros módulos puedan consultarlo directamente.
      artwork: dish,
      // Handler para clic convencional o disparador del control VR.
      onClick: handleClick,
      // Handler alias para selección por mirada fija ("gaze / fuse") en modo VR sin controles.
      onSelect: handleClick,
      // Cuando el rayo VR entra sobre el cuadro, activamos el estado visual de resaltado.
      onPointerEnter: () => setIsHovered(true),
      // Cuando el rayo VR sale del cuadro, apagamos el resaltado.
      onPointerLeave: () => setIsHovered(false)
    };

    // Damos de alta la malla en el registro central de objetos interactivos del museo.
    registerMesh?.(obj);
    // Al desmontar el cuadro (o si cambian sus dependencias), damos de baja la malla
    // para que el raycaster no intente evaluar objetos fantasmas.
    return () => {
      unregisterMesh?.(obj);
    };
  }, [dish, onSelect, registerMesh, unregisterMesh]);

  // Manejador de clic directo para interacción con mouse/pantalla táctil de React Three Fiber.
  const handleClick = () => {
    // Reproducimos el sonido corto de confirmación.
    SoundFX.playClick();
    // Enviamos los datos del platillo seleccionado hacia arriba (al componente padre).
    onSelect?.(dish);
  };

  // --------------------------------------------------------------------------
  // RENDERIZADO 3D (JSX de React Three Fiber)
  // --------------------------------------------------------------------------
  // Todas las piezas hijas usan coordenadas locales relativas al centro del cuadro [0, 0, 0].
  // Ejes en Three.js: X = izquierda(-)/derecha(+), Y = abajo(-)/arriba(+), Z = atrás(-)/frente(+).
  return (
    <group position={position} rotation={rotation}>
      {/* 1. Marco exterior monumental de madera oscura tallada (idéntico a deidades).
          Se ubica ligeramente hacia atrás en Z (-0.025 m) para quedar detrás del lienzo. */}
      <mesh position={[0, 0, -0.025]}>
        {/* Caja 3D: más ancha y alta que el lienzo (+0.18 m) para formar el borde del marco, con 5 cm de grosor */}
        <boxGeometry args={[width + 0.18, height + 0.18, 0.05]} />
        {/* Material PBR que reacciona a las luces de la sala: al pasar el puntero cambia a tono ámbar cálido (#b45309) */}
        <meshStandardMaterial
          color={isHovered ? '#b45309' : '#2d1a0e'}
          roughness={0.70}
          metalness={0.12}
        />
      </mesh>

      {/* 2. Filete ceremonial biselado en oro Kauyumari.
          Es una capa intermedia (Z = -0.005 m) entre la madera y la foto que aporta un borde metálico elegante. */}
      <mesh position={[0, 0, -0.005]}>
        {/* Sobresale 6 cm alrededor del lienzo y tiene 2.5 cm de profundidad */}
        <boxGeometry args={[width + 0.06, height + 0.06, 0.025]} />
        {/* Alta metalicidad (0.75) y baja rugosidad (0.35) para reflejar la luz como oro bruñido; brilla más en hover */}
        <meshStandardMaterial
          color={isHovered ? '#ffd700' : '#d4af37'}
          roughness={0.35}
          metalness={0.75}
        />
      </mesh>

      {/* 3. Lienzo con fotografía real del alimento tradicional.
          Esta es la malla interactiva principal: conecta `ref={meshRef}` para VR y eventos R3F para mouse.
          Se coloca al frente en Z = +0.010 m para evitar "Z-fighting" (parpadeo por planos superpuestos). */}
      <mesh
        ref={meshRef}
        position={[0, 0, 0.010]}
        onClick={handleClick}
        onPointerOver={() => setIsHovered(true)}
        onPointerOut={() => setIsHovered(false)}
      >
        {/* Plano rectangular 2D con las dimensiones exactas de la fotografía */}
        <planeGeometry args={[width, height]} />
        {/* Renderizado condicional: si la textura ya cargó la mostramos con colores fieles (`toneMapped={false}`
            evita que el motor altere la exposición de la foto); mientras carga mostramos un fondo café oscuro */}
        {texture ? (
          <meshBasicMaterial map={texture} toneMapped={false} />
        ) : (
          <meshBasicMaterial color="#2d1d12" />
        )}
      </mesh>

      {/* 4. Medallones ceremoniales en las 4 esquinas (Turquesa y Oro como en Deidades).
          Se agrupan en Z = +0.022 m para flotar limpiamente por delante del lienzo. */}
      <group position={[0, 0, 0.022]}>
        {/* Esquina superior izquierda: desplazada hacia -X y +Y, metida 5 cm hacia adentro del borde */}
        <TsikuriDiamond
          size={0.062}
          position={[-width / 2 + 0.050, height / 2 - 0.050, 0]}
          colors={['#0284c7', '#d4af37', '#ffffff']}
        />
        {/* Esquina superior derecha: desplazada hacia +X y +Y */}
        <TsikuriDiamond
          size={0.062}
          position={[width / 2 - 0.050, height / 2 - 0.050, 0]}
          colors={['#0284c7', '#d4af37', '#ffffff']}
        />
        {/* Esquina inferior izquierda: desplazada hacia -X y -Y */}
        <TsikuriDiamond
          size={0.062}
          position={[-width / 2 + 0.050, -height / 2 + 0.050, 0]}
          colors={['#0284c7', '#d4af37', '#ffffff']}
        />
        {/* Esquina inferior derecha: desplazada hacia +X y -Y */}
        <TsikuriDiamond
          size={0.062}
          position={[width / 2 - 0.050, -height / 2 + 0.050, 0]}
          colors={['#0284c7', '#d4af37', '#ffffff']}
        />
      </group>

      {/* 5. Luminaria de galería superior (idéntica a luminaria_galeria en Deidades).
          Se coloca 12 cm por encima del borde superior del cuadro y 15 cm proyectada hacia adelante (+Z). */}
      <group position={[0, height / 2 + 0.12, 0.15]}>
        {/* Brazo de montaje en oro: cilindro delgado inclinado 0.45 rad en X que une el foco al marco */}
        <mesh position={[0, -0.04, -0.07]} rotation={[0.45, 0, 0]}>
          {/* args: [radioSuperior, radioInferior, longitud, segmentosRadiales] */}
          <cylinderGeometry args={[0.010, 0.010, 0.16, 12]} />
          <meshStandardMaterial color="#d4af37" roughness={0.3} metalness={0.8} />
        </mesh>
        {/* Cabezal de foco de galería: cilindro acostado horizontalmente rotándolo 90 grados (Math.PI / 2) en Z */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          {/* Su longitud equivale al 42% del ancho del cuadro para guardar proporción visual */}
          <cylinderGeometry args={[0.024, 0.024, width * 0.42, 16]} />
          <meshStandardMaterial color="#b45309" roughness={0.35} metalness={0.7} />
        </mesh>
        {/* Difusor luminoso cálido: plano brillante en la cara inferior del foco simulando luz encendida sin costo de GPU */}
        <mesh position={[0, -0.018, 0]}>
          <planeGeometry args={[width * 0.38, 0.022]} />
          <meshBasicMaterial color="#fffbeb" />
        </mesh>
      </group>

      {/* 6. Placa / Cédula Museográfica institucional debajo del cuadro (como placa_deidad).
          Se ubica 20 cm debajo del borde inferior del lienzo y sobresale 1.5 cm en Z. */}
      <group position={[0, -height / 2 - 0.20, 0.015]}>
        {/* Soporte de madera oscura: base sólida de 2 cm de grosor que enmarca la ficha */}
        <mesh position={[0, 0, -0.004]}>
          <boxGeometry args={[width * 0.88, 0.22, 0.02]} />
          <meshStandardMaterial color="#2d1a0e" roughness={0.7} metalness={0.1} />
        </mesh>
        {/* Filete de oro: plano dorado ligeramente adelantado (+0.007 m) que brilla más en hover */}
        <mesh position={[0, 0, 0.007]}>
          <planeGeometry args={[width * 0.84, 0.19]} />
          <meshBasicMaterial color={isHovered ? '#ffd700' : '#d4af37'} />
        </mesh>
        {/* Fondo de cantera beige: superficie clara (+0.009 m) para máximo contraste con las letras */}
        <mesh position={[0, 0, 0.009]}>
          <planeGeometry args={[width * 0.81, 0.16]} />
          <meshBasicMaterial color="#f7f3e8" />
        </mesh>

        {/* Título en español centrado en la mitad superior de la cédula (+0.034 m en Y).
            Usa `Text` de `VRText.jsx` con `maxWidth` para envolver automáticamente si el título es largo. */}
        <Text
          position={[0, 0.034, 0.012]}
          fontSize={0.056}
          color="#1c1917"
          anchorX="center"
          anchorY="middle"
          maxWidth={width * 0.78}
          textAlign="center"
        >
          {dish.title}
        </Text>

        {/* Nombre ceremonial sagrado en lengua Wixárika en la mitad inferior (-0.034 m en Y) en color ámbar */}
        <Text
          position={[0, -0.034, 0.012]}
          fontSize={0.040}
          color="#b45309"
          anchorX="center"
          anchorY="middle"
          maxWidth={width * 0.78}
          textAlign="center"
        >
          {dish.nativeName}
        </Text>
      </group>
    </group>
  );
}

// ----------------------------------------------------------------------------
// SECCIÓN 3: COMPONENTE PRINCIPAL DE LA EXPOSICIÓN (WixarikaGastronomyExhibition)
// ----------------------------------------------------------------------------

/**
 * Módulo de Exhibición 3D del Acervo Gastronómico
 * Montado sobre el muro curvado Este (+X) del Museo Wixárika
 * En perfecta armonía arquitectónica con las salas de Deidades y Fiestas.
 *
 * Props que recibe desde la escena del museo:
 * - onSelectArtwork: callback para abrir el modal 3D cuando el visitante elige un platillo.
 * - registerMesh / unregisterMesh: funciones para integrar cada cuadro con el raycaster VR.
 */
export function WixarikaGastronomyExhibition({
  onSelectArtwork,
  registerMesh,
  unregisterMesh
}) {
  // Arreglo de diseño espacial ("layout") que empareja cada uno de los 4 platillos del catálogo
  // con su posición exacta [x, y, z] y su rotación [rx, ry, rz] dentro de la sala circular.
  // - Todos siguen un arco circular en el Muro Este (+X) con radio R ≈ 7.18 m desde el origen.
  // - La altura Y = 2.95 m coincide exactamente con los cuadros de Deidades y Fiestas del Kalihuey.
  // - La rotación en el eje Y (en radianes, entre -1.18 y -1.96) gira cada cuadro suavemente
  //   para que su cara frontal ("normal") apunte directo hacia el centro donde camina el visitante.
  const dishLayout = [
    // Platillo 1 (extremo norte del muro Este, Z negativo)
    { dish: WIXARIKA_GASTRONOMY_DISHES[0], pos: [6.63, 2.95, -2.75], rot: [0, -1.18, 0] },
    // Platillo 2 (centro-norte del muro Este)
    { dish: WIXARIKA_GASTRONOMY_DISHES[1], pos: [7.12, 2.95, -0.94], rot: [0, -1.44, 0] },
    // Platillo 3 (centro-sur del muro Este)
    { dish: WIXARIKA_GASTRONOMY_DISHES[2], pos: [7.12, 2.95, 0.94],  rot: [0, -1.70, 0] },
    // Platillo 4 (extremo sur del muro Este, Z positivo)
    { dish: WIXARIKA_GASTRONOMY_DISHES[3], pos: [6.63, 2.95, 2.75],  rot: [0, -1.96, 0] }
  ];

  return (
    // Contenedor raíz de toda la exhibición ubicado en el origen [0, 0, 0] de la sala
    <group position={[0, 0, 0]}>
      {/* Recorremos `dishLayout` con `.map()` desestructurando cada entrada `{ dish, pos, rot }`
          para instanciar un componente `<GastronomyFrame>` por cada platillo */}
      {dishLayout.map(({ dish, pos, rot }) => {
        // Guardia defensiva: si faltara algún dato en el catálogo, devolvemos `null` (no dibuja nada)
        // en lugar de lanzar una excepción en tiempo de ejecución.
        if (!dish) return null;
        return (
          <GastronomyFrame
            key={dish.id}
            dish={dish}
            position={pos}
            rotation={rot}
            width={1.45}
            height={1.15}
            onSelect={onSelectArtwork}
            registerMesh={registerMesh}
            unregisterMesh={unregisterMesh}
          />
        );
      })}
    </group>
  );
}

// Exportación por defecto adicional a la exportación nombrada de arriba, para permitir
// importar el módulo tanto con `import WixarikaGastronomyExhibition from '...'`
// como con `import { WixarikaGastronomyExhibition } from '...'`.
export default WixarikaGastronomyExhibition;
