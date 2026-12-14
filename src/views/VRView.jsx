/*
 * ============================================================================
 * 🎬 EPISODIO: src/views/VRView.jsx — UNIENDO EL MUNDO 3D CON LA INTERFAZ 2D
 * ============================================================================
 * ¡Hola y bienvenido a este episodio del Museo Virtual Wixárika (BiblioVR)!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Imagina que tienes dos mundos que deben trabajar perfectamente sincronizados:
 * 1) El mundo 3D interactivo (renderizado con Three.js y React Three Fiber)
 *    que además soporta lentes de Realidad Virtual (WebXR).
 * 2) Una capa 2D encima (HUD / botones flotantes en pantalla) para controlar
 *    reproducción, velocidad, cámara, iluminación y el botón de entrar a VR.
 *
 * `VRView.jsx` es el componente "contenedor" (o vista principal) que junta
 * esas dos capas bajo un mismo techo y les conecta los mismos "cables" de
 * estado para que, cuando pulsas un botón 2D, la escena 3D reaccione al
 * instante (y viceversa).
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Custom Hooks (`useVRControls`): cómo mantener una vista limpia y fácil de
 *    leer delegando toda la lógica de estados (`useState`, `useRef`,
 *    `useCallback`) a un hook especializado.
 * 2. Desestructuración de objetos en JavaScript (`const { a, b } = ...`):
 *    cómo extraer múltiples estados y funciones de golpe desde el hook.
 * 3. Lifting State Up (Elevar el estado) y paso de props: por qué el estado
 *    vive aquí arriba y se reparte hacia abajo tanto a `<Scene />` como a
 *    `<UIOverlay />`.
 * 4. Comunicación imperativa mediante `useRef` (`onRecenterRef` y
 *    `onWebXRTriggerRef`) + Optional Chaining (`?.()`): cómo un botón 2D puede
 *    invocar una función interna de la escena 3D sin causar re-renders extra.
 * 5. Clases de utilidad de Tailwind CSS (`relative`, `w-full`, `h-full`,
 *    `overflow-hidden`, `bg-black`, `select-none`) para crear un lienzo a
 *    pantalla completa sin barras de desplazamiento ni selección accidental de
 *    texto al arrastrar la cámara.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Consume el custom hook `useVRControls` desde `src/hooks/useVRControls.js`.
 * - Renderiza `<Scene />` (`src/components/Scene.jsx`) para el lienzo 3D/WebXR.
 * - Renderiza `<UIOverlay />` (`src/components/UIOverlay.jsx`) para los
 *   controles flotantes en pantalla normal.
 * - Se re-exporta a través del archivo barril `src/views/index.js`.
 * ============================================================================
 */

// Importamos React para poder escribir sintaxis JSX (<main>, <Scene />, etc.).
import React from 'react';
// Importamos el componente del lienzo 3D construido con React Three Fiber y Three.js.
import { Scene } from '../components/Scene.jsx';
// Importamos la capa de interfaz 2D (botones y controles flotantes sobre el 3D).
import { UIOverlay } from '../components/UIOverlay.jsx';
// Importamos nuestro Custom Hook que centraliza todo el estado de control 3D y VR.
import { useVRControls } from '../hooks/useVRControls.js';

/**
 * VRView - Vista principal de visualización 3D y entorno WebXR
 *
 * 💡 PATRÓN DE DISEÑO: "Smart Container" (Contenedor coordinador).
 * Este componente no dibuja mallas 3D ni botones por sí mismo; su único rol
 * es obtener el estado centralizado desde `useVRControls()` y repartirlo como
 * props sincronizadas entre `<Scene />` y `<UIOverlay />`.
 */
