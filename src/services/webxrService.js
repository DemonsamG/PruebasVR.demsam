/*
 * ============================================================================
 * 🎬 EPISODIO: WebXR, Giroscopio y Pantalla Completa — src/services/webxrService.js
 * ============================================================================
 *
 * ¡Hola! En este episodio vamos a descubrir cómo una página web normal se
 * comunica con el hardware del dispositivo del visitante dentro de BiblioVR /
 * Museo Virtual Wixárika.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Los visitantes del museo pueden entrar desde una computadora de la biblioteca,
 * un celular Android, un iPhone/iPad o un visor de Realidad Virtual (como Meta Quest).
 * Cada uno de esos dispositivos tiene reglas distintas del navegador para:
 *   1. Detectar si soporta Realidad Virtual inmersiva (WebXR).
 *   2. Pedir permiso al sensor de movimiento/giroscopio (obligatorio en iOS Safari).
 *   3. Activar el modo de pantalla completa y girar el celular en horizontal.
 * Este archivo encapsula esas tres tareas en un solo objeto llamado `WebXRService`,
 * evitando repetir comprobaciones de compatibilidad por toda la aplicación.
 *
 * 🧠 CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * - WebXR Device API (`navigator.xr`): estándar web para conectar visores VR/AR.
 * - `async` / `await` y `try` / `catch`: cómo esperar respuestas asíncronas del
 *   navegador sin congelar la interfaz y sin que un error rompa toda la app.
 * - Programación defensiva (`typeof ... !== 'undefined'`): comprobar que una API
 *   exista antes de llamarla (crucial para pruebas unitarias o navegadores antiguos).
 * - Prefijos de navegador (`webkit`, `moz`, `ms`): compatibilidad entre Chrome,
 *   Safari, Firefox y navegadores más viejos en la API de Fullscreen.
 * - Encadenamiento opcional (`?.`): leer propiedades profundas sin provocar errores
 *   cuando alguna parte intermedia es `null` o `undefined`.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DE BIBLIOVR?
 * - Se re-exporta desde `src/services/index.js`.
 * - Lo consumen los botones de entrada a modo VR, sensores móviles y controles
 *   de pantalla completa en la interfaz del museo.
 * ============================================================================
 */

/**
 * WebXR & Device Sensor Service
 * Objeto servicio que agrupa las utilidades de Realidad Virtual, sensores de
 * orientación y pantalla completa. Se exporta con nombre (`export const`) para
 * poder importarlo con llaves: `import { WebXRService } from './webxrService'`.
 */
