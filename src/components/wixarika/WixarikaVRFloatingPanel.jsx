/* ============================================================================
 * 🎬 EPISODIO TUTORIAL: WixarikaVRFloatingPanel.jsx — Paneles Flotantes en 3D
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este archivo del Museo Virtual Wixárika (BiblioVR)!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Imagina que estás caminando dentro de un museo en Realidad Virtual y quieres
 * abrir un menú, leer una ficha informativa o ver un cuadro de diálogo flotando
 * en el aire frente a ti. En lugar de reconstruir desde cero el fondo, el borde,
 * los adornos culturales, el título y el botón de "Cerrar" cada vez, creamos
 * este componente reutilizable: `WixarikaVRFloatingPanel`.
 * Es el "contenedor maestro" (como una ventana o tarjeta flotante) que envuelve
 * cualquier contenido hijo (`children`) con estética Wixárika de alto contraste,
 * pensada incluso para visitantes adultos mayores de biblioteca.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. React (`useRef`, props con valores por defecto y `children`): cómo crear un
 *    componente flexible que envuelve contenido dinámico.
 * 2. React Three Fiber (`useFrame` y `useThree`): cómo acceder a la cámara 3D
 *    de la escena y actualizar la rotación del panel cuadro a cuadro (60+ FPS)
 *    para crear el efecto "billboard" (el panel siempre mira al visitante).
 * 3. Coordenadas 3D `[x, y, z]` en metros y capas en profundidad (`z`): cómo
 *    apilar planos por milímetros para evitar el parpadeo gráfico (*z-fighting*).
 * 4. Interacción VR por mirada (Gaze Fuse): cómo pasar callbacks de registro de
 *    mallas (`registerMesh`, `onRegister`) y progreso de mirada (`fuseProgress`)
 *    hacia el botón de cierre interno.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Usa `Text` de `./VRText.jsx` (que envuelve el texto 3D de troika/drei y
 *   fuerza texto negro dentro del visor VR para máxima legibilidad).
 * - Lee colores y variantes culturales desde `./wixarikaTheme.js`.
 * - Decora las esquinas y la cresta superior con `./TsikuriDiamond.jsx` (el
 *   rombo sagrado "Ojo de Dios").
 * - Usa `./WixarikaVRButton.jsx` para renderizar el botón de "Cerrar" opcional.
 * - Lo importan distintos menús y paneles flotantes de la escena 3D de BiblioVR.
 * ============================================================================ */

// Importamos React y el hook `useRef`.
// `useRef` nos permite guardar una referencia directa a un objeto 3D real de Three.js
// (en este caso el `<group>` raíz del panel) sin provocar re-renders en React.
import React, { useRef } from 'react';

// Importamos dos hooks fundamentales de React Three Fiber (`@react-three/fiber`):
// - `useFrame`: ejecuta una función en cada fotograma del bucle de renderizado 3D.
// - `useThree`: nos da acceso al estado interno de Three.js (como la `camera` activa).
import { useFrame, useThree } from '@react-three/fiber';

// Importamos nuestro componente `Text` personalizado desde `VRText.jsx`.
// IMPORTANTE en este proyecto: siempre usamos este `Text` y NO el de `@react-three/drei`
// directamente, porque cuando el visitante entra al visor VR fuerza el color negro
// para que sea súper fácil de leer a través de las lentes.
import { Text } from './VRText.jsx';

// Importamos el sistema de diseño Wixárika:
// - `WIXARIKA_VARIANTS`: diccionario con paletas temáticas (solar, cantera, water, etc.).
// - `VR_TYPOGRAPHY_PALETTE`: paleta estricta de 2 colores para máxima legibilidad en VR.
import { WIXARIKA_VARIANTS, VR_TYPOGRAPHY_PALETTE } from './wixarikaTheme.js';

// Importamos `TsikuriDiamond`, el motivo geométrico 3D del "Ojo de Dios" Wixárika
// que decora la parte superior y las esquinas del panel.
import { TsikuriDiamond } from './TsikuriDiamond.jsx';

// Importamos `WixarikaVRButton`, nuestro botón 3D interactivo, que usaremos aquí
// para mostrar el botón "Cerrar" en la esquina superior derecha cuando exista `onClose`.
import { WixarikaVRButton } from './WixarikaVRButton.jsx';

