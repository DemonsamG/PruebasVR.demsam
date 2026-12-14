/* ============================================================================
 * 🎬 EPISODIO: Detectar capacidades VR en cualquier dispositivo (WebXR, Android, iOS)
 * Archivo: src/utils/vrSupport.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Bienvenidos! Uno de los mayores retos reales de publicar una app VR en la
 * web es que tus usuarios van a entrar desde TODO tipo de dispositivos:
 * computadoras de biblioteca sin visor, teléfonos Android con visor Cardboard
 * o Homido Grab, iPhones con Safari (que tiene reglas muy estrictas de permisos
 * y pantalla completa), y lentes dedicados con WebXR como Meta Quest.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Es el cerebro que inspecciona el navegador y clasifica el dispositivo en una
 * de estas categorías claras para adaptar la interfaz y el recorrido:
 * - `'checking'`: todavía estamos preguntando al navegador.
 * - `'webxr'`: hay soporte nativo WebXR inmersivo (lentes VR).
 * - `'mobile'`: es un celular/tablet con sensores de movimiento (giroscopio)
 *   apto para modo visor de teléfono (Cardboard / Homido Grab).
 * - `'unsupported'`: computadora de escritorio sin visor ni sensores VR.
 *
 * Además, incluye utilidades clave para el ecosistema Apple (iOS / iPadOS):
 * detectar iPhone/iPad (incluso iPadOS moderno que se disfraza de Mac), saber
 * si la app se abrió como PWA desde la pantalla de inicio, y pedir el permiso
 * obligatorio de sensores de orientación en iOS 13+.
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - Inyección de dependencias con parámetros por defecto (`win = globalThis.window`):
 *   un súper truco que hace que estas funciones sean 100% testeables en Vitest
 *   pasando un objeto `window` simulado sin depender del navegador real.
 * - `Promise.race([promesaReal, timeout])`: cómo poner un tiempo límite a una
 *   API del navegador que a veces se queda colgada para siempre.
 * - Media Queries desde JavaScript (`window.matchMedia('(pointer: coarse)')` y
 *   `'(display-mode: standalone)'`).
 * - Permisos de sensores en iOS (`DeviceOrientationEvent.requestPermission()`).
 * - Custom Hook `useVRSupport()` con patrón `alive` para limpieza segura.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - `useVRSupport`: usado en `src/components/ExperienceSelector.jsx` para
 *   habilitar o explicar la disponibilidad de la Experiencia VR.
 * - `isIOSDevice` e `isStandaloneDisplay`: usados en
 *   `src/views/ExperienceLandingView.jsx` y `src/components/MuseumScene.jsx`.
 * - `requestMotionPermission` y `MOTION_PERMISSION_DENIED_MESSAGE`: usados en
 *   `src/App.jsx` justo en el clic del usuario al elegir Experiencia VR.
 * - Probado exhaustivamente en `src/views/ExperienceLandingView.test.jsx`.
 * ============================================================================
 */

// Importamos `useEffect` y `useState` de React para construir el hook `useVRSupport`.
import { useEffect, useState } from 'react';

/**
 * Detección de compatibilidad con la Experiencia VR.
 *
 * El museo admite dos caminos de VR:
 *  - 'webxr':  lentes con WebXR inmersivo (Quest, Pico, Chrome con visor conectado).
 *  - 'mobile': celular con sensores de orientación dentro de un visor (Homido Grab / Cardboard).
 * Si no hay ninguno de los dos (p. ej. computadora de escritorio sin visor) => 'unsupported'.
 * Mientras se consulta navigator.xr el estado es 'checking'.
 */

// Detecta si estamos en un dispositivo móvil con sensores de orientación (giroscopio/acelerómetro).
// Recibe `win = globalThis.window` como parámetro por defecto para poder inyectar un
// `window` falso durante las pruebas unitarias.
export const isMobileWithMotionSensors = (win = globalThis.window) => {
  // Si no existe `window` (p. ej. entorno de servidor), devolvemos `false`.
  if (!win) return false;

  // Comprobación 1: ¿El navegador expone la API `DeviceOrientationEvent` para leer el giro?
  const hasOrientation = typeof win.DeviceOrientationEvent !== 'undefined';

  // Comprobación 2: ¿El puntero principal es "grueso" (`pointer: coarse`), es decir,
  // una pantalla táctil controlada con el dedo en lugar de un mouse de precisión?
  const coarsePointer = typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches;

  // Comprobación 3: ¿El User-Agent del navegador menciona un sistema operativo móvil?
  // (Respaldo útil en navegadores donde `matchMedia` no reporta `pointer: coarse`).
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(win.navigator?.userAgent || '');

  // Debe tener API de orientación Y además ser identificado como móvil/táctil
  // (porque algunas laptops con Chrome también definen `DeviceOrientationEvent`).
  return hasOrientation && (coarsePointer || mobileUA);
};

// Algunos navegadores (p. ej. Firefox sin runtime de VR) nunca resuelven isSessionSupported;
// pasado este tiempo (1.2 segundos) se asume que no hay WebXR inmersivo para no dejar
// al usuario atrapado viendo un mensaje eterno de "comprobando...".
export const XR_CHECK_TIMEOUT_MS = 1200;

/**
 * Función asíncrona principal que determina el nivel de soporte VR del dispositivo.
 * Devuelve una Promesa que resuelve a `'webxr'`, `'mobile'` o `'unsupported'`.
 */