export const WebXRService = {
  /**
   * Comprueba si el navegador y dispositivo actual soportan Realidad Virtual inmersiva.
   * Check if immersive VR is supported by the user agent.
   *
   * Nota didáctica: `async` indica que esta función SIEMPRE devuelve una Promesa
   * (en este caso, una promesa que se resuelve a `true` o `false`).
   */
  async checkVRSupport() {
    // Programación defensiva paso a paso:
    // 1. `typeof navigator !== 'undefined'`: asegura que estamos en un navegador
    //    (en algunos entornos de servidor o tests `navigator` podría no existir).
    // 2. `'xr' in navigator`: revisa que la propiedad `xr` exista en el objeto `navigator`.
    // 3. `navigator.xr`: confirma que no sea `null` ni `undefined`.
    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      // Usamos `try / catch` porque consultar el soporte XR puede fallar por
      // políticas de permisos (por ejemplo, si el sitio no corre bajo HTTPS o está en un iframe).
      try {
        // `await` pausa esta función hasta que el navegador responda si el modo
        // `'immersive-vr'` (visor de realidad virtual completo) está disponible.
        return await navigator.xr.isSessionSupported('immersive-vr');
      } catch (err) {
        // Si ocurrió un error inesperado, lo registramos como advertencia en consola
        // sin asustar al usuario ni detener la carga del museo.
        console.warn('WebXR support check failed:', err);
        // Ante la duda o fallo, asumimos que no hay soporte VR inmersivo.
        return false;
      }
    }
    // Si el navegador ni siquiera tiene `navigator.xr`, regresamos `false` directamente.
    return false;
  },

  /**
   * Solicita permiso para leer el sensor de orientación del dispositivo (giroscopio).
   * Request device orientation sensor permission (required on iOS Safari).
   *
   * Dato importante: Apple (iOS 13+ en Safari) bloquea el giroscopio por privacidad
   * hasta que el usuario toca un botón y acepta un cuadro de diálogo del sistema.
   */
  async requestOrientationPermission() {
    // Verificamos dos cosas:
    // 1. Que exista el constructor global `DeviceOrientationEvent`.
    // 2. Que tenga el método estático `requestPermission` (característico de iOS Safari).
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        // Llamamos a la solicitud oficial de permiso de iOS.
        // Esto suele mostrar un aviso nativo: "¿Permitir acceso a movimiento y orientación?"
        const response = await DeviceOrientationEvent.requestPermission();
        // Si el usuario aceptó, Safari devuelve la cadena exacta `'granted'`.
        // Comparamos estrictamente (`===`) para devolver un booleano limpio (`true` o `false`).
        return response === 'granted';
      } catch (err) {
        // Puede fallar si no se llamó desde un clic/toque directo del usuario o si hubo bloqueo.
        console.warn('DeviceOrientationEvent requestPermission failed:', err);
        // Devolvemos `false` para indicar que no se obtuvo permiso.
        return false;
      }
    }
    // En Android, escritorio o navegadores que no piden permiso explícito,
    // devolvemos `true` directamente porque el sensor ya está permitido por defecto.
    return true;
  },

  /**
   * Activa o desactiva el modo de pantalla completa (Fullscreen).
   * Toggle fullscreen mode.
   *
   * @param {boolean} enable - `true` para entrar en pantalla completa, `false` para salir.
   */
  async toggleFullscreen(enable) {
    // `document.documentElement` representa la etiqueta raíz `<html>` de toda la página.
    // Poner toda la raíz en pantalla completa asegura que tanto el canvas 3D como
    // los menús flotantes sigan siendo visibles.
    const el = document.documentElement;
    // Evaluamos si el usuario quiere ACTIVAR (`enable === true`) o DESACTIVAR pantalla completa.
    if (enable) {
      // Distintos navegadores (y versiones anteriores de Safari/Firefox/Edge) usaron nombres
      // diferentes con prefijos (`webkit`, `moz`, `ms`). El operador `||` elige el primero que exista.
      const rfs = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
      // Solo intentamos activar pantalla completa si el navegador soporta alguno de esos métodos.
      if (rfs) {
        // Detalle pro de JavaScript:
        // - `rfs.call(el)` ejecuta la función asegurándose de que `this` dentro de ella sea `el` (`<html>`).
        //   Si llamáramos `rfs()` suelto, el navegador lanzaría "Illegal invocation".
        // - `Promise.resolve(...)` envuelve el resultado en una promesa tanto si el método
        //   devuelve una promesa (navegadores modernos) como si devuelve `undefined` (antiguos).
        // - `.catch(() => {})` ignora silenciosamente rechazos (por ejemplo, si el usuario presionó ESC).
        await Promise.resolve(rfs.call(el)).catch(() => {});
        // En teléfonos/tablets, intentamos bloquear la pantalla en modo horizontal (`landscape`)
        // para que la experiencia del museo 3D y VR tipo Cardboard sea mucho más cómoda.
        // Usamos `?.` (optional chaining) porque no todos los navegadores tienen `screen.orientation.lock`.
        if (window.screen?.orientation?.lock) {
          // Bloqueamos a horizontal y silenciamos errores (en PC de escritorio este método suele rechazarse).
          await window.screen.orientation.lock('landscape').catch(() => {});
        }
      }
    } else {
      // Si `enable` es falso, buscamos el método equivalente para SALIR de pantalla completa.
      // Nota: para salir, el método vive en `document`, no en `document.documentElement`.
      const efs = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
      // Solo llamamos a salir si el método existe Y además realmente estamos en pantalla completa
      // (`document.fullscreenElement` o su equivalente `webkitFullscreenElement` no es nulo).
      if (efs && (document.fullscreenElement || document.webkitFullscreenElement)) {
        // Igual que antes: usamos `.call(document)` para mantener el contexto `this`,
        // normalizamos con `Promise.resolve` y evitamos errores no capturados con `.catch(() => {})`.
        await Promise.resolve(efs.call(document)).catch(() => {});
      }
    }
  }
};

// Exportación por defecto: permite importar el servicio también sin llaves
// (`import WebXRService from './webxrService'`) además de la exportación nombrada de arriba.
export default WebXRService;