/**
 * WixarikaVRFloatingPanel - Panel Flotante Espacial Reutilizable
 * Base para menús, paneles de lectura, diálogos y módulos interactivos.
 * Aplica paleta estricta de 2 colores y tipografía de alto impacto en VR.
 */
// Declaramos y exportamos el componente funcional `WixarikaVRFloatingPanel`.
// Desestructuramos todas sus props con valores por defecto claros:
// - `title`: texto principal del encabezado del panel.
// - `subtitle`: texto secundario opcional debajo del título.
// - `width` / `height`: ancho y alto del panel en metros dentro del mundo 3D (por defecto 2.4m x 1.8m).
// - `position`: coordenadas `[x, y, z]` donde flota el panel en el espacio 3D.
// - `rotation`: rotación inicial `[rotX, rotY, rotZ]` en radianes.
// - `billboard`: si es `true`, el panel gira automáticamente en horizontal para mirar a la cámara.
// - `variant`: nombre del tema visual ('solar' por defecto, o 'cantera', 'water', etc.).
// - `onClose`: función callback que se ejecuta al pulsar el botón "Cerrar". Si no se pasa, no aparece el botón.
// - `onRegister` / `onUnregister` / `registerMesh` / `unregisterMesh`: funciones para conectar
//   el botón "Cerrar" al sistema de raycaster (detección de mirada Gaze Fuse).
// - `hoveredId`: ID del botón que el usuario está apuntando actualmente con la mirada o puntero.
// - `fuseProgress`: avance de 0 a 1 del temporizador de mirada fija (Gaze Fuse).
// - `children`: cualquier elemento 3D de React que coloques dentro de `<WixarikaVRFloatingPanel>...</WixarikaVRFloatingPanel>`.
export function WixarikaVRFloatingPanel({
  title,
  subtitle,
  width = 2.4,
  height = 1.8,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  billboard = false,
  variant = 'solar',
  onClose,
  onRegister,
  onUnregister,
  registerMesh,
  unregisterMesh,
  hoveredId,
  fuseProgress = 0,
  children
}) {
  // Referencia al `<group>` contenedor de Three.js para poder rotarlo en `useFrame`.
  const panelRef = useRef();

  // Extraemos la `camera` actual de la escena 3D usando `useThree()`.
  // Nos servirá para saber en qué posición `[x, y, z]` está la cabeza/ojos del visitante.
  const { camera } = useThree();

  // Bandera booleana rápida para saber si el panel usa el tema claro de piedra "cantera".
  const isCantera = variant === 'cantera';

  // Buscamos la configuración de colores correspondiente a `variant`.
  // Si alguien pasa un nombre de variante inexistente, caemos de forma segura en `WIXARIKA_VARIANTS.solar`.
  const theme = WIXARIKA_VARIANTS[variant] || WIXARIKA_VARIANTS.solar;

  // Calculamos la mitad del ancho (`halfW`) y la mitad del alto (`halfH`).
  // En Three.js el punto `[0, 0, 0]` de un plano está justo en su CENTRO, así que:
  // - El borde izquierdo está en `-halfW` y el derecho en `+halfW`.
  // - El borde inferior está en `-halfH` y el superior en `+halfH`.
  const halfW = width / 2;
  const halfH = height / 2;

  // Color de la placa de fondo: crema piedra cálida si es 'cantera', u obsidiana oscura si es otra variante.
  const baseBg = isCantera ? '#faf6eb' : '#070a14';

  // Paleta estricta de 2 colores para textos (garantiza alto contraste en VR):
  // - En cantera (fondo claro): carbón profundo para el título y marrón ámbar oscuro para el subtítulo.
  // - En variantes oscuras: blanco puro (`primary`) y oro sagrado (`secondary`).
  const titleColor = isCantera ? '#1c1917' : VR_TYPOGRAPHY_PALETTE.primary;     // Blanco o carbón profundo
  const subtitleColor = isCantera ? '#78350f' : VR_TYPOGRAPHY_PALETTE.secondary; // Oro sagrado cálido o ámbar

  // Si billboard está activo, orientar suavemente hacia la cámara en cada fotograma.
  // `useFrame` corre automáticamente en el loop de animación de WebGL (~60 a 90 veces por segundo).
  useFrame(() => {
    // Verificamos que el modo `billboard` esté encendido y que existan tanto el grupo 3D como la cámara.
    if (billboard && panelRef.current && camera) {
      // `lookAt(x, y, z)` gira el panel para que su cara frontal apunte a ese punto.
      // Truco pro de VR: pasamos la `x` y la `z` de la cámara, pero mantenemos la `y` del propio panel
      // (`panelRef.current.position.y`). Así el panel solo gira sobre su eje vertical (izquierda/derecha)
      // y nunca se inclina hacia arriba o abajo de forma incómoda si el usuario mira el suelo o el techo.
      panelRef.current.lookAt(camera.position.x, panelRef.current.position.y, camera.position.z);
    }
  });

  // Renderizamos la jerarquía 3D del panel usando JSX de React Three Fiber.
  // Nota sobre el eje Z (profundidad): en Three.js, valores Z más negativos están MÁS ATRÁS
  // y valores Z más positivos están MÁS AL FRENTE (más cerca del usuario).
  // Separar cada capa por unos pocos milímetros (ej. -0.01, -0.005, 0.001, 0.005)
  // evita el "z-fighting" (cuando dos planos a la misma profundidad parpadean entre sí).
  return (
    // `<group>` es como un `<div>` en 3D: agrupa mallas y textos para moverlos y rotarlos todos juntos.
    <group ref={panelRef} position={position} rotation={rotation}>
      {/* 1. Borde perimetral resplandeciente:
          Un plano colocado 1 cm atrás (`z = -0.01`) que es 5 cm más ancho y alto que el panel,
          creando un marco luminoso alrededor de todo el perímetro con transparencia (`opacity={0.7}`). */}
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[width + 0.05, height + 0.05]} />
        <meshBasicMaterial color={theme.borderColor} transparent opacity={0.7} />
      </mesh>

      {/* 2. Placa base (Cantera o Obsidiana Sagrada):
          Es el "cuerpo" principal del panel, colocado ligeramente adelante del borde (`z = -0.005`).
          Usamos `meshBasicMaterial` porque no depende de las luces de la sala: así el texto
          siempre conserva el mismo contraste alto sin sombras molestas encima. */}
      <mesh position={[0, 0, -0.005]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={baseBg} transparent opacity={0.96} />
      </mesh>

      {/* 3. Cenefa superior decorativa:
          Una franja horizontal delgada (`0.03` m de alto y `95%` del ancho) ubicada justo
          debajo del borde superior (`y = halfH - 0.04`) y 1 mm por delante de la placa (`z = 0.001`). */}
      <mesh position={[0, halfH - 0.04, 0.001]}>
        <planeGeometry args={[width * 0.95, 0.03]} />
        <meshBasicMaterial color={theme.accentColor} transparent opacity={0.8} />
      </mesh>

      {/* 4. Cresta Sagrada Tsikuri en la parte superior central:
          Corona el panel sobresaliendo 4 cm por encima del borde superior (`halfH + 0.04`),
          usando los colores de cuentas de chaquira definidos en el tema actual. */}
      <TsikuriDiamond
        size={0.14}
        position={[0, halfH + 0.04, 0.006]}
        colors={theme.chaquiraBeads}
      />

      {/* 5. Rombos Tsikuri en las esquinas superiores:
          Dos "Ojos de Dios" más pequeños (`size={0.09}`) en las esquinas superior izquierda
          (`-halfW + 0.06`) y superior derecha (`halfW - 0.06`) para enmarcar el encabezado. */}
      <TsikuriDiamond
        size={0.09}
        position={[-halfW + 0.06, halfH - 0.06, 0.005]}
        colors={theme.chaquiraBeads}
      />
      <TsikuriDiamond
        size={0.09}
        position={[halfW - 0.06, halfH - 0.06, 0.005]}
        colors={theme.chaquiraBeads}
      />

      {/* 6. Encabezado del Panel (Con ancho protegido para evitar colisión con el botón cerrar):
          Si existe `onClose`, desplazamos este grupo 25 cm a la izquierda (`x = -0.25`) para dejar
          espacio libre al botón "Cerrar" en la derecha; si no hay botón, queda centrado (`x = 0`). */}
      <group position={[onClose ? -0.25 : 0, halfH - 0.18, 0.005]}>
        {/* Título principal en 3D:
            - `fontSize`: se escala con el ancho del panel pero protegido entre 0.095 m y 0.125 m
              usando `Math.max(min, Math.min(max, valor))` (técnica llamada "clamp").
            - `anchorX="center"` y `anchorY="middle"` centran el texto respecto a su posición.
            - `maxWidth`: envuelve el texto en múltiples líneas si es largo, más estrecho si hay botón Cerrar.
            - `outlineWidth`: agrega un contorno oscuro sutil solo en temas oscuros para resaltar sobre el fondo. */}
        <Text
          position={[0, subtitle ? 0.015 : -0.025, 0]}
          fontSize={Math.max(0.095, Math.min(0.125, width * 0.035))}
          color={titleColor}
          anchorX="center"
          anchorY="middle"
          maxWidth={onClose ? width * 0.58 : width * 0.85}
          textAlign="center"
          outlineWidth={isCantera ? 0 : 0.002}
          outlineColor="#040711"
        >
          {title}
        </Text>

        {/* Renderizado condicional del subtítulo: solo se crea en la escena 3D si la prop `subtitle` tiene valor.
            Se ubica 9.5 cm debajo del centro del encabezado (`y = -0.095`) con tamaño clamped entre 0.078 y 0.092 m. */}
        {subtitle && (
          <Text
            position={[0, -0.095, 0]}
            fontSize={Math.max(0.078, Math.min(0.092, width * 0.026))}
            color={subtitleColor}
            anchorX="center"
            anchorY="middle"
            maxWidth={onClose ? width * 0.60 : width * 0.88}
            textAlign="center"
          >
            {subtitle}
          </Text>
        )}

        {/* Separador horizontal luminoso debajo del encabezado:
            Nota este detalle inteligente: si el `<group>` padre se movió `-0.25` a la izquierda por `onClose`,
            aquí compensamos con `+0.25` en X para que la línea separadora vuelva a quedar perfectamente centrada
            respecto al panel completo. */}
        <mesh position={[onClose ? 0.25 : 0, -0.165, 0]}>
          <planeGeometry args={[width * 0.88, 0.004]} />
          <meshBasicMaterial color={theme.borderGlow} transparent opacity={0.5} />
        </mesh>
      </group>

      {/* 7. Botón de Cerrar (Posicionado en esquina superior derecha sin colisión):
          Solo se muestra si el componente padre pasó una función `onClose`.
          Se coloca a `z = 0.008` (3 mm por delante del texto) para que el raycaster lo golpee
          primero y nunca quede bloqueado por la placa del panel.
          Reenviamos todas las props de interacción VR (`onRegister`, `registerMesh`, `hoveredId`, `fuseProgress`)
          para que se pueda activar tanto con clic de ratón como mirando fijo (Gaze Fuse). */}
      {onClose && (
        <group position={[halfW - 0.40, halfH - 0.18, 0.008]}>
          <WixarikaVRButton
            id="panel-btn-close"
            label="Cerrar"
            iconName="x"
            variant={isCantera ? 'cantera' : 'danger'}
            width={0.52}
            height={0.18}
            onClick={onClose}
            onRegister={onRegister}
            onUnregister={onUnregister}
            registerMesh={registerMesh}
            unregisterMesh={unregisterMesh}
            hoveredId={hoveredId}
            fuseProgress={fuseProgress}
            showDiamonds={false}
          />
        </group>
      )}

      {/* 8. Área de Contenido Hijo:
          Todo lo que el desarrollador coloque dentro de `<WixarikaVRFloatingPanel> ... </WixarikaVRFloatingPanel>`
          aparece aquí, ligeramente desplazado hacia abajo (`y = -0.06`) para respetar el espacio del encabezado
          y 5 mm por delante de la placa base (`z = 0.005`). */}
      <group position={[0, -0.06, 0.005]}>
        {children}
      </group>
    </group>
  );
}

// Exportación por defecto además de la exportación nombrada (`export function`),
// para que otros archivos puedan importarlo con o sin llaves.
export default WixarikaVRFloatingPanel;
