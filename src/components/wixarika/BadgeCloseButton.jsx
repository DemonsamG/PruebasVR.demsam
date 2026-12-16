/*
 * ============================================================================
 * EPISODIO: BOTÓN 3D DE CIERRE PARA PANELES Y MODALES (BadgeCloseButton.jsx)
 * ============================================================================
 * ¡Bienvenidos! En este archivo construimos el botón cuadrado con una "X" que
 * aparece en las esquinas de los paneles 3D y ventanas modales del Museo Virtual
 * Wixárika para cerrarlos de forma fácil, visible y accesible.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En Realidad Virtual (VR) y en pantallas táctiles/escritorio, los visitantes
 * (incluyendo adultos mayores) necesitan un botón de cierre grande, con alto
 * contraste y respuesta inmediata tanto visual como sonora.
 * Este componente arma ese botón en capas 3D apiladas a milímetros de distancia:
 * 1. Sombra suave debajo (`ButtonShadow`).
 * 2. Marco exterior que cambia de color y grosor al apuntarlo (hover azul).
 * 3. Fondo interactivo que detecta clics, paso del puntero y mirada VR.
 * 4. Barra de progreso de "Gaze Fuse" (cuando el usuario mira fijamente en VR
 *    durante ~2 segundos para activar el botón sin manos).
 * 5. Ícono vectorial nítido de cruz "X" (`LucideVRIcon`).
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - `useRef`: cómo obtener una referencia directa al objeto `THREE.Mesh` real
 *   dentro de la escena 3D para registrarlo en el sistema de raycasting VR.
 * - `useEffect` con función de limpieza (`return () => ...`): cómo registrar la
 *   malla al montar el botón y desregistrarla al cerrarse/desmontarse, evitando
 *   fugas de memoria o clics "fantasma" en botones que ya no existen.
 * - `mesh.userData`: un diccionario estándar de Three.js donde guardamos metadatos
 *   propios (`id`, `onClick`, `onSelect`) que lee el raycaster VR al golpear la malla.
 * - Propagación de eventos 3D (`e.stopPropagation?.()`): evita que un clic en el
 *   botón traspase y active también una obra o pared que esté detrás.
 * - Truco geométrico de barra de progreso: cómo hacer crecer un plano de izquierda
 *   a derecha en Three.js (donde `scale` crece desde el centro).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Usa `SoundFX` (`../../services/audioService.js`) para reproducir sonidos de
 *   hover y clic.
 * - Usa `LucideVRIcon` (`./LucideVRIcon.jsx`) para dibujar la "X" vectorial.
 * - Usa `ButtonShadow`, `HOVER_BLUE` y `BUTTON_COLORS` (`./ButtonShadow.jsx`)
 *   para mantener el mismo diseño que el resto de botones del museo.
 * - Se integra con el sistema central de interacción VR mediante las props
 *   `registerMesh`, `unregisterMesh`, `hoveredId` y `fuseProgress`.
 * ============================================================================
 */

// Importamos React junto con los hooks `useRef` (referencia mutable a un objeto 3D)
// y `useEffect` (ejecutar efectos secundarios al montar, actualizar o desmontar).
import React, { useRef, useEffect } from 'react';
// Importamos Three.js para usar la constante `THREE.DoubleSide` (visible por ambos lados).
import * as THREE from 'three';
// Importamos el servicio de efectos de sonido del museo (sonidos cortos al apuntar y hacer clic).
import { SoundFX } from '../../services/audioService.js';
// Importamos el componente que convierte íconos SVG de Lucide en texturas 3D nítidas.
import { LucideVRIcon } from './LucideVRIcon.jsx';
// Importamos la sombra difuminada y la paleta de colores compartida de botones.
import { ButtonShadow, HOVER_BLUE, BUTTON_COLORS } from './ButtonShadow.jsx';

// Color ámbar/cobre oscuro usado para el relleno de la barra de progreso Gaze Fuse.
const UNIFIED_ICON_COLOR = '#b45309';