export function VRView() {
  // Desestructuramos todas las piezas que nos entrega nuestro custom hook `useVRControls()`:
  // En lugar de escribir `controls.isPlaying`, `controls.speed`, etc., sacamos
  // cada variable directamente a constantes locales más limpias y legibles.
  const {
    // Bandera booleana: indica si la animación/recorrido está corriendo (`true`) o pausado (`false`).
    isPlaying,
    // Función setter para alternar entre reproducir y pausar.
    setIsPlaying,
    // Número multiplicador de velocidad de la simulación (p. ej. 1.0 = velocidad normal).
    speed,
    // Función setter para cambiar la velocidad desde el panel de controles.
    setSpeed,
    // Bandera booleana: indica si la cámara está siguiendo automáticamente un objetivo 3D.
    followActive,
    // Función setter para activar o desactivar el seguimiento automático de cámara.
    setFollowActive,
    // Modo/ángulo de seguimiento cuando `followActive` está encendido ('chase' | 'side' | 'roof').
    followType,
    // Función setter para elegir el tipo de cámara de seguimiento.
    setFollowType,
    // Punto de vista fijo cuando no se sigue un objetivo ('origin' | 'center' | 'aerial').
    fixedView,
    // Función setter para saltar entre vistas fijas predefinidas.
    setFixedView,
    // Ambiente de iluminación de la escena ('day' | 'sunset' | 'night').
    lightMode,
    // Función setter para cambiar la iluminación del entorno 3D.
    setLightMode,
    // Bandera booleana: indica si el modo Realidad Virtual (visor estereoscópico / WebXR) está activo.
    vrMode,
    // Función setter para actualizar `vrMode` (por ejemplo, si el visor sale de la sesión).
    setVrMode,
    // Referencia de estado al objeto 3D móvil que la cámara puede seguir dentro de la escena.
    carObj,
    // Función setter que usa `<Scene />` para registrar el objeto 3D una vez cargado.
    setCarObj,
    // Contador numérico (0, 1, 2...): al cambiar, indica a la escena que debe reiniciarse.
    restartKey,
    // Acción memorizada (useCallback) que incrementa `restartKey` y resetea la cámara al origen.
    handleRestart,
    // Acción asíncrona memorizada para entrar/salir de WebXR o modo visor móvil (con permisos iOS).
    toggleVRMode,
    // Ref mutable (`{ current: fn }`) donde `<Scene />` guarda su función interna para recentrar la cámara.
    onRecenterRef,
    // Ref mutable (`{ current: fn }`) donde `<Scene />` guarda el disparador oficial de WebXR.
    onWebXRTriggerRef
  } = useVRControls();

  // Retornamos el árbol JSX de la vista:
  // - `<main>`: etiqueta semántica HTML5 que indica el contenido principal de la pantalla.
  // - Clases de Tailwind CSS explicadas una por una:
  //   * `relative`: convierte este contenedor en referencia para posicionar capas absolutas encima.
  //   * `w-full h-full`: ocupa el 100% del ancho y el 100% del alto disponibles.
  //   * `overflow-hidden`: recorta cualquier desbordamiento para evitar barras de scroll sobre el 3D.
  //   * `bg-black`: fondo negro mientras carga el canvas WebGL (evita destellos blancos).
  //   * `select-none`: impide seleccionar texto por accidente al arrastrar el mouse para girar la cámara.
  return (
    <main className="relative w-full h-full overflow-hidden bg-black select-none">
      {/* Lienzo 3D con React Three Fiber.
          Le pasamos todo el estado (lectura y escritura) para que la cámara, las luces,
          la simulación y el gestor WebXR respondan en tiempo real, más las dos refs
          (`onRecenterRef`, `onWebXRTriggerRef`) para que la escena exponga sus funciones
          imperativas hacia afuera, y `onRestart` / `restartKey` para reiniciar el recorrido. */}
      <Scene
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
        speed={speed}
        setSpeed={setSpeed}
        followActive={followActive}
        setFollowActive={setFollowActive}
        followType={followType}
        setFollowType={setFollowType}
        fixedView={fixedView}
        setFixedView={setFixedView}
        lightMode={lightMode}
        setLightMode={setLightMode}
        vrMode={vrMode}
        setVrMode={setVrMode}
        carObj={carObj}
        setCarObj={setCarObj}
        onRecenterRef={onRecenterRef}
        onWebXRTriggerRef={onWebXRTriggerRef}
        onRestart={handleRestart}
        restartKey={restartKey}
      />

      {/* Interfaz de Usuario 2D (Modo Pantalla Normal).
          Flota encima del lienzo 3D compartiendo exactamente los mismos estados y setters
          que `<Scene />`. Fíjate en dos props clave al final:
          - `toggleVRMode`: dispara la secuencia completa de activación de Realidad Virtual.
          - `onRecenter={() => onRecenterRef.current?.()}`: función flecha que invoca
            el método guardado dentro de la ref usando el encadenamiento opcional `?.()`,
            así que si la escena 3D todavía no registró la función (`current` es `null`),
            no lanza ningún error en tiempo de ejecución. */}
      <UIOverlay
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
        speed={speed}
        setSpeed={setSpeed}
        followActive={followActive}
        setFollowActive={setFollowActive}
        followType={followType}
        setFollowType={setFollowType}
        fixedView={fixedView}
        setFixedView={setFixedView}
        lightMode={lightMode}
        setLightMode={setLightMode}
        vrMode={vrMode}
        toggleVRMode={toggleVRMode}
        onRestart={handleRestart}
        onRecenter={() => onRecenterRef.current?.()}
      />
    </main>
  );
}

// Exportamos también `VRView` como exportación por defecto para mayor comodidad al importar.
export default VRView;
