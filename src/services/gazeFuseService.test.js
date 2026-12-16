/**
 * ============================================================================
 * EPISODIO: Pruebas del Controlador Gaze Fuse / Mirada VR (gazeFuseService.test.js)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vamos a probar paso a paso la máquina de estados que
 * permite a los visitantes hacer clic con los ojos (Gaze Fuse) o con el botón
 * físico de su visor (Homido Grab) dentro del Museo Virtual Wixárika.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * La interacción manos libres en Realidad Virtual es súper delicada:
 *   - Si el tiempo de espera fuera muy corto, el visitante activaría botones por
 *     accidente al girar la cabeza.
 *   - Si disparara en cada fotograma después de llegar a 2.0 segundos, abriría
 *     o cerraría menús 60 veces por segundo ("flooding").
 *   - Si el visitante presiona el botón físico del visor Homido Grab varias
 *     veces seguidas (por ejemplo, pasando páginas de libros), cada pulsación
 *     debe funcionar al instante sin que el temporizador pasivo interfiera.
 *
 * Este archivo simula fotograma por fotograma (`controller.update(target, delta)`)
 * y pulsaciones físicas (`controller.triggerImmediate()`) para certificar que la
 * experiencia cumple con los principios de usabilidad de la norma ISO 9241-210.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Aislamiento de pruebas con `beforeEach`: antes de CADA `it(...)` se crea un
 *   `GazeFuseController` nuevo y espías limpios para que una prueba nunca ensucie
 *   el resultado de la siguiente.
 * - Espías con `vi.fn()`: funciones "chismosas" que registran cuántas veces las
 *   llamaron (`toHaveBeenCalledTimes`), con qué argumentos (`toHaveBeenCalledWith`,
 *   `toHaveBeenLastCalledWith`) o si nunca se llamaron (`not.toHaveBeenCalled`).
 * - Comparación segura de números decimales con `.toBeCloseTo(valor, precision)`,
 *   indispensable cuando trabajamos con sumas de `delta` en punto flotante.
 * - Simulación de bucle 3D sin necesidad de abrir WebGL ni un visor VR real.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba la clase `GazeFuseController` y la constante `GAZE_FUSE_DEFAULT_DURATION`
 *   de `src/services/gazeFuseService.js`.
 * - En la aplicación real, `src/components/GazeReticle.jsx` alimenta esta clase
 *   en cada frame de `useFrame` y dibuja el anillo de progreso frente al usuario.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES DE VITEST Y DEL CONTROLADOR DE GAZE FUSE
// ----------------------------------------------------------------------------

// Importamos las primitivas de Vitest:
// - `describe` e `it`: organizan la suite y cada escenario de usabilidad.
// - `expect`: verifica que el progreso, estado y callbacks sean los correctos.
// - `vi`: crea funciones espía (`vi.fn()`) para rastrear los eventos emitidos.
// - `beforeEach`: gancho (hook) que corre automáticamente antes de cada prueba.
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Importamos la clase del temporizador de mirada y su duración ergonómica por defecto (2.0s).
import { GazeFuseController, GAZE_FUSE_DEFAULT_DURATION } from './gazeFuseService.js';

// ----------------------------------------------------------------------------
// 2. SUITE DE VERIFICACIÓN DE USABILIDAD E INTERACCIÓN (ISO 9241-210)
// ----------------------------------------------------------------------------

describe('GazeFuseController - ISO 9241-210 Usability & Interaction Verification', () => {
  // Declaramos las variables compartidas de la suite; se reinicializan en `beforeEach`.
  let onTrigger;
  let onHoverStart;
  let onHoverEnd;
  let onProgress;
  let controller;

  // Antes de CADA prueba (`it`), creamos espías desde cero y una instancia limpia del controlador.
  // Así garantizamos que ningún temporizador o conteo de llamadas se arrastre de un test a otro.
  beforeEach(() => {
    onTrigger = vi.fn();
    onHoverStart = vi.fn();
    onHoverEnd = vi.fn();
    onProgress = vi.fn();

    // Instanciamos el controlador inyectando la duración por defecto y nuestros 4 callbacks espía.
    controller = new GazeFuseController({
      fuseDuration: GAZE_FUSE_DEFAULT_DURATION,
      onTrigger,
      onHoverStart,
      onHoverEnd,
      onProgress
    });
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1: Calibración ergonómica de 2.0 segundos exactos
  // --------------------------------------------------------------------------
  it('should use exactly 2.0 seconds as default fuse duration', () => {
    // Verificamos que la constante exportada siga fijada en 2.0 segundos.
    expect(GAZE_FUSE_DEFAULT_DURATION).toBe(2.0);
    // Y que la instancia del controlador haya adoptado ese mismo valor.
    expect(controller.fuseDuration).toBe(2.0);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Estado en reposo cuando el usuario mira al vacío (`target = null`)
  // --------------------------------------------------------------------------
  it('should remain idle with 0 progress when no target is in gaze', () => {
    // Simulamos un fotograma típico a 60 FPS (`delta = 0.016s`) sin ningún objeto bajo la retícula.
    const result = controller.update(null, 0.016);
    // El progreso debe mantenerse en 0, sin hover activo y sin disparo.
    expect(result.progress).toBe(0);
    expect(result.isHovered).toBe(false);
    expect(result.triggered).toBe(false);
    // Tampoco debe haberse disparado ningún callback de entrada ni de clic.
    expect(onHoverStart).not.toHaveBeenCalled();
    expect(onTrigger).not.toHaveBeenCalled();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Inicio de enfoque (`onHoverStart`) al mirar un módulo interactivo
  // --------------------------------------------------------------------------
  it('should trigger onHoverStart when a target enters gaze', () => {
    // Simulamos un botón/módulo 3D cualquiera del museo (en JS basta un objeto dummy con `id`).
    const dummyTarget = { id: 'modulo-deidades' };
    // Avanzamos 0.1 segundos mirando el objetivo.
    const result = controller.update(dummyTarget, 0.1);

    // Debe notificar `onHoverStart` exactamente 1 vez pasando el objetivo enfocado.
    expect(onHoverStart).toHaveBeenCalledTimes(1);
    expect(onHoverStart).toHaveBeenCalledWith(dummyTarget);
    // El estado devuelto refleja que hay hover activo, aún no dispara y lleva 5% de carga (0.1 / 2.0).
    expect(result.isHovered).toBe(true);
    expect(result.triggered).toBe(false);
    // Usamos `toBeCloseTo(..., 4)` para comparar con 4 decimales de precisión y evitar ruido flotante.
    expect(result.progress).toBeCloseTo(0.1 / 2.0, 4);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 4: Acumulación progresiva fotograma a fotograma hasta disparar a los 2.0s
  // --------------------------------------------------------------------------
  it('should accumulate gaze time and trigger at exactly 2.0 seconds', () => {
    const dummyTarget = { id: 'modulo-gastronomia' };

    // Primer frame: 1.0s -> progreso 1.0/2.0 = 0.5 (50% del anillo lleno, todavía sin disparar)
    let res = controller.update(dummyTarget, 1.0);
    expect(res.triggered).toBe(false);
    expect(res.progress).toBeCloseTo(1.0 / 2.0, 3);
    expect(onTrigger).not.toHaveBeenCalled();

    // Segundo frame: +0.5s -> acumulado 1.5s / 2.0 = 0.75 (75% del anillo lleno, aún sin disparar)
    res = controller.update(dummyTarget, 0.5);
    expect(res.triggered).toBe(false);
    expect(res.progress).toBeCloseTo(1.5 / 2.0, 3);
    expect(onTrigger).not.toHaveBeenCalled();

    // Tercer frame: +0.5s -> 2.0s completados -> DISPARO exacto al 100% (progress = 1.0)
    res = controller.update(dummyTarget, 0.5);
    expect(res.triggered).toBe(true);
    expect(res.progress).toBe(1.0);
    expect(onTrigger).toHaveBeenCalledTimes(1);
    expect(onTrigger).toHaveBeenCalledWith(dummyTarget);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 5: Protección contra ráfagas (no repetir disparos mientras siga mirando)
  // --------------------------------------------------------------------------
  it('should not flood triggers on subsequent frames while continuing to gaze', () => {
    const dummyTarget = { id: 'modulo-fiestas' };

    // Completar los 2.0s de una sola vez -> dispara la acción 1 vez.
    controller.update(dummyTarget, 2.0);
    expect(onTrigger).toHaveBeenCalledTimes(1);

    // Siguientes frames continuando mirando el mismo objeto (el visitante aún no movió la cabeza):
    const resAfter = controller.update(dummyTarget, 0.016);
    // `triggered` vuelve a `false`, el anillo permanece lleno (1.0) y `onTrigger` sigue en 1 llamada.
    expect(resAfter.triggered).toBe(false);
    expect(resAfter.progress).toBe(1.0);
    expect(onTrigger).toHaveBeenCalledTimes(1); // No vuelve a disparar hasta reset o cambiar de objeto
  });

  // --------------------------------------------------------------------------
  // PRUEBA 6: Cancelación limpia si el usuario aparta la mirada antes de los 2.0s
  // --------------------------------------------------------------------------
  it('should reset timer and trigger onHoverEnd if gaze leaves target before 2.0s', () => {
    const dummyTarget = { id: 'modulo-biblioteca' };

    // Mirar durante 1.5s (75%, incompleto: el visitante se arrepiente y mira hacia otro lado)
    controller.update(dummyTarget, 1.5);
    expect(controller.getProgress()).toBeCloseTo(1.5 / 2.0, 4);

    // Salir del objeto (target = null) en el siguiente fotograma:
    const resExit = controller.update(null, 0.016);
    // El progreso vuelve a 0 y se desactiva el hover.
    expect(resExit.progress).toBe(0);
    expect(resExit.isHovered).toBe(false);
    // Debe avisar `onHoverEnd` pasando el objeto que acabamos de abandonar.
    expect(onHoverEnd).toHaveBeenCalledTimes(1);
    expect(onHoverEnd).toHaveBeenCalledWith(dummyTarget);
    // Como no llegó a 2.0s, jamás debió ejecutarse `onTrigger`.
    expect(onTrigger).not.toHaveBeenCalled();
    // Confirmamos también mediante `getProgress()` que el cronómetro interno quedó en 0.
    expect(controller.getProgress()).toBe(0);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 7: Cambio directo de un objetivo A a otro objetivo B sin pasar por null
  // --------------------------------------------------------------------------
  it('should switch targets cleanly and restart fuse timer when moving to a new object', () => {
    const targetA = { id: 'targetA' };
    const targetB = { id: 'targetB' };

    // Mirar targetA por 1.0s (50% acumulado sobre A)
    controller.update(targetA, 1.0);
    expect(onHoverStart).toHaveBeenCalledWith(targetA);

    // Mover la mirada directamente a targetB (dos botones pegados) por 0.5s:
    const resB = controller.update(targetB, 0.5);
    // Debe cerrar el hover de A, abrir el hover de B y empezar la cuenta de B desde cero (0.5 / 2.0 = 25%).
    expect(onHoverEnd).toHaveBeenCalledWith(targetA);
    expect(onHoverStart).toHaveBeenCalledWith(targetB);
    expect(resB.progress).toBeCloseTo(0.5 / 2.0, 4);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 8: Interacción dual inmediata (botón físico capacitivo Homido Grab)
  // --------------------------------------------------------------------------
  it('should support immediate triggering with dual interaction (Homido Grab button press)', () => {
    const dummyTarget = { id: 'boton-homido-capacitivo' };

    // Apuntar al target (frame inicial de apenas 0.1s: todavía lejos de los 2.0s)
    controller.update(dummyTarget, 0.1);
    expect(onTrigger).not.toHaveBeenCalled();

    // El usuario presiona el botón físico del visor inmediatamente (sin esperar 2 segundos):
    const triggered = controller.triggerImmediate();
    // Devuelve `true` confirmando el clic, dispara `onTrigger` al instante y llena el progreso a 1.0.
    expect(triggered).toBe(true);
    expect(onTrigger).toHaveBeenCalledTimes(1);
    expect(onTrigger).toHaveBeenCalledWith(dummyTarget);
    expect(controller.getProgress()).toBe(1.0);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 9: Pulsar el botón físico mirando al vacío no debe hacer nada
  // --------------------------------------------------------------------------
  it('should return false on triggerImmediate if no object is currently in gaze', () => {
    // Sin haber llamado a `update` con un target, `currentTarget` es `null`.
    const triggered = controller.triggerImmediate();
    // Debe devolver `false` y NO disparar `onTrigger`.
    expect(triggered).toBe(false);
    expect(onTrigger).not.toHaveBeenCalled();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 10: Pulsaciones físicas repetidas sobre el mismo botón (ej. "Libro Siguiente")
  // --------------------------------------------------------------------------
  it('should allow repeated Homido Grab physical presses on the same hovered target without passive gaze flooding', () => {
    const nextBookBtn = { id: 'btn-books-nav-next' };

    // El usuario apunta al botón "Siguiente libro" y pulsa el botón físico del visor -> 1er disparo.
    controller.update(nextBookBtn, 0.1);
    expect(controller.triggerImmediate()).toBe(true);
    expect(onTrigger).toHaveBeenCalledTimes(1);

    // Los fotogramas pasivos de mirada NO deben volver a disparar automáticamente aunque siga mirando:
    controller.update(nextBookBtn, 1.0);
    expect(onTrigger).toHaveBeenCalledTimes(1);

    // Pero una segunda pulsación explícita del botón Homido Grab sobre el MISMO botón SÍ debe funcionar:
    expect(controller.triggerImmediate()).toBe(true);
    expect(onTrigger).toHaveBeenCalledTimes(2);
    expect(onTrigger).toHaveBeenLastCalledWith(nextBookBtn);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 11: Disparo inmediato con raycast síncrono fresco al pulsar el botón físico
  // --------------------------------------------------------------------------
  it('should trigger immediately when given an explicit live raycast target on Homido Grab press', () => {
    // Escenario real en móvil: el usuario gira rápido y pulsa antes del siguiente `useFrame`.
    // `GazeReticle` hace un raycast síncrono y le pasa `freshTarget` directo a `triggerImmediate`.
    const freshTarget = { id: 'btn-dash-books' };
    const triggered = controller.triggerImmediate(freshTarget);

    // Debe registrar `onHoverStart` sobre el nuevo objetivo y disparar `onTrigger` en el acto.
    expect(triggered).toBe(true);
    expect(onHoverStart).toHaveBeenCalledWith(freshTarget);
    expect(onTrigger).toHaveBeenCalledTimes(1);
    expect(onTrigger).toHaveBeenCalledWith(freshTarget);
  });
});
