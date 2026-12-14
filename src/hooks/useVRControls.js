/* ============================================================================
 * 🎬 EPISODIO: Centralizando todo el control de la escena VR en un Custom Hook
 * Archivo: src/hooks/useVRControls.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Bienvenidos! Cuando una aplicación 3D empieza a crecer, es muy fácil que el
 * componente principal de la vista se llene de decenas de `useState`, `useRef`
 * y manejadores de botones. La solución profesional en React es extraer toda
 * esa "consola de mando" a un Custom Hook como este: `useVRControls`.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Administra en un solo lugar todo el estado interactivo de la vista del visor
 * (`VRView.jsx`): si la simulación está reproduciéndose o en pausa, velocidad,
 * modos de cámara, iluminación del entorno, activación del modo VR (ya sea
 * WebXR nativo en lentes o modo visor estereoscópico Cardboard en celular),
 * reinicio de la escena y referencias para disparar acciones imperativas dentro
 * del lienzo 3D (recentrar cámara o iniciar la sesión WebXR).
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - `useState`: múltiples estados independientes para modelar la UI y escena 3D.
 * - `useRef`: "cajitas mutables" cuyo `.current` guarda referencias a funciones
 *   sin provocar re-renderizados cuando cambian (puente entre la UI 2D y la
 *   escena 3D de React Three Fiber).
 * - `useCallback`: memoriza funciones (`handleRestart`, `toggleVRMode`) para
 *   que conserven la misma identidad en memoria entre renderizados y no disparen
 *   efectos o re-renders innecesarios en componentes hijos.
 * - Actualización funcional de estado (`setRestartKey((k) => k + 1)` y
 *   `setVrMode((prev) => ...)`): la forma más segura en React de calcular un
 *   nuevo valor basándose en el valor anterior sin depender de cierres viejos.
 * - `async / await`: esperar permisos del giroscopio en iOS antes de entrar a
 *   modo visor de respaldo.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lo consume principalmente `src/views/VRView.jsx`, que reparte estos estados
 *   y funciones entre la escena 3D (`MuseumScene.jsx`) y la interfaz superior
 *   (`UIOverlay.jsx`).
 * - Utiliza `WebXRService` (`src/services/webxrService.js`) para pedir permisos
 *   de orientación en iOS y alternar pantalla completa (`toggleFullscreen`).
 * - Se re-exporta desde `src/hooks/index.js`.
 * ============================================================================
 */

// Importamos tres hooks esenciales de React:
// - `useState`: guarda valores reactivos (si cambian, React actualiza la vista).
// - `useCallback`: congela la referencia de una función para evitar recrearla en cada render.
// - `useRef`: crea un objeto `{ current: ... }` que sobrevive entre renders sin causar re-render.
import { useState, useCallback, useRef } from 'react';

// Servicio auxiliar que encapsula llamadas del navegador relacionadas con VR:
// permisos de sensores de movimiento en iOS y modo pantalla completa (Fullscreen API).
import { WebXRService } from '../services/webxrService.js';

/**
 * Custom hook encargado de gestionar el estado del visor VR, parámetros de
 * simulación, iluminación, modos de cámara y activación de Realidad Virtual.
 */
