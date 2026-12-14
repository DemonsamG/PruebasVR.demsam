/**
 * ============================================================================
 * EPISODIO: Interacción por Mirada / Gaze Fuse (gazeFuseService.js)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vas a entender el "corazón" de la interacción manos
 * libres en Realidad Virtual dentro de BiblioVR.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Muchos visitantes de la biblioteca usan visores móviles tipo Cardboard o
 * Homido Grab que NO tienen controles complejos con joysticks. Entonces, ¿cómo
 * hacen "clic" en un botón, una obra o un libro dentro del mundo 3D?
 *
 * Existen dos formas, y esta clase soporta AMBAS de manera coordinada:
 *   1. "Gaze Fuse" (Fusión por Mirada / Dwell Click): El visitante apunta el
 *      puntito central de su vista (la retícula) hacia un botón y mantiene la
 *      mirada fija durante 2.0 segundos. Un anillo se va llenando poco a poco
 *      hasta llegar al 100%, momento en que se dispara el clic automáticamente.
 *      2.0 segundos (2000 ms) es una calibración ergonómica pensada para
 *      evitar clics accidentales al pasear la vista, pero lo bastante ágil para
 *      no cansar el cuello (principios de Ley de Fitts / Parkinson en VR).
 *   2. "Gatillo Dual Inmediato": Si el visor tiene botón físico capacitivo
 *      (como Homido Grab), gatillo WebXR o el usuario toca la pantalla, puede
 *      activar el botón AL INSTANTE sin esperar los 2.0 segundos.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Programación Orientada a Objetos en JavaScript (`class`, `constructor`, `this`).
 * - Desestructuración de objetos con valores por defecto en parámetros (`{ ... } = {}`).
 * - Máquina de estados controlada por `delta` (tiempo entre fotogramas en segundos),
 *   exactamente como funcionan los videojuegos y motores 3D como Three.js / R3F.
 * - Patrón de callbacks (`onHoverStart`, `onHoverEnd`, `onProgress`, `onTrigger`)
 *   con encadenamiento opcional de funciones (`fn?.()`).
 * - Por qué la lógica de negocio (esta clase pura en JS) se separa del componente
 *   visual React/3D (`GazeReticle.jsx`): ¡hace que sea facilísima de probar con Vitest!
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Es instanciado y actualizado en cada fotograma (`useFrame`) dentro de
 *   `src/components/GazeReticle.jsx`, que le pasa el objeto 3D detectado por el
 *   Raycaster y dibuja el anillo de progreso según el valor `progress` (0.0 a 1.0).
 * - Se re-exporta desde el barril `src/services/index.js`.
 * - Está cubierto por pruebas unitarias en `src/services/gazeFuseService.test.js`
 *   y `src/components/HoverOutline.test.js`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. CONSTANTE DE CALIBRACIÓN ERGONÓMICA
// ----------------------------------------------------------------------------

// Tiempo por defecto (en segundos) que el usuario debe mantener la mirada fija
// sobre un objeto interactivo antes de que se active automáticamente.
// Calibrado a 2.0 segundos (2000ms): suficientemente deliberado para evitar activaciones
// involuntarias y lo bastante corto para que cada misión se complete sin esperas
// (Ley de Parkinson / Fitts en VR), cuidando la interacción manos libres sin fatiga
// cervical y manteniendo soporte de gatillo dual (Homido Grab).
export const GAZE_FUSE_DEFAULT_DURATION = 2.0;

// ----------------------------------------------------------------------------
// 2. CLASE CONTROLADORA DEL GAZE FUSE (LÓGICA PURA SIN DEPENDENCIAS DE REACT)
// ----------------------------------------------------------------------------

// Exportamos la clase de forma nombrada (`export class`) y también como default al final
// para que pueda importarse de ambas maneras.
export class GazeFuseController {
  /**
   * Constructor: inicializa la configuración, los callbacks y el estado interno.
   *
   * Recibe un objeto de opciones desestructurado con `= {}` al final para que
   * `new GazeFuseController()` sin argumentos también funcione sin lanzar errores.
   */
  constructor({
    // Duración del "fusible" en segundos; si no se especifica, usa 2.0s.
    fuseDuration = GAZE_FUSE_DEFAULT_DURATION,
    // Callback que se ejecuta cuando se completa el tiempo (o se pulsa el gatillo): recibe `target`.
    onTrigger,
    // Callback que se ejecuta en el instante en que la mirada entra en un nuevo objeto: recibe `target`.
    onHoverStart,
    // Callback que se ejecuta cuando la mirada abandona el objeto anterior: recibe `prevTarget`.
    onHoverEnd,
    // Callback que se ejecuta al actualizar el progreso del anillo (de 0.0 a 1.0): recibe `(progress, target)`.
    onProgress
  } = {}) {
    // Guardamos la configuración y los callbacks en propiedades de la instancia (`this`).
    this.fuseDuration = fuseDuration;
    this.onTrigger = onTrigger;
    this.onHoverStart = onHoverStart;
    this.onHoverEnd = onHoverEnd;
    this.onProgress = onProgress;

    // Estado interno de la máquina de estados:
    // `timer`: segundos acumulados mirando fijamente al objetivo actual (arranca en 0).
    this.timer = 0;
    // `currentTarget`: referencia al objeto 3D / botón que está bajo la mirada ahora mismo (`null` si ninguno).
    this.currentTarget = null;
    // `isTriggered`: bandera que evita que el mismo botón se dispare una y otra vez cada frame
    // mientras el usuario sigue mirándolo después de haberlo activado.
    this.isTriggered = false;
  }

  // --------------------------------------------------------------------------
  // 3. BUCLE POR FOTOGRAMA: `update(target, delta)`
  // --------------------------------------------------------------------------

  /**
   * Actualiza el temporizador de fijación visual con el paso de tiempo (`delta` en segundos).
   * Este método está diseñado para llamarse 60-90 veces por segundo dentro de `useFrame` en R3F.
   *
   * @param {any} target - Objeto interactivo detectado bajo la retícula (o `null` si se mira al vacío)
   * @param {number} delta - Tiempo transcurrido en segundos desde el último cuadro (ej. ~0.016s a 60fps)
   * @returns {{ progress: number, isHovered: boolean, triggered: boolean, target: any }}
   */
  update(target, delta = 0) {
    // ------------------------------------------------------------------------
    // Caso 1: No hay objeto enfocado (`target` es null o falsy)
    // ------------------------------------------------------------------------
    if (!target) {
      // Si en el cuadro anterior SÍ estábamos mirando un objeto, debemos avisar que lo dejamos de mirar.
      if (this.currentTarget !== null) {
        // Guardamos el objetivo previo antes de limpiar `this.currentTarget` en `reset()`.
        const prevTarget = this.currentTarget;
        // Reseteamos temporizador, objetivo actual y bandera de disparo.
        this.reset();
        // Notificamos que terminó el hover sobre el objeto anterior (`?.()` evita error si no pasaron callback).
        this.onHoverEnd?.(prevTarget);
        // Devolvemos el progreso visual del anillo a 0 sin objetivo.
        this.onProgress?.(0, null);
      }
      // Devolvemos el estado en reposo para que la retícula se dibuje inactiva.
      return { progress: 0, isHovered: false, triggered: false, target: null };
    }

    // ------------------------------------------------------------------------
    // Caso 2: El objeto enfocado cambió (entramos a un botón nuevo o saltamos de A a B)
    // ------------------------------------------------------------------------
    if (this.currentTarget !== target) {
      // Si antes estábamos mirando otro objeto distinto (A), primero avisamos que salimos de A.
      if (this.currentTarget !== null) {
        this.onHoverEnd?.(this.currentTarget);
      }
      // Adoptamos el nuevo objeto (B) y reiniciamos la cuenta desde cero para él.
      this.currentTarget = target;
      this.timer = 0;
      this.isTriggered = false;
      // Notificamos el inicio de hover en B (útil para sonidos suaves y resaltado visual).
      this.onHoverStart?.(target);
      // Reiniciamos el anillo de carga visual a 0% sobre el nuevo objetivo.
      this.onProgress?.(0, target);
    }

    // ------------------------------------------------------------------------
    // Caso 3: Ya se disparó en esta fijación continua (evitar ráfagas repetidas)
    // ------------------------------------------------------------------------
    // Si el botón ya se activó y el visitante aún no ha movido la cabeza fuera de él,
    // mantenemos el anillo lleno (`progress: 1.0`) y `triggered: false` para no disparar
    // el clic 60 veces por segundo.
    if (this.isTriggered) {
      return { progress: 1.0, isHovered: true, triggered: false, target: this.currentTarget };
    }

    // ------------------------------------------------------------------------
    // Caso 4: Acumular tiempo de fijación visual
    // ------------------------------------------------------------------------
    // Sumamos los segundos transcurridos desde el fotograma anterior al cronómetro.
    this.timer += delta;
    // Normalizamos el progreso entre 0.0 y 1.0 usando `Math.min(1.0, ...)` para nunca pasarnos del 100%.
    const progress = Math.min(1.0, this.timer / this.fuseDuration);
    // Avisamos al componente visual cuánto llenar el anillo en este cuadro.
    this.onProgress?.(progress, this.currentTarget);

    // Verificación del umbral completo (`this.fuseDuration`, por defecto 2.0s):
    if (this.timer >= this.fuseDuration) {
      // Bloqueamos disparos repetidos mientras siga mirando este mismo botón.
      this.isTriggered = true;
      // ¡Disparamos la acción del botón! (clic virtual por mirada).
      this.onTrigger?.(this.currentTarget);
      // Devolvemos `triggered: true` SOLO en este fotograma exacto.
      return { progress: 1.0, isHovered: true, triggered: true, target: this.currentTarget };
    }

    // Si todavía no se cumple el tiempo, devolvemos el progreso parcial actual.
    return { progress, isHovered: true, triggered: false, target: this.currentTarget };
  }

  // --------------------------------------------------------------------------
  // 4. GATILLO DUAL INMEDIATO (BOTÓN FÍSICO / TOQUE / WEBXR)
  // --------------------------------------------------------------------------

  /**
   * Gatillo dual inmediato: permite activar la acción instantáneamente
   * si el usuario presiona el botón físico capacitivo del visor Homido Grab
   * (o gatillo WebXR / toque de pantalla) sin esperar a que transcurran los 2.0 segundos.
   *
   * Un detalle muy inteligente de UX: permite pulsaciones repetidas sobre el mismo
   * botón (ej. "Libro Siguiente", "Audio", "Ocultar/Mostrar") mientras mantiene
   * `this.isTriggered = true`, bloqueando así el auto-disparo continuo del Gaze Fuse pasivo.
   *
   * @param {any} [explicitTarget=null] - Objetivo opcional detectado por raycast síncrono al pulsar
   * @returns {boolean} `true` si había un objetivo y se disparó la acción, `false` si miraba al vacío
   */
  triggerImmediate(explicitTarget = null) {
    // Preferimos el objetivo recién detectado por raycast síncrono (`explicitTarget`);
    // si no se pasó ninguno, usamos el que ya estaba enfocado (`this.currentTarget`).
    const target = explicitTarget || this.currentTarget;
    // Solo podemos disparar si realmente hay un objetivo válido bajo la retícula.
    if (target !== null) {
      // Si el raycast síncrono encontró un botón distinto al del último frame, actualizamos
      // ordenadamente los eventos de salida (`onHoverEnd`) y entrada (`onHoverStart`).
      if (this.currentTarget !== target) {
        if (this.currentTarget !== null) {
          this.onHoverEnd?.(this.currentTarget);
        }
        this.currentTarget = target;
        this.onHoverStart?.(target);
      }
      // Marcamos como disparado y llenamos el timer al máximo para que el Gaze Fuse pasivo
      // no vuelva a disparar automáticamente 2 segundos después de que el usuario ya hizo clic.
      this.isTriggered = true;
      this.timer = this.fuseDuration;
      // Mostramos el anillo al 100% como confirmación visual inmediata.
      this.onProgress?.(1.0, this.currentTarget);
      // Ejecutamos la acción del botón.
      this.onTrigger?.(this.currentTarget);
      // Indicamos a quien llamó al gatillo que el disparo sí tuvo efecto.
      return true;
    }
    // Si no se estaba apuntando a nada interactivo, devolvemos `false`.
    return false;
  }

  // --------------------------------------------------------------------------
  // 5. UTILIDADES DE CONTROL Y CONSULTA
  // --------------------------------------------------------------------------

  /**
   * Reinicia por completo el temporizador y el estado interno del fuse.
   * Útil al cambiar de escena, cerrar un panel o perder el enfoque visual.
   */
  reset() {
    this.timer = 0;
    this.currentTarget = null;
    this.isTriggered = false;
  }

  /**
   * Obtiene el progreso normalizado actual en un rango de 0.0 (0%) a 1.0 (100%),
   * acotado con `Math.min` para que nunca supere 1.0.
   */
  getProgress() {
    return Math.min(1.0, this.timer / this.fuseDuration);
  }
}

// Exportación por defecto para mayor comodidad al importar la clase.
export default GazeFuseController;
