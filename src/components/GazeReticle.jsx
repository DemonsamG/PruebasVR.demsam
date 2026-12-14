/* ============================================================================
 * 🎬 EPISODIO: Retícula Central 3D, Gaze Fuse y Gatillo Físico (VR y 2D)
 * Archivo: src/components/GazeReticle.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Bienvenidos a uno de los componentes más importantes de todo BiblioVR!
 * Si alguna vez te has preguntado cómo aparece ese puntito blanco justo en el
 * centro de tu vista en Realidad Virtual —y cómo logra saber exactamente qué
 * cuadro, libro o botón 3D estás mirando— hoy lo vas a entender línea por línea.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * En una biblioteca pública muchos visitantes (incluidos adultos mayores) usan
 * visores móviles sencillos como Google Cardboard o Homido Grab, que no tienen
 * mandos con joysticks. Otros visitantes exploran el museo desde computadora o
 * celular en Experiencia 2D.
 *
 * `GazeReticle` dibuja un punto fijo al centro de la cámara y unifica TODAS las
 * formas de apuntar y hacer clic en la escena 3D:
 * 1. **Gaze Fuse (Fusión por Mirada — solo en modo VR)**: miras un objeto 3D
 *    durante 2.0 segundos; el punto crece y cambia de blanco a naranja como
 *    indicador visual de carga hasta disparar el clic automáticamente.
 * 2. **Gatillo Físico WebXR / Cardboard / Homido Grab**: si presionas el botón
 *    del visor o un mando XR, dispara de inmediato sin esperar los 2.0 segundos.
 * 3. **Toque capacitivo en pantalla (modo visor sin WebXR)**: en visores como
 *    Homido Grab el botón físico toca físicamente la pantalla del celular; aquí
 *    lo interceptamos y lo convertimos en un disparo en el centro de la mira.
 * 4. **Teclado o disparador Bluetooth en VR**: teclas `Enter`, `Space`,
 *    `AudioVolumeUp` o `MediaPlayPause`.
 * 5. **Experiencia 2D con Pointer Lock**: cuando el cursor está capturado por
 *    `PointerLockLook.jsx`, el clic izquierdo del mouse dispara exactamente en
 *    el punto central de esta retícula.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - `createPortal` de React Three Fiber (`@react-three/fiber`): cómo "pegar"
 *   objetos 3D directamente como hijos de la cámara (`camera`), logrando que
 *   la retícula siga tu mirada automáticamente en 2D y VR.
 * - `useFrame`: el bucle de animación a 60–90 fotogramas por segundo (FPS) y el
 *   uso de `delta` (segundos transcurridos desde el cuadro anterior).
 * - `THREE.Raycaster`, `camera.getWorldPosition` y `camera.getWorldDirection`:
 *   lanzar un rayo invisible desde el centro de tus ojos y respetar prioridades
 *   de paneles 3D (`prioritizeOnTopHits`) y bloqueadores (`userData.isBlocker`).
 * - Optimización en tiempo real: reutilizar instancias de `Raycaster` y
 *   `Vector3` con `useRef` para no crear basura en memoria en cada fotograma.
 * - Antirrebote (Debounce) de 260 ms para evitar dobles disparos entre eventos
 *   solapados (`touchstart`, `pointerdown`, `click`, `selectstart`, `select`).
 * - WebXR API en Three.js (`gl.xr`, `XRSession`, `xr.getController(0/1)`).
 * - Fases de eventos del DOM (`{ capture: true, passive: true }`),
 *   `e.stopPropagation()` y filtrado de botones HTML con `element.closest(...)`.
 * - Gráficos Three.js en JSX: `<group>`, `<mesh>`, `<circleGeometry>`,
 *   `<meshBasicMaterial>`, `renderOrder` (9998/9999), `depthTest={false}`,
 *   `depthWrite={false}`, `toneMapped={false}` e interpolación de color `.lerp()`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Usa `GazeFuseController` y `GAZE_FUSE_DEFAULT_DURATION` desde
 *   `src/services/gazeFuseService.js` (la lógica pura del temporizador de 2s).
 * - Reproduce efectos de sonido (hover y clic) con `SoundFX` desde
 *   `src/services/audioService.js`.
 * - Consulta `isPointerLockedTo` de `src/components/PointerLockLook.jsx` para
 *   coordinarse con el modo "tipo juego" en 2D.
 * - Usa `prioritizeOnTopHits` de `src/components/DrawOnTop.jsx` para que los
 *   menús/fichas dibujados encima tengan prioridad sobre los cuadros de atrás.
 * - Usa `isVisibleInHierarchy` de `src/utils/scenePicking.js` para ignorar
 *   mallas ocultas dentro de grupos invisibles.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES
// ----------------------------------------------------------------------------

// React y sus hooks esenciales:
// - `useRef`: guarda valores mutables y referencias a mallas 3D sin re-renderizar.
// - `useEffect`: registra y limpia listeners de WebXR, pantalla táctil, mouse y teclado.
// - `useMemo`: memoriza la instancia de `GazeFuseController` para no recrearla en cada render.
// - `useCallback`: memoriza funciones (`performCenterRaycast`, `firePhysicalTrigger`, etc.)
//   para mantener referencias estables en las dependencias de `useEffect` y `useMemo`.
import React, { useRef, useEffect, useMemo, useCallback } from 'react';

// Utilidades de React Three Fiber (`@react-three/fiber`):
// - `useFrame`: ejecuta una función en cada fotograma de renderizado (el "game loop").
// - `useThree`: devuelve `camera` y `gl` (el renderizador WebGL/WebXR).
// - `createPortal`: monta JSX 3D dentro de otro nodo de Three.js (aquí dentro de `camera`).
import { useFrame, useThree, createPortal } from '@react-three/fiber';

// Biblioteca 3D Three.js (`Raycaster`, `Vector3`, `Color`, `DoubleSide`).
import * as THREE from 'three';

// Servicio de audio procedural/efectos de sonido (beep suave al apuntar y clic al activar).
import { SoundFX } from '../services/audioService.js';

// Controlador de lógica pura para el temporizador de mirada de 2.0 segundos (Gaze Fuse).
import { GazeFuseController, GAZE_FUSE_DEFAULT_DURATION } from '../services/gazeFuseService.js';

// Función que nos indica si el mouse está capturado en modo Pointer Lock en 2D.
import { isPointerLockedTo } from './PointerLockLook.jsx';

// Reordena las intersecciones del rayo para que los paneles `DrawOnTop` (menús/fichas)
// siempre ganen frente a objetos de la sala 3D que estén detrás de ellos.
import { prioritizeOnTopHits } from './DrawOnTop.jsx';

// Comprueba que ni el objeto ni ninguno de sus grupos ancestros tenga `visible === false`.
import { isVisibleInHierarchy } from '../utils/scenePicking.js';

// ----------------------------------------------------------------------------
// 2. CONSTANTES DE CALIBRACIÓN VISUAL Y DE INTERACCIÓN
// ----------------------------------------------------------------------------

// Tiempo mínimo (en milisegundos) que debe pasar entre dos disparos físicos.
// Un solo toque del botón de Cardboard/Homido puede emitir a la vez `touchstart`,
// `pointerdown`, `click` y `selectstart`: este antirrebote (debounce) evita dobles clics.
const PHYSICAL_TRIGGER_DEBOUNCE_MS = 260;

// Punto central: blanco en reposo; en VR crece y se vuelve naranja mientras carga el Gaze Fuse
// Radio del círculo central en metros cuando estamos en modo 2D:
const DOT_RADIUS = 0.0045; // 2D: a 1.2 m ≈ 0.4° (un puntito que no tapa las letras)

// En el visor el punto casi no se veía: el doble de grueso y con un borde azul ligero
// Exportamos estas dos constantes para que pruebas y otros módulos puedan inspeccionarlas.
export const VR_DOT_RADIUS = 0.009;
export const VR_DOT_BORDER = '#3b82f6';

// Factor de escala máximo que alcanza el punto central cuando el Gaze Fuse llega al 100%.
const DOT_MAX_SCALE = 2.2;

// Colores pre-instanciados como `THREE.Color` fuera del componente para evitar
// crear objetos nuevos en cada fotograma durante la interpolación `.lerp()`.
const DOT_IDLE_COLOR = new THREE.Color('#ffffff'); // Blanco en reposo
const DOT_FUSE_COLOR = new THREE.Color('#E5A00D'); // Naranja dorado al cargar mirada

// Selector CSS que identifica controles de la interfaz HTML superpuesta (botones, enlaces,
// campos de texto o elementos marcados con `data-vr-ui="true"`). Si el usuario toca uno de
// estos controles HTML, la retícula 3D NO debe robarle el evento.
const HTML_INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, [role="button"], [data-vr-ui="true"]';

// ----------------------------------------------------------------------------
// 3. FUNCIÓN AUXILIAR: RESOLVER EL CALLBACK DEL OBJETO 3D GOLPEADO
// ----------------------------------------------------------------------------

/**
 * Resuelve el callback ejecutable (`onSelect` o `onClick`) subiendo por la jerarquía 3D.
 *
 * ¿Por qué subimos por `curr.parent`?
 * En Three.js un botón 3D suele ser un `<group>` padre con `userData={{ onSelect: fn }}`
 * que contiene varias mallas hijas (el fondo, el borde, el ícono, el texto). El Raycaster
 * golpea una malla hija, así que trepamos por el árbol de padres hasta encontrar el
 * manejador `onSelect` (o `onClick`) o un indicador `disabled`.
 */
