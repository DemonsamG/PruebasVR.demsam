/* ============================================================================
 * 🎬 EPISODIO TUTORIAL: WixarikaVRButton.jsx — Botones Interactivos 3D para VR
 * ============================================================================
 *
 * ¡Bienvenidos a uno de los bloques de construcción más importantes de BiblioVR!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En una página web normal basta con escribir `<button>Hola</button>`. Pero
 * dentro de un museo 3D en Realidad Virtual NO existe el HTML `<button>` dentro
 * de la escena WebGL: cada botón tiene que construirse con planos 3D, sombra,
 * borde, superficie táctil, icono, texto, retroalimentación de audio y una
 * barra de carga para selección con la mirada ("Gaze Fuse").
 * `WixarikaVRButton` encapsula TODO eso en un único componente reutilizable con
 * estética Wixárika y legibilidad maximizada para visitantes de biblioteca.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. React (`useRef` y `useEffect` con función de limpieza): cómo registrar un
 *    objeto 3D (`THREE.Mesh`) en un sistema de raycaster al montarse y cómo
 *    desregistrarlo limpiamente cuando el botón desaparece de la pantalla.
 * 2. Raycaster y Gaze Fuse (interacción manos libres en VR): cómo un rayo
 *    invisible que sale del centro de la cámara detecta `mesh.userData`, marca
 *    el botón como `isHovered` y va llenando `fuseProgress` de 0 a 1 hasta hacer clic.
 * 3. Eventos de puntero en React Three Fiber (`onClick`, `onPointerOver`,
 *    `onPointerDown` y `e.stopPropagation()`): para que el mismo botón funcione
 *    en escritorio con ratón sin disparar eventos a objetos que estén detrás.
 * 4. Capas 3D en profundidad (`z`), `THREE.DoubleSide`, `toneMapped={false}` y
 *    animación de barra de progreso por escala y desplazamiento (`scale` + `position`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lo usan `WixarikaVRFloatingPanel.jsx` (botón Cerrar), `WixarikaVRCard.jsx`
 *   (botones de acción) y los menús principales/pantallas 3D de BiblioVR.
 * - Usa `Text` de `./VRText.jsx` (fuerza texto negro en modo visor VR).
 * - Usa `ButtonShadow` y `HOVER_BLUE` de `./ButtonShadow.jsx` para dar sensación
 *   real de botón presionable y borde azul al apuntarlo.
 * - Reproduce efectos de sonido con `SoundFX` desde `../../services/audioService.js`.
 * - Toma sus colores y utilidades ergonómicas de `./wixarikaTheme.js`.
 * - Dibuja iconos nítidos vectoriales usando `LucideVRIcon` de `./LucideVRIcon.jsx`.
 * ============================================================================ */

// Importamos React junto con los hooks `useRef` (para apuntar al `<mesh>` 3D del botón)
// y `useEffect` (para registrar/desregistrar el botón en el raycaster de mirada VR).
import React, { useRef, useEffect } from 'react';

// Importamos la librería núcleo de Three.js (`THREE`).
// Aquí la usamos específicamente para la constante `THREE.DoubleSide`, que hace que
// los planos del botón sean visibles por ambas caras (frente y reverso).
import * as THREE from 'three';

// Importamos el componente `Text` del proyecto (envoltura de troika/drei que fuerza
// texto negro cuando el visitante está usando el visor VR).
import { Text } from './VRText.jsx';

// Importamos `ButtonShadow` (una textura de sombra difuminada parecida a `box-shadow` en CSS)
// y `HOVER_BLUE` (el color azul estándar de BiblioVR para resaltar elementos apuntados).
import { ButtonShadow, HOVER_BLUE } from './ButtonShadow.jsx';

// Importamos el servicio de efectos de sonido (`SoundFX`) para dar feedback auditivo
// inmediato al pasar el puntero (`playHover`) o hacer clic (`playClick`).
import { SoundFX } from '../../services/audioService.js';