/**
 * BadgeCloseButton - Botón badge ceremonial con cruz (x) para cerrar ventanas modales o menús.
 * Incluye bisel de cantera clara, marco dorado, rombos protectores Tsikuri,
 * soporte de Gaze Fuse y eventos de audio unificados.
 */
// Componente funcional exportado con props y valores por defecto cómodos:
// - `id`: identificador único del botón para el sistema de hover/raycasting.
// - `size`: lado del cuadrado del botón en metros 3D (0.38 m = 38 cm en el espacio virtual).
// - `position`: coordenadas `[x, y, z]` locales donde se ubica respecto a su panel padre.
// - `onClick`: función que se ejecuta al cerrar el modal o menú.
// - `registerMesh` / `unregisterMesh`: registro/limpieza de la malla interactiva en VR.
// - `hoveredId`: ID del elemento actualmente bajo la mirada o puntero.
// - `fuseProgress`: número entre `0` y `1` que indica cuánto falta para disparar el Gaze Fuse.
export function BadgeCloseButton({
  id = 'btn-close-modal',
  size = 0.38,
  position = [0, 0, 0],
  onClick,
  registerMesh,
  unregisterMesh,
  hoveredId,
  fuseProgress = 0
}) {
  // Referencia que apuntará al `THREE.Mesh` del cuadrado interactivo central.
  const meshRef = useRef();
  // Booleano derivado: es `true` solo si el ID que está apuntando el usuario coincide con nuestro `id`.
  const isHovered = hoveredId === id;

  // Efecto de sincronización con el raycaster VR:
  // Cada vez que el botón se monta (o cambian `id` u `onClick`), adjuntamos nuestros datos
  // a `mesh.userData` y registramos la malla para que la mirada en VR pueda detectarla.
  useEffect(() => {
    // Leemos el objeto `THREE.Mesh` real desde la referencia.
    const mesh = meshRef.current;
    if (mesh) {
      // `userData` es el espacio oficial de Three.js para guardar datos personalizados en un objeto 3D.
      // Guardamos tanto `onClick` como `onSelect` porque distintos controladores (clic de ratón vs.
      // gatillo/mirada VR) buscan una u otra propiedad para disparar la acción.
      mesh.userData = { id, onClick, onSelect: onClick };
      // Si el padre nos pasó `registerMesh`, agregamos esta malla a la lista de objetos "apuntables".
      if (registerMesh) registerMesh(mesh);
    }
    // Función de limpieza (cleanup): React la ejecuta automáticamente cuando el botón se desmonta
    // o antes de volver a correr el efecto, sacando la malla del raycaster para evitar errores.
    return () => {
      if (mesh && unregisterMesh) unregisterMesh(mesh);
    };
  // Dependencias del efecto: se vuelve a registrar si cambia el ID, el callback o las funciones de registro.
  }, [id, onClick, registerMesh, unregisterMesh]);

  // Manejador de clic directo (ratón, pantalla táctil o puntero de React Three Fiber).
  const handleClick = (e) => {
    // `stopPropagation?.()` detiene el evento para que no "atraviese" el botón y haga clic
    // por accidente en el fondo del panel o en una obra detrás. El `?.` evita fallos si `e` es mock.
    e.stopPropagation?.();
    // Reproducimos el sonido táctil de confirmación de clic.
    SoundFX.playClick();
    // Si nos pasaron función `onClick`, la ejecutamos para cerrar el panel.
    if (onClick) onClick();
  };

  // Manejador cuando el puntero entra encima del botón (hover con ratón).
  const handlePointerOver = (e) => {
    // Evitamos que el evento de hover se propague a objetos detrás del botón.
    e.stopPropagation?.();
    // Reproducimos un sonido sutil de enfoque para dar retroalimentación auditiva.
    SoundFX.playHover();
  };

  return (
    // Contenedor 3D del botón completo, ubicado en las coordenadas `[x, y, z]` recibidas en `position`.
    <group position={position}>
      {/* Sombra difuminada detrás del botón para que se perciba elevado y presionable */}
      <ButtonShadow width={size} height={size} offset={0.025} spread={0.06} />

      {/* Marco exterior dorado (se vuelve azul brillante y más grueso al apuntarlo en hover).
          Está en `z = -0.001` (1 milímetro atrás) para quedar justo detrás de la cara frontal del botón */}
      <mesh position={[0, 0, -0.001]}>
        {/* Aumentamos el ancho y alto un poco más que `size` para que sobresalga formando un borde:
            +0.024 m en reposo, +0.05 m en hover para que el resaltado azul sea muy obvio */}
        <planeGeometry args={[size + (isHovered ? 0.05 : 0.024), size + (isHovered ? 0.05 : 0.024)]} />
        {/* Material plano sin sombras: cambia entre `HOVER_BLUE` y `BUTTON_COLORS.border`.
            `side={THREE.DoubleSide}` asegura que se vea incluso si la cámara lo mira por detrás */}
        <meshBasicMaterial
          color={isHovered ? HOVER_BLUE : BUTTON_COLORS.border}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Bisel/cara frontal interactiva del botón (en `z = 0`).
          Esta es la malla que conectamos a `meshRef` y a los eventos de puntero */}
      <mesh
        ref={meshRef}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        position={[0, 0, 0]}
      >
        {/* Plano cuadrado de tamaño exacto `size x size` */}
        <planeGeometry args={[size, size]} />
        {/* Fondo naranja que se aclara ligeramente (`bgHover`) cuando el usuario apunta al botón.
            `toneMapped={false}` mantiene el color hexadecimal fiel sin oscurecerlo por iluminación */}
        <meshBasicMaterial
          color={isHovered ? BUTTON_COLORS.bgHover : BUTTON_COLORS.bg}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>



      {/* Barra de progreso Gaze Fuse (se muestra SOLO si el botón está apuntado Y el progreso > 0).
          Indica visualmente cuánto falta de mantener la mirada para activar el cierre automático */}
      {isHovered && fuseProgress > 0 && (
        // Colocamos la barra 3 milímetros al frente (`z = 0.003`) para que no choque con el fondo
        <group position={[0, 0, 0.003]}>
          {/* Riel/fondo claro de la barra, ubicado cerca del borde inferior del botón (`-size / 2 + 0.014`) */}
          <mesh position={[0, -size / 2 + 0.014, 0]}>
            {/* Ocupa el 85% del ancho del botón y mide 1.4 cm de alto */}
            <planeGeometry args={[size * 0.85, 0.014]} />
            <meshBasicMaterial color="#e7dec8" side={THREE.DoubleSide} />
          </mesh>
          {/* Barra de relleno que crece de izquierda a derecha conforme `fuseProgress` sube de 0 a 1.
              Truco 3D: como `scale` en Three.js encoge/estira desde el CENTRO, desplazamos su
              posición X hacia la izquierda por la mitad del espacio aún vacío:
              `-((anchoTotal) * (1 - fuseProgress)) / 2`. Así su borde izquierdo queda siempre fijo.
              Además está 1 mm más adelante (`z = 0.001`) que el riel para evitar parpadeo */}
          <mesh
            position={[-((size * 0.85) * (1 - fuseProgress)) / 2, -size / 2 + 0.014, 0.001]}
            scale={[fuseProgress, 1, 1]}
          >
            <planeGeometry args={[size * 0.85, 0.012]} />
            <meshBasicMaterial color={UNIFIED_ICON_COLOR} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Icono Lucide 'x' ceremonial nítido, colocado 4 milímetros al frente (`z = 0.004`)
          para quedar encima de todo. Mide el 58% del tamaño del botón y usa trazo grueso (`2.8`)
          para facilitar su lectura dentro de visores VR */}
      <LucideVRIcon
        name="x"
        size={size * 0.58}
        color={BUTTON_COLORS.text}
        position={[0, 0, 0.004]}
        strokeWidth={2.8}
      />
    </group>
  );
}

// Exportación por defecto del componente para importarlo fácilmente desde paneles y modales.
export default BadgeCloseButton;
