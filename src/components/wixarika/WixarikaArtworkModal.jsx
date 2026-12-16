/**
 * ============================================================================
 * EPISODIO TUTORIAL: FICHA MONUMENTAL 3D DE OBRA WIXÁRIKA (BiblioVR)
 * Archivo: src/components/wixarika/WixarikaArtworkModal.jsx
 * ============================================================================
 *
 * ¡Hola y bienvenidos a un nuevo episodio! Hoy vamos a desmenuzar paso a paso
 * el componente que muestra la ficha cultural flotante en 3D cada vez que un
 * visitante del Museo Virtual Wixárika (BiblioVR) selecciona un cuadro de
 * deidades, fiestas tradicionales o gastronomía.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En una biblioteca pública (donde asisten niños, estudiantes y adultos
 * mayores), leer texto pequeño en Realidad Virtual cansa la vista. Por eso,
 * cuando el visitante hace clic o fija la mirada en un cuadro de la sala, este
 * componente abre frente a él un panel monumental estilo museográfico dividido
 * en dos columnas:
 *   - Columna izquierda: fotografía ampliada de la obra con doble marco
 *     (madera de nogal + oro) y su cita bibliográfica (APA) debajo.
 *   - Columna derecha: botón grande de cierre ('X'), título con tamaño
 *     adaptable, subtítulo ceremonial y recuadro de descripción con letra muy
 *     grande cuya altura crece dinámicamente para que nada se encime.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Reglas de los Hooks de React: por qué `useRef`, `useState` y `useEffect`
 *    se declaran SIEMPRE antes de un `if (!artwork) return null;`.
 * 2. Reutilización de texturas GPU y orientación glTF: cómo aprovechar una
 *    textura ya cargada en el modelo 3D (`artwork.texture`) o cargarla desde
 *    URL como respaldo, y por qué `flipY = false` + `scale={[1, -1, 1]}`
 *    colocan la foto al derecho.
 * 3. Bloqueo de raycasting en VR (`isBlocker: true`): cómo hacer que el fondo
 *    del modal "atrape" el rayo del visor para evitar clics accidentales en
 *    los cuadros que quedaron detrás del panel.
 * 4. Maquetación 3D dinámica (Auto-Layout en Three.js): cómo medir la altura
 *    real de un texto renderizado por Troika (`onSync` + `blockBounds`) y
 *    recalcular posiciones verticales y altura total del panel sin superponer
 *    ningún elemento.
 * 5. Operadores modernos de JavaScript: desestructuración con alias
 *    (`texture: directTexture`), encadenamiento opcional (`?.`), fusión nula
 *    (`??`), funciones de orden superior ("currying") y `THREE.MathUtils.clamp`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Es montado y posicionado frente al visitante desde `src/components/MuseumScene.jsx`.
 * - Recibe el objeto `artwork` (con su `texture` ya cargada por `MuseumModel.jsx`
 *   o con su `image` URL desde `wixarikaArtworksData.js`).
 * - Consulta las citas bibliográficas mediante `artworkSourceLabel` de
 *   `./referencesData.js`.
 * - Renderiza todos sus textos con `Text` de `./VRText.jsx` (texto de alto
 *   contraste seguro para visor VR) y su botón de cierre con
 *   `./BadgeCloseButton.jsx`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// SECCIÓN 1: IMPORTACIONES
// ----------------------------------------------------------------------------

// Importamos React y los hooks `useRef` (referencia directa a la malla 3D del fondo),
// `useEffect` (efectos de carga de textura, reinicio de medidas y registro VR) y
// `useState` (guardar textura cargada y alturas medidas en tiempo real).
import React, { useRef, useEffect, useState } from 'react';
// Importamos Three.js completo bajo `THREE` para utilidades matemáticas (`MathUtils.clamp`),
// cargador de texturas (`TextureLoader`) y constantes de renderizado (`DoubleSide`, `SRGBColorSpace`).
import * as THREE from 'three';
// Importamos el componente `Text` adaptado a BiblioVR (asegura legibilidad y color en visores VR).
import { Text } from './VRText.jsx';
// Servicio de sonidos UI del museo (disponible en el módulo para feedback acústico).
import { SoundFX } from '../../services/audioService.js';
// Utilidad de íconos vectoriales Lucide adaptados al espacio 3D VR.
import { LucideVRIcon } from './LucideVRIcon.jsx';
// Botón circular rojo/dorado con cruz 'X' que soporta clic de mouse y progreso de mirada fija (fuse VR).
import { BadgeCloseButton } from './BadgeCloseButton.jsx';
// Función auxiliar que, dado el ID de una obra, devuelve su referencia bibliográfica en formato corto (autor y año).
import { artworkSourceLabel } from './referencesData.js';

// ----------------------------------------------------------------------------
// SECCIÓN 2: CONSTANTES DE DISEÑO, ESCALA Y TIPOGRAFÍA ACCESIBLE
// ----------------------------------------------------------------------------

// Color ceremonial unificado (ámbar oscuro) usado en iconografía y acentos del museo.
const UNIFIED_ICON_COLOR = '#b45309';

// Escala global del modal (1.15 × 1.15 = 1.3225):
// La ficha se alejó dos veces 15 % respecto al visitante (3.28 m → 3.77 m → 4.34 m) para dar
// comodidad visual en gafas VR; al escalarla en la misma proporción conserva su tamaño aparente,
// y además la tipografía se agrandó encima de eso (se ve más grande y descansada que al inicio).
// Se exporta como constante nombrada para que la escena y pruebas conozcan su factor exacto.
export const ARTWORK_MODAL_SCALE = 1.15 * 1.15;
// Tamaños tipográficos (en metros locales antes de `ARTWORK_MODAL_SCALE`) pensados para adultos mayores:
// - titleMin / titleMax: rango dinámico entre el cual encoge o crece el título según su longitud.
// - subtitle: tamaño del subtítulo ceremonial (alias o categoría).
// - description: tamaño amplio de lectura cómoda para el párrafo descriptivo.
export const ARTWORK_MODAL_FONTS = { titleMin: 0.22, titleMax: 0.32, subtitle: 0.17, description: 0.215 };
// Altura mínima garantizada del panel (3.3 m): asegura espacio para la foto (2.46 m) + cita de fuentes debajo.
const MIN_PANEL_HEIGHT = 3.3; // foto (2.46 m) + etiqueta de fuentes debajo
// Margen superior interno (0.42 m): reserva hueco arriba del título para que no choque con el botón 'X'.
const TOP_PAD = 0.42; // espacio sobre el título (deja lugar a la X)
// Margen inferior interno del panel (0.30 m) para que el recuadro de texto respire antes del borde.
const BOTTOM_PAD = 0.3;
// Relleno interno (padding) arriba y abajo del texto dentro de la caja crema de descripción (0.13 m).
const BOX_PAD = 0.13; // margen interno del recuadro de la descripción

// ----------------------------------------------------------------------------
// SECCIÓN 3: SUBCOMPONENTE DE FOTOGRAFÍA 3D (ArtworkPhoto)
// ----------------------------------------------------------------------------

/**
 * Subcomponente para renderizar la fotografía de la obra dentro de la columna izquierda.
 * Prioriza la textura directa ya cargada en la escena 3D (`artwork.texture`) para
 * apertura instantánea sin volver a descargar la imagen; si no está disponible,
 * la descarga desde la URL pública oficial (`url`).
 *
 * Truco importante de Three.js / glTF:
 * En archivos `.glb`/glTF las texturas vienen con `flipY = false` (coordenada V invertida
 * respecto al estándar clásico de WebGL). Por eso aquí aplicamos `scale={[1, -1, 1]}` al plano
 * y también marcamos `tex.flipY = false` al cargar por URL: así ambas fuentes se ven siempre al derecho.
 *
 * Nota de sintaxis JS: `{ texture: directTexture }` renombra la prop `texture` a `directTexture`
 * dentro de la función para distinguirla claramente de `loadedTexture`.
 */