// Importamos las paletas temáticas (`WIXARIKA_VARIANTS`) y la función ergonómica
// `calculateAngularSize` (calcula cuántos grados ocupa el botón en el campo visual del usuario).
import { WIXARIKA_VARIANTS, calculateAngularSize } from './wixarikaTheme.js';

// Importamos `LucideVRIcon`, que convierte iconos SVG de Lucide en texturas 512x512 súper nítidas.
import { LucideVRIcon } from './LucideVRIcon.jsx';

/**
 * WixarikaVRButton - Botón 3D Reutilizable para Realidad Virtual
 * Diseñado con estética ceremonial Wixárika (Huichol), compatibilidad con Gaze Fuse
 * y tipografía maximizada para total legibilidad en VR.
 */
// Declaramos y exportamos el componente `WixarikaVRButton`.
// Repasemos sus props principales:
// - `id`: identificador único del botón (clave para saber si `hoveredId === id`).
// - `label`: texto principal del botón (ej. "Cerrar", "Siguiente").
// - `sublabel`: texto secundario opcional debajo del texto principal.
// - `icon`: glifo de texto/símbolo opcional (alternativa simple si no se usa `iconName`).
// - `iconName`: nombre del icono SVG de Lucide (ej. 'x', 'play', 'compass', 'volume-2').
// - `iconSize`: tamaño opcional en metros para el icono; si se omite se calcula automáticamente.
// - `position` / `rotation`: ubicación `[x, y, z]` y orientación `[rx, ry, rz]` en 3D.
// - `width` / `height`: ancho y alto del botón en metros (por defecto 1.3m x 0.22m).
// - `depth: _depth`: prop conservada por compatibilidad de API (el guion bajo indica a ESLint que no se usa).
// - `active`: si es `true`, resalta el botón como opción actualmente activa/seleccionada.
// - `variant`: tema de color ('cantera' por defecto, o 'solar', 'water', 'danger', etc.).
// - `onClick`: función que se dispara al activar el botón (por clic o al completar Gaze Fuse).
// - `onRegister` / `onUnregister`: API de registro por `(id, mesh, onClick)`.
// - `registerMesh` / `unregisterMesh`: API de registro directo pasando el `mesh`.
// - `hoveredId`: ID del botón que el raycaster tiene actualmente en la mira.
// - `fuseProgress`: progreso de la barra de carga por mirada (número entre `0` y `1`).
// - `showDiamonds: _showDiamonds`: prop heredada mantenida por compatibilidad (ya no dibuja rombos en esquinas).
// - `disabled`: deshabilita interacciones y atenúa visualmente el botón.
// - `distance`: distancia estimada al observador en metros (usada en cálculos ergonómicos).
export function WixarikaVRButton({
  id,
  label,
  sublabel,
  icon,
  iconName,
  iconSize,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 1.3,
  height = 0.22,
  depth: _depth = 0.012,
  active = false,
  variant = 'cantera',
  onClick,
  onRegister,
  onUnregister,
  registerMesh,
  unregisterMesh,
  hoveredId,
  fuseProgress = 0,
  showDiamonds: _showDiamonds = false, // ya no se dibujan rombos en las esquinas
  disabled = false,
  distance = 2.0
}) {
  // Referencia al `<mesh>` principal del botón (la superficie táctil que golpeará el raycaster).
  const meshRef = useRef();

  // Comprobamos si estamos en la variante clara 'cantera'.
  const isCantera = variant === 'cantera';

  // Obtenemos el objeto de tema correspondiente a `variant`, con respaldo seguro en `cantera`.
  const theme = WIXARIKA_VARIANTS[variant] || WIXARIKA_VARIANTS.cantera;

  // El botón se considera "apuntado" (`isHovered`) solo si su `id` coincide con `hoveredId`
  // y además NO está deshabilitado (`!disabled`).
  const isHovered = hoveredId === id && !disabled;

  // Registrar botón interactivo en el raycaster de Gaze Fuse.
  // `useEffect` se ejecuta después de que React monta el `<mesh>` en la escena 3D y cada vez
  // que cambia alguna dependencia de la lista `[id, onClick, ...]`.
  useEffect(() => {
    // Guardamos la referencia actual en una constante local (`mesh`) para que la función de limpieza
    // siga teniendo exactamente el mismo objeto al desmontar el componente.
    const mesh = meshRef.current;
    if (mesh) {
      // `mesh.userData` es un objeto libre que Three.js ofrece para adjuntar metadatos propios.
      // Cuando el raycaster de la cámara golpea esta malla, lee `userData` para saber su `id`,
      // si está `disabled`, y qué función ejecutar (`onClick` / `onSelect`) al completar la mirada.
      mesh.userData = { id, onClick, onSelect: onClick, disabled };

      // Soportamos dos interfaces de registro usadas en distintas partes del proyecto:
      // 1) `registerMesh(mesh)`: registra directamente el objeto 3D en una lista de colisionadores.
      if (registerMesh) {
        registerMesh(mesh);
      }
      // 2) `onRegister(id, mesh, onClick)`: registra en un mapa indexado por `id`.
      if (onRegister && id) {
        onRegister(id, mesh, onClick);
      }
    }

    // Función de limpieza ("cleanup") de `useEffect`:
    // React la ejecuta automáticamente cuando el botón se desmonta (por ejemplo, al cerrar un menú)
    // o antes de volver a ejecutar el efecto. Esto evita fugas de memoria y botones "fantasma"
    // invisibles que seguirían bloqueando la mirada.
    return () => {
      if (mesh && unregisterMesh) {
        unregisterMesh(mesh);
      }
      if (onUnregister && id) {
        onUnregister(id);
      }
    };
  }, [id, onClick, disabled, onRegister, onUnregister, registerMesh, unregisterMesh]);

  // Manejador para interacciones de puntero/ratón (testing y uso en escritorio / pantalla táctil).
  const handleClick = (e) => {
    // `stopPropagation()` evita que el clic atraviese el botón y active también
    // otro objeto 3D que estuviera justo detrás en la escena.
    e.stopPropagation?.();
    // Si el botón está deshabilitado, salimos de inmediato sin sonar ni disparar acción.
    if (disabled) return;
    // Reproducimos el sonido de confirmación táctil.
    SoundFX.playClick();
    // Llamamos de forma segura a `onClick` solo si existe (encadenamiento opcional `?.()`).
    onClick?.();
  };

  // Manejador que se ejecuta cuando el cursor del ratón entra encima del botón en 3D.
  const handlePointerOver = (e) => {
    e.stopPropagation?.();
    if (disabled) return;
    // Sonido suave de hover para que el visitante perciba que el elemento es presionable.
    SoundFX.playHover();
  };

  // --- DINÁMICA DE COLOR SEGÚN ESTADO (libre de tonos negros puros) ---
  // Elegimos el color de fondo con prioridad: deshabilitado > activo > apuntado (hover) > reposo (idle).
  const currentBg = disabled
    ? (isCantera ? '#e7c77e' : '#1e293b')
    : active
    ? theme.bgActive
    : isHovered
    ? theme.bgHover
    : theme.bgIdle;

  // Elegimos el color del marco exterior:
  // Si está apuntado (`isHovered`), se ilumina con `HOVER_BLUE` para dar una señal visual inconfundible.
  const currentBorder = disabled
    ? '#475569'
    : isHovered
    ? HOVER_BLUE
    : active
    ? theme.borderGlow
    : theme.borderColor;

  // Elegimos el color del texto e icono para garantizar máximo contraste sobre `currentBg`:
  // En 'cantera' mantiene el color oscuro del tema; en temas oscuros pasa a blanco puro al estar activo o en hover.
  const currentTextColor = disabled
    ? '#64748b'
    : isCantera
    ? theme.textColor
    : active
    ? '#ffffff'
    : isHovered
    ? '#ffffff'
    : theme.textColor;


  // Tamaño de texto maximizado para garantizar legibilidad inmediata en visores VR:
  // - Si hay `sublabel`, reducimos ligeramente la proporción del texto principal (38% de la altura)
  //   para que quepan cómodamente las dos líneas; si no hay subtexto, usa el 48% de la altura.
  // - Nunca baja de `0.080` m (8 cm) en el título ni de `0.056` m (5.6 cm) en el subtexto.
  const mainFontSize = Math.max(0.080, height * (sublabel ? 0.38 : 0.48));
  const subFontSize = Math.max(0.056, height * 0.28);
  // Calculamos la altura angular en grados (guion bajo `_` porque queda disponible como referencia ergonómica).
  const _angularHeight = calculateAngularSize(height, distance);

  // Construimos la geometría 3D del botón apilando capas desde atrás (`z < 0`) hacia adelante (`z > 0`).
  return (
    <group position={position} rotation={rotation}>
      {/* Sombra difuminada debajo del botón para que el usuario lo reconozca al instante como botón presionable.
          No se dibuja si el botón está deshabilitado (`!disabled`). */}
      {!disabled && <ButtonShadow width={width} height={height} offset={0.025} spread={0.06} />}

      {/* 1. Marco exterior con relieve 3D y brillo de chaquira (azul al apuntarlo):
          Ubicado 3 mm atrás (`z = -0.003`). Cuando `isHovered` es true, crece 1.5 cm extra
          (de +0.035 a +0.05) y aumenta su opacidad a 0.95, creando un efecto visual de "resalte". */}
      <mesh position={[0, 0, -0.003]}>
        <planeGeometry args={[width + (isHovered ? 0.05 : 0.035), height + (isHovered ? 0.05 : 0.035)]} />
        <meshBasicMaterial
          color={currentBorder}
          transparent
          opacity={isHovered || active ? 0.95 : 0.65}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 2. Bisel interior de contraste armónico (libre de negro):
          Un fino contorno de 1.2 cm extra a `z = -0.001` que separa limpiamente el marco exterior
          de la cara principal del botón. */}
      <mesh position={[0, 0, -0.001]}>
        <planeGeometry args={[width + 0.012, height + 0.012]} />
        <meshBasicMaterial color={isCantera ? '#c98a0b' : theme.borderColor} side={THREE.DoubleSide} />
      </mesh>

      {/* 3. Superficie táctil / colisionador principal del raycaster:
          Este `<mesh>` lleva `ref={meshRef}` (para el Gaze Fuse) y los eventos de ratón (`onClick`,
          `onPointerOver`, `onPointerDown`).
          `toneMapped={false}` desactiva el mapeo de tonos de Three.js para que el color hexadecimal
          del botón se vea exacto, vivo y consistente sin apagarse. */}
      <mesh
        ref={meshRef}
        onPointerDown={(e) => e.stopPropagation?.()}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        position={[0, 0, 0]}
      >
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          color={currentBg}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>


      {/* 5. Barra de progreso Gaze Fuse Wixárika en el borde inferior:
          Aparece solo mientras el visitante está mirando el botón (`isHovered`) y el contador
          ya comenzó a avanzar (`fuseProgress > 0`).
          Se sitúa en la base del botón (`y = -height / 2 + 0.012`) y adelante (`z = 0.006`).
          Truco matemático de animación en 3D:
          Como `planeGeometry` escala desde su CENTRO, al aplicar `scale={[fuseProgress, 1, 1]}`
          la barra encogería hacia el centro. Para que crezca desde la IZQUIERDA hacia la derecha,
          desplazamos su posición X por `-((anchoBarra) * (1 - fuseProgress)) / 2`.
          - Cuando `fuseProgress = 0`: queda pegada al extremo izquierdo con ancho 0.
          - Cuando `fuseProgress = 1`: desplazamiento 0 y cubre el 100% de la pista. */}
      {isHovered && fuseProgress > 0 && (
        <group position={[0, -height / 2 + 0.012, 0.006]}>
          {/* Pista oscura de fondo de la barra de carga (92% del ancho del botón). */}
          <mesh position={[0, 0, 0]}>
            <planeGeometry args={[width * 0.92, 0.012]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
          {/* Barra luminosa de relleno que crece de izquierda a derecha según `fuseProgress`. */}
          <mesh
            position={[-((width * 0.92) * (1 - fuseProgress)) / 2, 0, 0.001]}
            scale={[fuseProgress, 1, 1]}
          >
            <planeGeometry args={[width * 0.92, 0.010]} />
            <meshBasicMaterial color={theme.fuseColor} />
          </mesh>
        </group>
      )}

      {/* 6. Icono Lucide o glifo decorativo (operador ternario encadenado):
          - Prioridad 1: si se pasó `iconName`, dibujamos un icono vectorial nítido `<LucideVRIcon>`.
            Si además hay `label`, lo alineamos a la izquierda (`-width / 2 + ...`); si el botón es
            solo un icono sin texto, lo centramos en `x = 0` y lo hacemos más grande.
          - Prioridad 2: si no hay `iconName` pero sí `icon` (un carácter/símbolo), lo pintamos con `<Text>`.
          - Prioridad 3: `null` (el botón no tiene icono). */}
      {iconName ? (
        <LucideVRIcon
          name={iconName}
          size={iconSize ?? (label ? Math.min(height * 0.54, 0.14) : Math.min(height * 0.65, width * 0.65))}
          color={currentTextColor}
          position={[label ? -width / 2 + Math.max(0.12, width * 0.12) : 0, sublabel ? 0.015 : 0, 0.004]}
          strokeWidth={2.4}
        />
      ) : icon ? (
        <Text
          position={[label ? -width / 2 + Math.max(0.12, width * 0.12) : 0, sublabel ? 0.015 : 0, 0.004]}
          fontSize={label ? Math.min(height * 0.54, 0.11) : Math.min(height * 0.65, width * 0.65)}
          color={currentTextColor}
          anchorX="center"
          anchorY="middle"
        >
          {icon}
        </Text>
      ) : null}

      {/* 7. Texto Principal del Botón (Grande, claro, alto contraste):
          - Si hay icono a la izquierda, movemos el texto ligeramente a la derecha (`x = width * 0.05`)
            para equilibrar el peso visual.
          - Si hay `sublabel`, subimos el texto principal (`y = height * 0.14`) para dejar espacio abajo.
          - `maxWidth={width * 0.82}` evita que el texto se salga de los bordes del botón.
          - `letterSpacing={0.02}` separa ligeramente las letras, mejorando la lectura en lentes VR. */}
      {label && (
        <Text
          position={[
            iconName || icon ? width * 0.05 : 0,
            sublabel ? height * 0.14 : 0,
            0.004
          ]}
          fontSize={mainFontSize}
          color={currentTextColor}
          anchorX="center"
          anchorY="middle"
          maxWidth={width * 0.82}
          textAlign="center"
          outlineWidth={isCantera ? 0 : 0.002}
          outlineColor="#040711"
          letterSpacing={0.02}
        >
          {label}
        </Text>
      )}

      {/* 8. Subtexto descriptivo opcional:
          Aparece debajo del texto principal (`y = -height * 0.20`) usando un color secundario
          armónico (`#78350f` en cantera o `theme.borderGlow` en temas oscuros). */}
      {sublabel && (
        <Text
          position={[
            iconName || icon ? width * 0.05 : 0,
            -height * 0.20,
            0.004
          ]}
          fontSize={subFontSize}
          color={isCantera ? '#78350f' : theme.borderGlow}
          anchorX="center"
          anchorY="middle"
          maxWidth={width * 0.82}
          textAlign="center"
        >
          {sublabel}
        </Text>
      )}
    </group>
  );
}

// Exportación por defecto para permitir importación con o sin desestructuración.
export default WixarikaVRButton;