function resolveTargetCallback(target) {
  let curr = target;
  while (curr) {
    // Si algún nivel está deshabilitado, bloqueamos la ejecución devolviendo `null`.
    if (curr.userData?.disabled) return null;
    // Priorizamos `onSelect` (convención VR/Gaze del museo) si es una función ejecutable.
    if (typeof curr.userData?.onSelect === 'function') return curr.userData.onSelect;
    // Como alternativa, aceptamos `onClick` almacenado en `userData`.
    if (typeof curr.userData?.onClick === 'function') return curr.userData.onClick;
    // Subimos al nodo padre en el grafo de escena de Three.js.
    curr = curr.parent;
  }
  // Llegamos a la raíz de la escena sin encontrar ningún callback.
  return null;
}

// ----------------------------------------------------------------------------
// 4. COMPONENTE PRINCIPAL: GazeReticle
// ----------------------------------------------------------------------------

/**
 * GazeReticle - Retícula Central con Gaze Fuse + Gatillo Físico Homido Grab / Cardboard / WebXR
 * Cumple con norma ISO 9241-210 y criterios WCAG 2.1 (HU-06).
 *
 * Características:
 * - Punto fijo en el centro del eje visual de la cámara (z = -1.2m) con halo oscuro fino
 *   para verse sobre fondos claros sin tapar las letras.
 * - Gaze Fuse de 2.0 segundos solo en modo VR: el punto crece y se vuelve naranja mientras carga.
 *   En la Experiencia 2D se selecciona con clic (no hay selección por mirada).
 * - Soporte completo de gatillo físico Homido Grab / Cardboard:
 *   1. WebXR nativo (`XRSession` selectstart/select + `gl.xr.getController(0/1)`),
 *      capturando los eventos `gaze`/`screen` de Chrome Android WebXR.
 *   2. Toque capacitivo en pantalla (`touchstart`/`pointerdown` en fase capture)
 *      en modo visor estereoscópico con antirrebote (260ms) para evitar dobles disparos.
 *   3. Controlador Bluetooth / teclado (`Enter`, `Space`, `AudioVolumeUp`) en modo VR.
 * - Retroalimentación auditiva y pulso visual inmediato al accionar el botón.
 *
 * Props:
 * - `interactiveObjects`: arreglo de objetos 3D o función `() => Object3D[]` que los devuelve.
 * - `onTrigger`: callback global opcional `(target) => void` al activar un objeto.
 * - `onHoverChange`: callback opcional `(target, isHovering) => void` (ej. para resaltar el borde).
 * - `fuseDuration`: segundos de carga del Gaze Fuse (por defecto 2.0s).
 * - `distance`: distancia en metros frente a la cámara donde se dibuja el punto (por defecto 1.2m).
 * - `enabled`: activa o pausa la retícula completa.
 * - `vrMode`: `true` en visor VR/estereoscópico (activa Gaze Fuse y gatillo táctil); `false` en 2D.
 */