function ArtworkPhoto({ texture: directTexture, url, width = 1.88, height = 2.60 }) {
  // Estado para guardar la textura solo cuando tuvimos que cargarla manualmente desde `url`.
  const [loadedTexture, setLoadedTexture] = useState(null);

  // Efecto encargado de decidir si usamos la textura ya existente o descargamos la URL.
  useEffect(() => {
    // Si el cuadro del modelo GLB ya nos entregó su textura en memoria GPU, no descargamos nada
    // y limpiamos cualquier textura previa del estado local.
    if (directTexture) {
      setLoadedTexture(null);
      return;
    }
    // Si tampoco hay URL de respaldo, no hay nada que cargar.
    if (!url) return;

    // Normalizamos rutas relativas que empiecen con punto (ej. `./img/obra.jpg` → `/img/obra.jpg`)
    // para que el servidor web las resuelva siempre desde la raíz pública sin fallar.
    const cleanUrl = url.startsWith('.') ? url.replace(/^\./, '') : url;
    // Instanciamos el cargador oficial de imágenes de Three.js.
    const loader = new THREE.TextureLoader();
    // Bandera anti-fugas: evita actualizar estado si el usuario cierra el modal mientras carga la foto.
    let isMounted = true;

    // Descargamos la imagen de forma asíncrona.
    loader.load(
      cleanUrl,
      (tex) => {
        // Si el modal ya se cerró antes de completar la descarga, abortamos silenciosamente.
        if (!isMounted) return;
        // Igualamos la convención glTF (`flipY = false`) porque la malla ya tiene `scale={[1, -1, 1]}`.
        tex.flipY = false;
        // Espacio de color sRGB para reproducir fielmente los colores reales de la obra.
        tex.colorSpace = THREE.SRGBColorSpace;
        // Suavizado trilineal con mipmaps cuando la foto se observa desde lejos.
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        // Suavizado bilineal cuando el visitante acerca mucho la vista.
        tex.magFilter = THREE.LinearFilter;
        // Activamos generación automática de mipmaps en la tarjeta gráfica.
        tex.generateMipmaps = true;
        // Filtrado anisotrópico x8: mantiene la foto súper nítida incluso vista desde ángulos oblicuos.
        tex.anisotropy = 8;
        // Guardamos la textura lista en el estado para pintarla en el plano.
        setLoadedTexture(tex);
      },
      undefined,
      // Registramos una advertencia no bloqueante si falla la carga de la imagen.
      (err) => console.warn('Error cargando fotografía de cuadro:', err)
    );

    // Limpieza del efecto al desmontar o al cambiar de obra: desactivamos `isMounted`.
    return () => {
      isMounted = false;
    };
  }, [directTexture, url]);

  // Elegimos la textura activa con el operador lógico OR (`||`): prioridad a `directTexture`;
  // si es falsa/nula, cae en `loadedTexture`.
  const activeTex = directTexture || loadedTexture;

  return (
    // Plano colocado 4 mm al frente (Z = 0.004) y volteado en Y (`scale={[1, -1, 1]}`)
    // para compensar `flipY = false` y mostrar la imagen orientada correctamente.
    <mesh position={[0, 0, 0.004]} scale={[1, -1, 1]}>
      {/* Geometría plana del tamaño exacto solicitado por la columna izquierda */}
      <planeGeometry args={[width, height]} />
      {/* Si ya tenemos textura lista la pintamos sin alteración tonal (`toneMapped={false}`) y por ambas caras;
          mientras carga mostramos un tono arena/cantera suave (#e7dec8) como placeholder elegante */}
      {activeTex ? (
        <meshBasicMaterial
          map={activeTex}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      ) : (
        <meshBasicMaterial color="#e7dec8" side={THREE.DoubleSide} />
      )}
    </mesh>
  );
}