export function useVRControls() {
  // --------------------------------------------------------------------------
  // 1. ESTADOS DE SIMULACIÓN Y CÁMARA
  // --------------------------------------------------------------------------

  // Indica si las animaciones / simulación están corriendo (`true`) o pausadas (`false`).
  const [isPlaying, setIsPlaying] = useState(true);

  // Multiplicador de velocidad de la simulación (1.0 = velocidad normal).
  const [speed, setSpeed] = useState(1.0);

  // Indica si el modo de seguimiento automático de cámara está activo o no.
  const [followActive, setFollowActive] = useState(false);

  // Tipo de ángulo cuando la cámara sigue un objetivo:
  // 'chase' (persecución trasera), 'side' (lateral) o 'roof' (desde el techo).
  const [followType, setFollowType] = useState('chase'); // 'chase' | 'side' | 'roof'

  // Punto de vista fijo seleccionado cuando no se sigue un objeto:
  // 'origin' (posición inicial), 'center' (centro) o 'aerial' (vista aérea).
  const [fixedView, setFixedView] = useState('origin'); // 'origin' | 'center' | 'aerial'

  // Ambiente de iluminación de la escena 3D:
  // 'day' (día), 'sunset' (atardecer) o 'night' (noche).
  const [lightMode, setLightMode] = useState('day'); // 'day' | 'sunset' | 'night'

  // Indica si el modo VR de respaldo en pantalla dividida (Cardboard / Homido) está encendido.
  const [vrMode, setVrMode] = useState(false);

  // Referencia al objeto 3D de un modelo móvil (si alguna escena lo registra para seguirlo).
  const [carObj, setCarObj] = useState(null);

  // Contador numérico usado como "key" de React: cada vez que aumenta (0 -> 1 -> 2...),
  // React puede reiniciar limpiamente los componentes que dependen de este valor.
  const [restartKey, setRestartKey] = useState(0);

  // --------------------------------------------------------------------------
  // 2. REFERENCIAS IMPERATIVAS (PUENTE CON LA ESCENA 3D)
  // --------------------------------------------------------------------------

  // Guarda una función callback registrada desde la escena 3D para recentrar
  // la mirada del visitante hacia el frente (Bienvenida) al pulsar el botón de recentrar.
  const onRecenterRef = useRef(null);

  // Guarda la función que dispara la sesión oficial de WebXR inmersivo (cuando
  // el dispositivo tiene lentes compatibles y el gestor `@react-three/xr` está listo).
  const onWebXRTriggerRef = useRef(null);

  // --------------------------------------------------------------------------
  // 3. ACCIONES MEMORIZADAS CON `useCallback`
  // --------------------------------------------------------------------------

  // Reinicia la experiencia a su estado inicial de cámara y contador.
  // Al pasar `[]` como dependencias, esta función nunca cambia de referencia.
  const handleRestart = useCallback(() => {
    // Usamos la forma funcional `(k) => k + 1` para garantizar que siempre
    // sumamos 1 al valor más reciente de `restartKey`.
    setRestartKey((k) => k + 1);
    // Desactivamos cualquier seguimiento de cámara activo.
    setFollowActive(false);
    // Devolvemos la vista fija al punto de origen.
    setFixedView('origin');
  }, []);

  // Alterna el modo de Realidad Virtual cuando el usuario pulsa el botón VR.
  // Es `async` porque en iPhone/iPad (iOS) pedir permiso al giroscopio es asíncrono.
  const toggleVRMode = useCallback(async () => {
    // 1. Si el gestor oficial WebXR esta listo, lanzar la sesion nativa
    //    (por ejemplo en Meta Quest o navegadores con visor WebXR conectado).
    if (onWebXRTriggerRef.current) {
      // Ejecutamos la función registrada por la escena 3D y salimos de inmediato
      // para no mezclar el modo WebXR nativo con el modo Cardboard de respaldo.
      onWebXRTriggerRef.current();
      return;
    }

    // 2. Solicitar permisos de giroscopio en iOS si aplica.
    //    En Safari sobre iPhone/iPad, el sistema exige pedir permiso tras un toque
    //    del usuario antes de poder leer el movimiento de la cabeza.
    await WebXRService.requestOrientationPermission();

    // 3. Modo visor manual de respaldo (Cardboard / Split Screen):
    //    Invertimos el valor actual de `vrMode` usando el callback `(prev) => ...`.
    setVrMode((prev) => {
      // Calculamos el nuevo estado opuesto (`false -> true` o `true -> false`).
      const next = !prev;
      // Entramos a pantalla completa si activamos VR, o salimos si lo desactivamos,
      // para ocultar las barras del navegador dentro del visor de celular.
      WebXRService.toggleFullscreen(next);
      // Retornamos el nuevo booleano para que React actualice `vrMode`.
      return next;
    });
  }, []);

  // --------------------------------------------------------------------------
  // 4. INTERFAZ PÚBLICA DEL HOOK
  // --------------------------------------------------------------------------
  // Devolvemos todos los valores, setters, acciones y refs en un solo objeto
  // para que el componente consumidor desestructure solo lo que necesite.
  return {
    isPlaying,
    setIsPlaying,
    speed,
    setSpeed,
    followActive,
    setFollowActive,
    followType,
    setFollowType,
    fixedView,
    setFixedView,
    lightMode,
    setLightMode,
    vrMode,
    setVrMode,
    carObj,
    setCarObj,
    restartKey,
    handleRestart,
    toggleVRMode,
    onRecenterRef,
    onWebXRTriggerRef
  };
}

// Exportación por defecto adicional por conveniencia al importar el módulo.
export default useVRControls;