export function GazeReticle({
  interactiveObjects = [],
  onTrigger,
  onHoverChange,
  fuseDuration = GAZE_FUSE_DEFAULT_DURATION,
  distance = 1.2,
  enabled = true,
  vrMode = false
}) {
  // Obtenemos la cámara activa y el renderizador WebGL (`gl`) desde React Three Fiber.
  const { camera, gl } = useThree();

  // Refs a elementos 3D para animarlos a 60+ FPS directamente en `useFrame` (sin `useState`,
  // que sería lentísimo si causara re-renders de React en cada fotograma):
  const dotGroupRef = useRef(); // `<group>` del punto + borde para escalarlo suavemente
  const dotMaterialRef = useRef(); // `<meshBasicMaterial>` del punto central para cambiar su color

  // Refs de estado de animación e interacción:
  const fuseRef = useRef(0); // Progreso actual del Gaze Fuse: número entre 0.0 (reposo) y 1.0 (disparo)
  const pulseRef = useRef(1); // Multiplicador temporal de escala para el "pulso" de confirmación al hacer clic
  const pulseTimeoutRef = useRef(null); // ID del `setTimeout` activo para poder cancelarlo limpiamente
  const lastPhysicalTriggerRef = useRef(0); // Marca de tiempo (`Date.now()`) del último gatillo físico (debounce)

  // Objetos matemáticos de Three.js reutilizados en cada raycast para evitar Garbage Collection:
  const raycaster = useRef(new THREE.Raycaster()); // El "láser invisible"
  const rayOrigin = useRef(new THREE.Vector3()); // Posición mundial [x, y, z] de la cámara
  const rayDir = useRef(new THREE.Vector3()); // Dirección unitaria [x, y, z] hacia donde mira la cámara

  // --------------------------------------------------------------------------
  // 4.1. ANIMACIÓN DE PULSO VISUAL AL DISPARAR
  // --------------------------------------------------------------------------

  // Pulso breve del punto al seleccionar algo (retroalimentación inmediata del clic / botón del visor)
  const triggerRingPulse = useCallback((scale = 1.6) => {
    // Agrandamos instantáneamente el multiplicador de pulso (ej. 1.6x o 1.3x).
    pulseRef.current = scale;
    // Si había un pulso anterior pendiente de terminar, cancelamos su temporizador.
    if (pulseTimeoutRef.current) clearTimeout(pulseTimeoutRef.current);
    // Después de 160 milisegundos, devolvemos el multiplicador a su tamaño normal (1).
    pulseTimeoutRef.current = setTimeout(() => {
      pulseRef.current = 1;
    }, 160);
  }, []);

  // Limpieza al desmontar el componente: evita que un `setTimeout` pendiente quede huérfano.
  useEffect(() => {
    return () => {
      if (pulseTimeoutRef.current) clearTimeout(pulseTimeoutRef.current);
    };
  }, []);

  // --------------------------------------------------------------------------
  // 4.2. RAYCAST CENTRAL DESDE LA MIRADA DE LA CÁMARA
  // --------------------------------------------------------------------------

  // Raycast central sincronizado con la pose real de la cámara (camera hereda siempre cameraRigRef,
  // incluso en WebXR donde WebXRManager sincroniza camera con la pose local de la cabeza;
  // nunca debemos llamar updateMatrixWorld sobre gl.xr.getCamera() porque borraría el rig).
  const performCenterRaycast = useCallback(() => {
    // Si aún no hay cámara lista, no podemos lanzar ningún rayo.
    if (!camera) return null;

    // 1. Actualizamos las matrices de los padres de la cámara (`updateParents = true`,
    //    `updateChildren = false`) para tener su posición y orientación exactas en el mundo.
    camera.updateWorldMatrix(true, false);
    // 2. Copiamos la posición global de la cámara en `rayOrigin.current`.
    camera.getWorldPosition(rayOrigin.current);
    // 3. Copiamos hacia dónde apunta la lente central de la cámara en `rayDir.current`.
    camera.getWorldDirection(rayDir.current);
    // 4. Apuntamos el Raycaster desde `rayOrigin` en la dirección `rayDir`.
    raycaster.current.set(rayOrigin.current, rayDir.current);

    // 5. Resolvemos la lista de objetos candidatos: aceptamos tanto un arreglo directo
    //    como una función getter (útil cuando la lista cambia dinámicamente sin re-renderizar).
    const objectsToTest = Array.isArray(interactiveObjects)
      ? interactiveObjects
      : typeof interactiveObjects === 'function'
      ? interactiveObjects()
      : [];

    // Si no hay nada interactivo en la sala, devolvemos `null` rápidamente.
    if (objectsToTest.length === 0) return null;

    // 6. Lanzamos el rayo de forma recursiva (`true` = inspecciona hijos de cada grupo) y
    //    reordenamos resultados con `prioritizeOnTopHits`.
    // Lo que está en un panel dibujado encima (menú/ficha) tiene prioridad sobre la sala
    const intersects = prioritizeOnTopHits(raycaster.current.intersectObjects(objectsToTest, true));

    // 7. Recorremos las intersecciones ordenadas de más cercana/prioritaria a más lejana:
    for (let i = 0; i < intersects.length; i++) {
      const candidate = intersects[i].object;
      // Ignoramos mallas ocultas o dentro de un `<group visible={false}>`.
      if (!isVisibleInHierarchy(candidate)) continue;
      // Si el rayo golpea un panel bloqueador sólido (ej. fondo del menú principal o modal),
      // detener aquí para jamás atravesar el menú hacia cuadros detrás.
      if (candidate.userData?.isBlocker) return null;
      // Si un botón concreto está deshabilitado, lo saltamos.
      if (candidate.userData?.disabled) continue;
      // ¡Encontramos el primer objeto interactivo válido bajo el punto central!
      return candidate;
    }
    // El rayo no golpeó ningún objeto interactivo válido.
    return null;
  }, [camera, interactiveObjects]);

  // --------------------------------------------------------------------------
  // 4.3. INSTANCIA DEL CONTROLADOR GAZE FUSE (LÓGICA DE 2.0 SEGUNDOS)
  // --------------------------------------------------------------------------

  // Control de estado y lógica del temporizador Gaze Fuse.
  // Usamos `useMemo` para crear una sola instancia estable mientras no cambien sus opciones.
  const controller = useMemo(() => {
    return new GazeFuseController({
      // Segundos que toma completar la mirada (por defecto 2.0s).
      fuseDuration,
      // Cuando la retícula entra en un nuevo objeto interactivo:
      onHoverStart: (target) => {
        SoundFX.playHover(); // Sonido sutil de retroalimentación al apuntar
        onHoverChange?.(target, true); // Avisamos al padre (por ejemplo, para iluminar un borde)
      },
      // Cuando la retícula sale del objeto que estaba mirando:
      onHoverEnd: (target) => {
        fuseRef.current = 0; // Reiniciamos la barra/progreso visual a 0
        onHoverChange?.(target, false); // Quitamos el resaltado en el padre
      },
      // Cuando se completa el tiempo de 2.0s O se acciona el gatillo físico inmediato:
      onTrigger: (target) => {
        SoundFX.playClick(); // Sonido de confirmación de clic
        // Buscamos la función `onSelect` u `onClick` en el objeto o sus padres 3D.
        const cb = resolveTargetCallback(target);
        if (cb) {
          try {
            // Ejecutamos el callback del objeto protegido con try/catch para que
            // un error en un botón nunca congele la retícula completa.
            cb(target);
          } catch (err) {
            console.warn('GazeReticle onSelect error:', err);
          }
        }
        // Notificamos también al callback global `onTrigger` si el padre pasó uno.
        onTrigger?.(target);
        // Disparamos el pulso visual de confirmación (crece brevemente a 1.6x).
        triggerRingPulse(1.6);
      },
      // Se invoca en cada fotograma con `p` de 0.0 a 1.0 mientras se mantiene la mirada en VR.
      onProgress: (p) => {
        fuseRef.current = p;
      }
    });
  }, [fuseDuration, onTrigger, onHoverChange, triggerRingPulse]);

  // --------------------------------------------------------------------------
  // 4.4. DISPARADOR FÍSICO UNIFICADO CON ANTIRREBOTE (DEBOUNCE)
  // --------------------------------------------------------------------------

  // Disparo unificado y antirrebote del botón físico (Homido Grab / Cardboard / WebXR)
  const firePhysicalTrigger = useCallback(() => {
    // Si la retícula está desactivada, ignoramos cualquier disparo.
    if (!enabled) return false;

    // Antirrebote (Debounce): comparamos la hora actual en ms contra el último disparo.
    // Si pasaron menos de 260 ms, es un evento duplicado del mismo toque y lo descartamos.
    const now = Date.now();
    if (now - lastPhysicalTriggerRef.current < PHYSICAL_TRIGGER_DEBOUNCE_MS) {
      return false;
    }
    // Guardamos el instante de este disparo válido.
    lastPhysicalTriggerRef.current = now;

    // Raycast síncrono en el instante exacto de presionar el botón para nunca perder el objetivo
    // (si no detectara nada justo en ese milisegundo, usa el último objetivo que tenía el controlador).
    const liveHit = performCenterRaycast() || controller.currentTarget;
    if (liveHit) {
      // Disparamos inmediatamente sin esperar los 2.0 segundos del Gaze Fuse.
      return controller.triggerImmediate(liveHit);
    }

    // Pulso visual sutil incluso si no apunta a un botón para confirmar que el botón físico respondió
    triggerRingPulse(1.3);
    return false;
  }, [enabled, performCenterRaycast, controller, triggerRingPulse]);

  // --------------------------------------------------------------------------
  // 4.5. ESCUCHA #1: EVENTOS NATIVOS DE WEBXR (SESIONES Y MANDOS XR)
  // --------------------------------------------------------------------------

  // 1. Listeners nativos WebXR (Chrome Android + Homido Grab / Cardboard / visores XR)
  useEffect(() => {
    // `gl.xr` es el gestor WebXR incorporado dentro de `THREE.WebGLRenderer`.
    const xr = gl?.xr;
    if (!xr) return;

    // Referencia a la `XRSession` a la que estamos suscritos actualmente.
    let activeSession = null;

    // Callback común cuando el visor o mando XR dispara selección.
    const onXRSelect = () => {
      firePhysicalTrigger();
    };

    // Enlaza los eventos `selectstart` (al presionar) y `select` (al soltar) de una sesión WebXR.
    // Escuchar ambos asegura compatibilidad entre distintos navegadores/visores (el debounce
    // de 260 ms garantiza que solo se ejecute una vez).
    const bindSession = (session) => {
      if (!session || session === activeSession) return;
      activeSession = session;
      session.addEventListener('selectstart', onXRSelect);
      session.addEventListener('select', onXRSelect);
    };

    // Desenlaza los eventos cuando termina la sesión WebXR o se desmonta el componente.
    const unbindSession = () => {
      if (!activeSession) return;
      activeSession.removeEventListener('selectstart', onXRSelect);
      activeSession.removeEventListener('select', onXRSelect);
      activeSession = null;
    };

    // Cuando el usuario entra a una sesión WebXR, conectamos sus eventos.
    const onSessionStart = () => {
      bindSession(xr.getSession?.());
    };

    // Cuando el usuario sale de WebXR, limpiamos los eventos de esa sesión.
    const onSessionEnd = () => {
      unbindSession();
    };

    // Enlazar sesión si ya estaba activa al montar el componente
    const currentSession = xr.getSession?.();
    if (currentSession) {
      bindSession(currentSession);
    }

    // Nos suscribimos al ciclo de vida de sesiones WebXR en Three.js.
    xr.addEventListener('sessionstart', onSessionStart);
    xr.addEventListener('sessionend', onSessionEnd);

    // Enlazar también controladores WebXR 0 y 1 (Cardboard gaze/screen y mandos XR)
    const controllers = [];
    if (typeof xr.getController === 'function') {
      for (const idx of [0, 1]) {
        const ctrl = xr.getController(idx);
        if (ctrl) {
          ctrl.addEventListener('selectstart', onXRSelect);
          ctrl.addEventListener('select', onXRSelect);
          controllers.push(ctrl);
        }
      }
    }

    // Limpieza completa al desmontar o cuando cambian `gl` o `firePhysicalTrigger`.
    return () => {
      unbindSession();
      xr.removeEventListener('sessionstart', onSessionStart);
      xr.removeEventListener('sessionend', onSessionEnd);
      controllers.forEach((ctrl) => {
        ctrl.removeEventListener('selectstart', onXRSelect);
        ctrl.removeEventListener('select', onXRSelect);
      });
    };
  }, [gl, firePhysicalTrigger]);

  // --------------------------------------------------------------------------
  // 4.6. ESCUCHA #2: TOQUE CAPACITIVO, POINTER LOCK 2D Y TECLADO/BLUETOOTH
  // --------------------------------------------------------------------------

  // 2. Listeners táctiles capacitivos (Homido Grab en modo estereoscópico / iOS / Android sin WebXR)
  //    y teclado/disparador Bluetooth en modo VR
  useEffect(() => {
    // Helper que detecta si el elemento HTML tocado es (o está dentro de) un botón/control
    // de la barra superior o modal HTML, usando `Element.prototype.closest(selector)`.
    const isHtmlControl = (target) => {
      return Boolean(target && typeof target.closest === 'function' && target.closest(HTML_INTERACTIVE_SELECTOR));
    };

    // Listener para pantallas táctiles (celulares y tabletas).
    const onTouchStart = (e) => {
      // Solo en modo visor el toque es el "botón" del Homido Grab. En la Experiencia 2D los
      // toques son para girar la vista (OrbitControls) y para tocar objetos directamente
      // (onClick de R3F); si disparaban la retícula, arrastrar seleccionaba lo que estuviera
      // al centro y la cámara se iba a otra sala.
      if (!enabled || !vrMode) return;
      // Si el usuario tocó un botón HTML (ej. "Salir de VR"), dejamos que funcione normal.
      if (isHtmlControl(e.target)) return;
      // En modo visor (Homido Grab), el toque del pad capacitivo dispara exclusivamente la retícula central
      e.stopPropagation();
      firePhysicalTrigger();
    };

    // Experiencia 2D "tipo juego": con el cursor capturado (Pointer Lock) el clic se dispara en el
    // punto central. Se detiene la propagación para que R3F no haga clic con la posición del
    // cursor oculto (que se queda congelada donde estaba al capturarlo).
    const isLocked = () => !vrMode && isPointerLockedTo(gl?.domElement);

    // Helper para bloquear eventos complementarios (`pointerup`, `dblclick`) mientras
    // el cursor esté capturado por Pointer Lock, evitando clics fantasma en R3F.
    const blockWhileLocked = (e) => {
      if (isLocked()) e.stopPropagation();
    };

    // Listener unificado de puntero (`pointerdown` abarca mouse, toque y lápiz).
    const onPointerDown = (e) => {
      if (!enabled) return;
      // Caso A: Experiencia 2D con mouse capturado (Pointer Lock).
      if (isLocked()) {
        // Frenamos el evento para que no dispare un clic en la posición congelada del cursor.
        e.stopPropagation();
        // Solo el botón izquierdo (`e.button === 0`) dispara la retícula central.
        if (e.button === 0) firePhysicalTrigger();
        return;
      }
      // Si el clic fue sobre un botón HTML, no interferimos.
      if (isHtmlControl(e.target)) return;

      // Fuera del modo visor (mouse o toque) la retícula no se dispara: se usa el onClick directo
      if (!vrMode) return;

      // Caso B: Modo visor VR — cualquier toque/clic en el canvas acciona el objetivo central.
      e.stopPropagation();
      firePhysicalTrigger();
    };

    // Listener de `click` en fase de captura: complementa a `touchstart`/`pointerdown`.
    const onClickCapture = (e) => {
      // En 2D con Pointer Lock bloqueamos el evento `click` para que R3F no lo procese dos veces.
      if (isLocked()) {
        e.stopPropagation();
        return;
      }
      if (!enabled || !vrMode) return;
      if (isHtmlControl(e.target)) return;
      // Evitar que el clic sintetizado del pad capacitivo en la esquina superior derecha
      // active por coordenadas 2D un botón 3D distinto al que apunta la retícula central
      e.stopPropagation();
      firePhysicalTrigger();
    };

    // Listener de teclado / controles remotos Bluetooth en modo VR.
    const onKeyDown = (e) => {
      if (!enabled || !vrMode) return;
      // Si el foco está en un botón o input HTML, no le robamos las teclas.
      if (isHtmlControl(e.target)) return;
      // Soportamos teclas estándar (Enter, Espacio) y botones típicos de mandos Bluetooth
      // baratos para celular (`AudioVolumeUp` y `MediaPlayPause`).
      if (
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.code === 'Space' ||
        e.key === 'AudioVolumeUp' ||
        e.key === 'MediaPlayPause'
      ) {
        // Evitamos acciones por defecto del navegador (ej. hacer scroll con la barra espaciadora).
        e.preventDefault();
        firePhysicalTrigger();
      }
    };

    // Registramos todos los listeners en `window`:
    // - `capture: true`: interceptamos el evento ANTES de que baje al `<canvas>` de R3F.
    // - `passive: true`: prometemos al navegador que no llamaremos `preventDefault()` en
    //   `touchstart`/`pointerdown`, lo que mejora la fluidez táctil en móviles.
    window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
    window.addEventListener('click', onClickCapture, { capture: true });
    window.addEventListener('pointerup', blockWhileLocked, { capture: true });
    window.addEventListener('dblclick', blockWhileLocked, { capture: true });
    window.addEventListener('keydown', onKeyDown);

    // Limpieza exacta de cada listener (respetando `{ capture: true }` donde fue registrado).
    return () => {
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
      window.removeEventListener('click', onClickCapture, { capture: true });
      window.removeEventListener('pointerup', blockWhileLocked, { capture: true });
      window.removeEventListener('dblclick', blockWhileLocked, { capture: true });
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled, vrMode, gl, firePhysicalTrigger]);

  // --------------------------------------------------------------------------
  // 4.7. BUCLE EN TIEMPO REAL (`useFrame`): RAYCAST + ANIMACIÓN DEL PUNTO
  // --------------------------------------------------------------------------

  // Bucle por cuadro: raycast central + actualización de tiempo de mirada (Gaze Fuse)
  // En la Experiencia 2D no hay selección por mirada (se usa el clic): el tiempo no avanza,
  // pero se sigue detectando qué hay bajo el punto central (para el contorno de resaltado).
  // El primer parámetro (`_`) es el estado de R3F (no lo usamos aquí); `delta` son los
  // segundos transcurridos desde el fotograma anterior (aprox. 0.016s a 60 FPS).
  useFrame((_, delta) => {
    if (!enabled || !camera) return;
    // 1. Comprobamos qué objeto 3D interactivo está justo en el centro de la mirada.
    const hitTarget = performCenterRaycast();
    // 2. Actualizamos la máquina de estados del Gaze Fuse: en VR pasamos `delta` para que
    //    el temporizador de 2.0s avance; en 2D pasamos `0` para que solo detecte hover.
    controller.update(hitTarget, vrMode ? delta : 0);

    // 3. Animación visual del punto central:
    // Punto central: crece y pasa de blanco a naranja conforme carga el Gaze Fuse (solo VR)
    const p = vrMode ? fuseRef.current : 0;
    // Interpolación lineal de escala entre 1.0 (reposo) y `DOT_MAX_SCALE` (2.2x al 100%),
    // multiplicada además por el pulso momentáneo (`pulseRef.current`) cuando se hace clic.
    const scale = (1 + (DOT_MAX_SCALE - 1) * p) * pulseRef.current;
    // Aplicamos escala en X e Y (Z queda en 1 porque son círculos planos 2D en el espacio 3D).
    dotGroupRef.current?.scale.set(scale, scale, 1);
    // Interpolación de color (`copy` + `lerp`): parte de blanco y mezcla hacia naranja dorado.
    // Multiplicamos `p * 2` (topado a 1 con `Math.min`) para que alcance naranja pleno al 50%:
    // El color llega a naranja pleno a media carga (luego solo sigue creciendo) para que se note claramente
    dotMaterialRef.current?.color.copy(DOT_IDLE_COLOR).lerp(DOT_FUSE_COLOR, Math.min(1, p * 2));
  });

  // --------------------------------------------------------------------------
  // 4.8. RENDERIZADO 3D VIA PORTAL DENTRO DE LA CÁMARA
  // --------------------------------------------------------------------------

  return (
    <>
      {/* Solo montamos la retícula cuando la cámara ya existe.
          `createPortal(jsx3D, camera)` inserta este `<group>` como HIJO directo de la
          cámara en el grafo de escena de Three.js. Gracias a eso, la posición `[0, 0, -distance]`
          siempre significa "exactamente 1.2 metros enfrente de tu nariz" (en Three.js, la cámara
          mira hacia el eje -Z local). */}
      {camera &&
        createPortal(
          <group position={[0, 0, -distance]} renderOrder={9999}>
            {/* renderOrder también aquí: three.js usa el del grupo más cercano a cada malla; con 0, los
                paneles (DrawOnTop, orden 1000) se dibujaban encima del punto y su parte semitransparente
                (fondos de botones, sombras, bisel) lo tapaba. */}
            <group ref={dotGroupRef} renderOrder={9999}>
              {/* CAPA 1 (TRASERA): Borde / halo de contraste.
                  En 2D es un halo oscuro muy fino; en el visor VR, azul ligero para que el punto resalte.
                  Se coloca 1 milímetro detrás (`z = -0.001`) y con `renderOrder={9998}` para dibujarse
                  justo antes que el punto blanco central. */}
              <mesh position={[0, 0, -0.001]} renderOrder={9998}>
                {/* `circleGeometry` recibe `args={[radio, segmentos]}`: 32 segmentos forman un círculo suave.
                    El radio es 1.4x (VR) o 1.55x (2D) el del punto interno para crear el aro exterior. */}
                <circleGeometry args={[(vrMode ? VR_DOT_RADIUS * 1.4 : DOT_RADIUS * 1.55), 32]} />
                {/* `meshBasicMaterial` NO depende de luces de la escena (siempre brilla igual).
                    - `transparent` + `opacity`: permite translucidez del halo.
                    - `depthTest={false}` y `depthWrite={false}`: ignora el búfer de profundidad
                      para que ninguna pared, obra ni panel 3D pueda tapar jamás la mira.
                    - `side={THREE.DoubleSide}`: visible por ambas caras del círculo.
                    - `toneMapped={false}`: conserva el color exacto sin alterarlo por exposición. */}
                <meshBasicMaterial
                  color={vrMode ? VR_DOT_BORDER : '#000000'}
                  transparent
                  opacity={vrMode ? 0.85 : 0.45}
                  depthTest={false}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
              {/* CAPA 2 (FRONTAL): Punto central (blanco → naranja con el Gaze Fuse).
                  Con `renderOrder={9999}` se dibuja AL FINAL DE TODO, encima del halo y de cualquier panel. */}
              <mesh renderOrder={9999}>
                {/* Círculo de 32 segmentos con radio mayor en VR para ser legible a través de lentes. */}
                <circleGeometry args={[vrMode ? VR_DOT_RADIUS : DOT_RADIUS, 32]} />
                {/* Guardamos su `ref={dotMaterialRef}` para animar el color en `useFrame` sin re-renderizar. */}
                <meshBasicMaterial
                  ref={dotMaterialRef}
                  color="#ffffff"
                  transparent
                  opacity={0.95}
                  depthTest={false}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
            </group>
          </group>,
          camera
        )}
    </>
  );
}

// Exportación por defecto además de la exportación nombrada `GazeReticle`.
export default GazeReticle;