// ----------------------------------------------------------------------------
// SECCIÓN 4: COMPONENTE PRINCIPAL DEL MODAL 3D (WixarikaArtworkModal)
// ----------------------------------------------------------------------------

/**
 * WixarikaArtworkModal - Ventana Monumental para Cuadros de Deidades y Fiestas
 * (y también compatible con fichas de Gastronomía).
 *
 * Distribución estructurada en dos columnas sobre una superficie de cantera clara:
 * - Columna Izquierda (~2.645 m): Fotografía de la obra a gran escala con marco ceremonial
 *   de nogal + bisel de oro y cita bibliográfica (APA) justo debajo de la foto.
 * - Columna Derecha (~4.395 m):
 *   1. Botón circular de cierre ('X') en la esquina superior derecha.
 *   2. Encabezado con título monumental (escala automática para no desbordar) y subtítulo ceremonial.
 *   3. Línea divisoria dorada y recuadro crema de descripción con tipografía grande para VR,
 *      cuya altura se ajusta automáticamente según el texto real medido por Troika.
 * - Fondo sólido de cantera clara con marco de nogal y bisel de oro (`side: THREE.DoubleSide`).
 * - Paleta estricta de alto contraste: `#1c1917` (Stone-900) y `#78350f` (Ámbar sagrado).
 *
 * Props que recibe desde `MuseumScene.jsx`:
 * - artwork: objeto de la obra seleccionada (id, title, alias, category, description, image, texture).
 * - position: posición [x, y, z] en la sala donde flota la ficha (por defecto `[0, 2.25, 0]`).
 * - rotation: orientación [rx, ry, rz] mirando hacia el visitante (por defecto `[0, 0, 0]`).
 * - onClose: callback que cierra la ficha cuando el usuario pulsa el botón 'X'.
 * - registerMesh / unregisterMesh: registro de mallas para el raycaster VR.
 * - hoveredId: ID del elemento que actualmente apunta el rayo VR (lo usa `BadgeCloseButton`).
 * - fuseProgress: avance de 0 a 1 de la carga por mirada fija VR (lo dibuja `BadgeCloseButton`).
 */