export async function detectVRSupport(win = globalThis.window, timeoutMs = XR_CHECK_TIMEOUT_MS) {
  try {
    // Accedemos de forma segura a `navigator.xr` mediante encadenamiento opcional (`?.`).
    const xr = win?.navigator?.xr;

    // Verificamos que exista `xr` y que tenga el método estándar `isSessionSupported`.
    if (xr && typeof xr.isSessionSupported === 'function') {
      // Guardamos el ID del temporizador para cancelarlo después y no dejar timers colgados.
      let timer;

      // Creamos una Promesa "reloj de arena" que resuelve a `false` si se agota `timeoutMs`.
      const timeout = new Promise((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      });

      // Ponemos a competir (`Promise.race`) la consulta real al navegador contra nuestro timeout:
      // gana la que termine primero.
      const supported = await Promise.race([xr.isSessionSupported('immersive-vr'), timeout]);

      // Limpiamos el temporizador pase lo que pase para liberar recursos.
      clearTimeout(timer);

      // Si el navegador confirmó soporte de sesiones `'immersive-vr'`, este es el mejor modo posible.
      if (supported) return 'webxr';
    }
  } catch {
    // Algunos navegadores lanzan error si WebXR está bloqueado por políticas; se trata como no soportado
  }

  // Si no hubo WebXR nativo, comprobamos si es un celular con sensores de movimiento;
  // de lo contrario, el dispositivo no soporta Experiencia VR (`'unsupported'`).
  return isMobileWithMotionSensors(win) ? 'mobile' : 'unsupported';
}

/** Hook React: devuelve 'checking' | 'webxr' | 'mobile' | 'unsupported'. */
export function useVRSupport() {
  // Iniciamos en `'checking'` mientras se ejecuta la comprobación asíncrona.
  const [status, setStatus] = useState('checking');

  // Al montarse el componente (dependencias `[]`), lanzamos `detectVRSupport()` una sola vez.
  useEffect(() => {
    // Bandera de vida del componente para no actualizar estado si se desmonta antes de terminar.
    let alive = true;

    detectVRSupport().then((result) => {
      // Solo guardamos el resultado si el componente sigue montado en pantalla.
      if (alive) setStatus(result);
    });

    // Función de limpieza al desmontar el componente.
    return () => {
      alive = false;
    };
  }, []);

  // Devolvemos directamente el texto de estado actual (`'checking' | 'webxr' | 'mobile' | 'unsupported'`).
  return status;
}

/** iPhone / iPod / iPad (incluye iPadOS, que se anuncia como "Macintosh" con pantalla táctil). */
export const isIOSDevice = (win = globalThis.window) => {
  // Tomamos el objeto `navigator` del `window` recibido.
  const nav = win?.navigator;
  if (!nav) return false;

  // Leemos la cadena `userAgent` (o cadena vacía si no existiera).
  const ua = nav.userAgent || '';

  // Caso 1: User-Agent clásico de iPad, iPhone o iPod.
  // Caso 2: Desde iPadOS 13, Safari en iPad se identifica como computadora Mac (`MacIntel`)
  //         para recibir webs de escritorio, pero delata su naturaleza porque tiene
  //         más de 1 punto táctil simultáneo (`maxTouchPoints > 1`).
  return /iPad|iPhone|iPod/.test(ua) || (nav.platform === 'MacIntel' && (nav.maxTouchPoints || 0) > 1);
};

/** true si la app se abrió desde el ícono de la pantalla de inicio (sin barras de Safari). */
export const isStandaloneDisplay = (win = globalThis.window) =>
  Boolean(
    // Propiedad clásica propietaria de Safari en iOS cuando se instala en la pantalla de inicio.
    win?.navigator?.standalone ||
      // Estándar moderno de PWA (Progressive Web App) soportado por Android/Chrome y navegadores actuales.
      (typeof win?.matchMedia === 'function' && win.matchMedia('(display-mode: standalone)').matches)
  );

/**
 * iOS 13+ exige pedir el permiso de movimiento/orientación dentro de un gesto del usuario
 * (y antes de cualquier await). Devuelve 'granted' | 'denied' | 'not-required'.
 */
export async function requestMotionPermission(win = globalThis.window) {
  // Referencia al constructor global `DeviceOrientationEvent` del navegador.
  const DOE = win?.DeviceOrientationEvent;

  // En Android y en navegadores de escritorio no existe el método estático `requestPermission`:
  // eso significa que el sistema operativo NO requiere un diálogo de permiso explícito.
  if (!DOE || typeof DOE.requestPermission !== 'function') return 'not-required';

  try {
    // Disparamos el diálogo nativo de iOS ("¿Permitir acceso al movimiento y orientación?").
    // IMPORTANTE: esta llamada debe ocurrir directamente desde un clic/toque del usuario.
    const result = await DOE.requestPermission();
    // Si el usuario tocó "Permitir", iOS devuelve `'granted'`; en caso contrario, `'denied'`.
    return result === 'granted' ? 'granted' : 'denied';
  } catch {
    // Si la llamada se hizo fuera de un gesto de usuario o falló por seguridad, lo tratamos como denegado.
    return 'denied';
  }
}

// Mensaje amigable en español (pensado para visitantes de biblioteca) que se muestra
// cuando el usuario rechazó el permiso del giroscopio en iPhone/iPad y necesita saber
// cómo volver a activarlo en Safari.
export const MOTION_PERMISSION_DENIED_MESSAGE =
  'Para la Experiencia VR necesitamos acceso al movimiento del teléfono. ' +
  'Si tocaste «No permitir», cierra Safari por completo, vuelve a abrir la página y elige «Permitir».';