export function WixarikaArtworkModal({
  artwork,
  position = [0, 2.25, 0],
  rotation = [0, 0, 0],
  onClose,
  registerMesh,
  unregisterMesh,
  hoveredId,
  fuseProgress = 0
}) {
  // Ancho fijo del panel en metros locales (7.04 m); la altura crecerá dinámicamente
  // lo que haga falta para alojar descripciones largas con letra grande sin recortes.
  const panelWidth = 7.04;
  // Referencia directa a la malla de fondo (`THREE.Mesh`) para registrarla como bloqueador de raycast.
  const bgMeshRef = useRef();
  // Estados que guardarán la altura real exacta (en metros, medida por el motor de texto Troika)
  // del título, subtítulo y descripción. Empiezan en `null` hasta que Troika termina de maquetar.
  const [titleHeight, setTitleHeight] = useState(null);
  const [subtitleHeight, setSubtitleHeight] = useState(null);
  const [descHeight, setDescHeight] = useState(null);

  // Efecto de reinicio: cada vez que el visitante cambia a una obra distinta (`artwork?.id` o `title`),
  // borramos las medidas anteriores (`null`) para que no se herede el alto de la obra previa
  // mientras Troika calcula los nuevos bloques de texto.
  useEffect(() => {
    setTitleHeight(null);
    setSubtitleHeight(null);
    setDescHeight(null);
  }, [artwork?.id, artwork?.title]);

  // Efecto de bloqueo de raycast en VR:
  // Registramos el plano de fondo del modal con `isBlocker: true` y callbacks vacíos.
  // ¿Por qué es vital esto? Porque en 3D el rayo atraviesa todo lo que no esté registrado:
  // sin este bloqueador, apuntar al texto de la ficha podría hacer clic accidentalmente
  // sobre un cuadro o botón de la pared que esté detrás del modal.
  useEffect(() => {
    const mesh = bgMeshRef.current;
    if (mesh) {
      mesh.userData = {
        // ID identificador del plano bloqueador en el raycaster.
        id: 'artwork-modal-backdrop-blocker',
        // Bandera que indica al sistema VR que este plano detiene el rayo sin disparar acciones.
        isBlocker: true,
        // Funciones vacías ("no-op") para absorber el clic/selección de forma segura.
        onClick: () => {},
        onSelect: () => {}
      };
      // Registramos la malla si el padre proporcionó el registro VR.
      if (registerMesh) registerMesh(mesh);
    }
    // Al cerrar/desmontar el modal, quitamos el bloqueador del raycaster para devolver
    // la interactividad normal a los objetos de la sala.
    return () => {
      if (mesh && unregisterMesh) unregisterMesh(mesh);
    };
  }, [registerMesh, unregisterMesh]);

  // Retorno temprano defensivo: si no hay ninguna obra seleccionada, no renderizamos nada (`null`).
  // ¡Ojo didáctico! Este `if` DEBE ir después de todos los hooks (`useRef`, `useState`, `useEffect`),
  // porque React exige que los hooks se llamen siempre en el mismo orden en cada renderizado.
  if (!artwork) return null;

  // --------------------------------------------------------------------------
  // CÁLCULO 1: Geometría horizontal de las dos columnas (eje X)
  // --------------------------------------------------------------------------
  // Distribución horizontal partiendo de un módulo base de 6.40 m:
  // se sumó 8% adicional para la imagen (izquierda) y 2% adicional para el texto (derecha),
  // logrando un total de 2.645 + 4.395 = 7.04 m exactos (`panelWidth`).
  // - Ancho original izq: 6.40 / 3 = 2.133 m + 8% (0.512 m) = 2.645 m
  // - Ancho original der: 6.40 * 2 / 3 = 4.267 m + 2% (0.128 m) = 4.395 m
  const leftColWidth = (6.40 / 3) + (6.40 * 0.08); // 2.645m
  const rightColWidth = (6.40 * 2 / 3) + (6.40 * 0.02); // 4.395m

  // Como el panel está centrado en X = 0, su borde izquierdo está en `-panelWidth / 2` (-3.52 m).
  // A partir de ahí calculamos el centro X de la columna izquierda, la posición X de la línea
  // divisoria dorada y el centro X de la columna derecha:
  const leftColX = -panelWidth / 2 + leftColWidth / 2; // -3.52 + 1.3225 = -2.1975m
  const dividerX = -panelWidth / 2 + leftColWidth; // -3.52 + 2.645 = -0.875m
  const rightColX = dividerX + rightColWidth / 2; // -0.875 + 2.1975 = +1.3225m

  // --------------------------------------------------------------------------
  // CÁLCULO 2: Auto-layout vertical dinámico (eje Y) y tamaños de fuente
  // --------------------------------------------------------------------------
  // Alias corto para leer los tamaños tipográficos definidos arriba.
  const F = ARTWORK_MODAL_FONTS;
  // Cadena del título garantizada como string (evita `undefined.length`).
  const titleText = artwork.title || '';
  // Ancho máximo del título (76% de la columna derecha) para dejar margen libre al botón 'X' a la derecha.
  const titleMaxWidth = rightColWidth * 0.76;
  // Fórmula adaptable del tamaño del título: si es corto usa el tamaño máximo (0.32 m);
  // si tiene muchas letras se reduce proporcionalmente (estimando ~0.62 del fontSize por carácter),
  // pero nunca baja de `F.titleMin` (0.22 m) gracias a `THREE.MathUtils.clamp(valor, min, max)`.
  const titleFontSize = THREE.MathUtils.clamp(titleMaxWidth / (Math.max(titleText.length, 1) * 0.62), F.titleMin, F.titleMax);
  // Ancho máximo de la descripción (86% de la columna derecha) para márgenes limpios dentro del recuadro.
  const descMaxWidth = rightColWidth * 0.86;
  // Texto de la descripción con respaldo a cadena vacía.
  const descText = artwork.description || '';
  // Estimación inicial del número de renglones antes de que Troika reporte la medida exacta:
  // divide la cantidad de caracteres entre los caracteres aproximados que caben por línea.
  const estDescLines = Math.max(1, Math.ceil(descText.length / (descMaxWidth / (F.description * 0.5))));
  // Operador de fusión nula (`??`): si Troika ya midió la altura real (`titleHeight`, etc.),
  // usamos esa medida exacta; mientras tanto (`null`), usamos nuestra estimación matemática.
  const tH = titleHeight ?? titleFontSize * 1.1;
  const sH = subtitleHeight ?? F.subtitle * 1.25;
  const dH = descHeight ?? estDescLines * F.description * 1.4;
  // Alto total del recuadro crema: altura real del párrafo + relleno superior e inferior (`BOX_PAD * 2`).
  const boxHeight = dH + BOX_PAD * 2;
  // Suma vertical de todos los bloques y separaciones de la columna derecha de arriba hacia abajo:
  // margen superior + título + 7cm + subtítulo + 7cm + 11cm bajo divisor + caja descripción + margen inferior.
  const contentHeight = TOP_PAD + tH + 0.07 + sH + 0.07 + 0.11 + boxHeight + BOTTOM_PAD;
  // El panel final mide al menos `MIN_PANEL_HEIGHT` (3.3 m), o crece si `contentHeight` es mayor.
  const panelHeight = Math.max(MIN_PANEL_HEIGHT, contentHeight);

  // Coordenadas Y exactas apiladas desde el borde superior (`+panelHeight / 2`) hacia abajo (restando):
  // 1. Borde superior donde inicia el título (`anchorY="top"`).
  const titleTop = panelHeight / 2 - TOP_PAD;
  // 2. Borde superior del subtítulo, 7 cm debajo del fin real del título.
  const subtitleTop = titleTop - tH - 0.07;
  // 3. Posición de la línea dorada horizontal, 7 cm debajo del subtítulo.
  const dividerY = subtitleTop - sH - 0.07;
  // 4. Borde superior de la caja de descripción, 11 cm debajo de la línea dorada.
  const boxTop = dividerY - 0.11;
  // 5. Centro Y de la caja de descripción (los `<planeGeometry>` se posicionan por su centro).
  const boxCenterY = boxTop - boxHeight / 2;
  // La foto de la columna izquierda se eleva +16 cm en Y para dejar espacio cómodo a la cita de fuentes debajo.
  const PHOTO_Y = 0.16;
  // Buscamos la etiqueta bibliográfica (ej. "Fuente: ...") correspondiente al ID de esta obra.
  const sourceLabel = artworkSourceLabel(artwork.id);

  // Función de orden superior ("currying") para conectar con el evento `onSync` de `<Text>` (Troika):
  // Recibe el `setter` de React (ej. `setTitleHeight`) y devuelve un callback que recibe la instancia `troika`.
  // Cuando Troika termina de generar la geometría del texto, expone `blockBounds = [minX, minY, maxX, maxY]`;
  // restar `b[3] - b[1]` (`maxY - minY`) nos da la altura física exacta en metros que ocupa ese texto.
  const measure = (setter) => (troika) => {
    const b = troika?.textRenderInfo?.blockBounds;
    if (b) setter(b[3] - b[1]);
  };

  // --------------------------------------------------------------------------
  // RENDERIZADO 3D DEL PANEL MONUMENTAL (JSX de React Three Fiber)
  // --------------------------------------------------------------------------
  // Nota sobre el eje Z (profundidad): apilamos las capas separadas por milímetros
  // (-0.004 → -0.002 → 0 → +0.002 → +0.005) para garantizar un orden visual limpio
  // sin "Z-fighting" (ese molesto parpadeo cuando dos planos ocupan el mismo plano Z).
  return (
    <group position={position} rotation={rotation} scale={ARTWORK_MODAL_SCALE}>
      {/* 1. Marco exterior ceremonial de madera de nogal (sobresale 4 cm por cada lado, 8 cm en total).
          `side={THREE.DoubleSide}` hace visible el plano aunque alguien lo rodee por detrás. */}
      <mesh position={[0, 0, -0.004]}>
        <planeGeometry args={[panelWidth + 0.08, panelHeight + 0.08]} />
        <meshBasicMaterial color="#5c381e" side={THREE.DoubleSide} />
      </mesh>

      {/* 2. Bisel perimetral de oro bruñido (capa intermedia en Z = -0.002, sobresale 1.5 cm por lado) */}
      <mesh position={[0, 0, -0.002]}>
        <planeGeometry args={[panelWidth + 0.03, panelHeight + 0.03]} />
        <meshBasicMaterial color="#c69214" side={THREE.DoubleSide} />
      </mesh>

      {/* 3. Superficie principal sólida e impermeable de Cantera Clara (#faf6eb).
          Conecta `ref={bgMeshRef}` para actuar como bloqueador de raycast en modo VR. */}
      <mesh ref={bgMeshRef} position={[0, 0, 0]}>
        <planeGeometry args={[panelWidth, panelHeight]} />
        <meshBasicMaterial color="#faf6eb" side={THREE.DoubleSide} />
      </mesh>


      {/* Línea divisoria vertical ceremonial de oro (8 mm de grosor, 90% de la altura) entre las dos columnas */}
      <mesh position={[dividerX, 0, 0.002]}>
        <planeGeometry args={[0.008, panelHeight * 0.90]} />
        <meshBasicMaterial color="#d4af37" side={THREE.DoubleSide} />
      </mesh>

      {/* ===================================================================== */}
      {/* COLUMNA IZQUIERDA: FOTOGRAFÍA DE LA OBRA MAXIMIZADA Y FUENTES APA     */}
      {/* ===================================================================== */}
      {/* Todo este grupo se centra en `leftColX` y se sube `PHOTO_Y` (+0.16 m) para alojar la cita debajo */}
      <group position={[leftColX, PHOTO_Y, 0.005]}>
        {/* Marco de madera de nogal para la foto (cuadrado de 2.46 m × 2.46 m) */}
        <mesh position={[0, 0, 0.001]}>
          <planeGeometry args={[2.46, 2.46]} />
          <meshBasicMaterial color="#5c381e" side={THREE.DoubleSide} />
        </mesh>
        {/* Marco interior dorado para la foto (cuadrado de 2.42 m × 2.42 m, crea un filete de 2 cm) */}
        <mesh position={[0, 0, 0.002]}>
          <planeGeometry args={[2.42, 2.42]} />
          <meshBasicMaterial color="#c69214" side={THREE.DoubleSide} />
        </mesh>

        {/* Fotografía de la obra con textura oficial del cuadro (2.38 m × 2.38 m, orientada al derecho) */}
        <group position={[0, 0, 0]}>
          <ArtworkPhoto
            texture={artwork.texture}
            url={artwork.image}
            width={2.38}
            height={2.38}
          />
        </group>

        {/* Renderizado condicional con `&&`: solo si la obra tiene cita registrada en `referencesData.js`,
            mostramos la fuente bibliográfica (APA autor y año) 8 cm debajo del borde inferior del marco (-1.23 m) */}
        {sourceLabel && (
          <Text
            position={[0, -1.23 - 0.08, 0.003]}
            fontSize={0.13}
            color="#78350f"
            anchorX="center"
            anchorY="top"
            maxWidth={2.5}
            textAlign="center"
            lineHeight={1.25}
          >
            {sourceLabel}
          </Text>
        )}
      </group>

      {/* ===================================================================== */}
      {/* COLUMNA DERECHA: BOTÓN DE CIERRE, ENCABEZADO Y DESCRIPCIÓN DINÁMICA   */}
      {/* ===================================================================== */}
      {/* Grupo centrado en `rightColX`; las coordenadas internas son relativas al centro de esta columna */}
      <group position={[rightColX, 0, 0.005]}>
        {/* Botón Badge de Cierre con cruz 'X' en la esquina superior derecha del panel.
            Recibe `hoveredId` y `fuseProgress` para animar el aro de carga cuando se mira fijamente en VR. */}
        <BadgeCloseButton
          id="btn-close-artwork-modal"
          size={0.42}
          position={[rightColWidth / 2 - 0.27, panelHeight / 2 - 0.32, 0.01]}
          onClick={onClose}
          registerMesh={registerMesh}
          unregisterMesh={unregisterMesh}
          hoveredId={hoveredId}
          fuseProgress={fuseProgress}
        />

        {/* 1. Encabezado Superior: Título principal y Subtítulo con el Alias (ej. "HERMANO MAYOR VENADO AZUL") */}
        <group position={[0, 0, 0]}>
          {/* Título monumental anclado arriba-centro (`anchorY="top"`).
              Al terminar de renderizar, `onSync={measure(setTitleHeight)}` reporta su altura exacta. */}
          <Text
            position={[0, titleTop, 0]}
            fontSize={titleFontSize}
            color="#1c1917"
            anchorX="center"
            anchorY="top"
            maxWidth={titleMaxWidth}
            textAlign="center"
            lineHeight={1.1}
            onSync={measure(setTitleHeight)}
          >
            {titleText}
          </Text>

          {/* Subtítulo ceremonial en mayúsculas (`.toUpperCase()`) con respaldo en cascada:
              usa `artwork.alias`; si no existe, `artwork.category`; y si no, `'PATRIMONIO CULTURAL'`.
              `letterSpacing={0.03}` abre ligeramente las letras para darle aire de placa museográfica. */}
          <Text
            position={[0, subtitleTop, 0]}
            fontSize={F.subtitle}
            color="#78350f"
            anchorX="center"
            anchorY="top"
            maxWidth={rightColWidth * 0.90}
            textAlign="center"
            letterSpacing={0.03}
            lineHeight={1.25}
            onSync={measure(setSubtitleHeight)}
          >
            {(artwork.alias || artwork.category || 'PATRIMONIO CULTURAL').toUpperCase()}
          </Text>

          {/* Línea divisoria dorada horizontal ceremonial (94% del ancho de la columna) debajo del subtítulo */}
          <mesh position={[0, dividerY, 0]}>
            <planeGeometry args={[rightColWidth * 0.94, 0.008]} />
            <meshBasicMaterial color="#d4af37" side={THREE.DoubleSide} />
          </mesh>
        </group>

        {/* 2. Recuadro de Descripción: se centra en `boxCenterY` y su altura `boxHeight`
            crece automáticamente para abrazar todo el texto sin recortes ni solapamientos */}
        <group position={[0, boxCenterY, 0]}>
          {/* Fondo pergamino/crema suave (#f4ebd8) que distingue visualmente la zona de lectura */}
          <mesh position={[0, 0, -0.001]}>
            <planeGeometry args={[rightColWidth * 0.94, boxHeight]} />
            <meshBasicMaterial color="#f4ebd8" side={THREE.DoubleSide} />
          </mesh>
          {/* Marco dorado sutil detrás del fondo crema (3 cm más ancho y alto para crear un borde de 1.5 cm) */}
          <mesh position={[0, 0, -0.002]}>
            <planeGeometry args={[rightColWidth * 0.94 + 0.03, boxHeight + 0.03]} />
            <meshBasicMaterial color="#c69214" side={THREE.DoubleSide} />
          </mesh>

          {/* Párrafo descriptivo alineado a la izquierda (`anchorX="left"`, `textAlign="left"`)
              empezando en el margen izquierdo interno (`-rightColWidth * 0.43`) y arriba (`boxHeight / 2 - BOX_PAD`).
              Interlineado generoso (`lineHeight={1.40}`) y `onSync` para autoajustar el panel. */}
          <Text
            position={[-rightColWidth * 0.43, boxHeight / 2 - BOX_PAD, 0.002]}
            fontSize={F.description}
            color="#1c1917"
            anchorX="left"
            anchorY="top"
            maxWidth={descMaxWidth}
            textAlign="left"
            lineHeight={1.40}
            onSync={measure(setDescHeight)}
          >
            {descText}
          </Text>
        </group>
      </group>
    </group>
  );
}

// Exportación por defecto del modal además de la exportación nombrada, permitiendo importarlo
// indistintamente como `import WixarikaArtworkModal from '...'` o `import { WixarikaArtworkModal } from '...'`.
export default WixarikaArtworkModal;
