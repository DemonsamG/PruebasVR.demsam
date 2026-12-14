/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Pruebas de Audio 3D, Música Cultural y Desbloqueo iOS
 * Archivo: src/services/audioService.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vas a aprender cómo probar un sistema de audio web
 * completo —efectos sintetizados, música tradicional en bucle, coordinación
 * con videos y desbloqueo de iOS Safari— ¡sin necesitar bocinas ni archivos
 * MP3 reales durante la prueba!
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * El servicio `audioService.js` (`SoundFX`) controla dos capas sonoras en
 * BiblioVR / Museo Virtual Wixárika:
 *   1. Sonidos cortos de interfaz (`playClick`, `playHover`) hechos con Web Audio API.
 *   2. Música tradicional wixárika ("Audio Cultural") reproducida en bucle con
 *      `new Audio(url)` y coordinada con el reproductor de videos 3D para que
 *      nunca suenen encima uno del otro.
 * Este archivo se asegura de que:
 *   - Los efectos de sonido nunca hagan crashear la app si `AudioContext` no existe.
 *   - La música cultural reproduzca el MP3 oficial (`AMBIENT_TRACK_URL`) en bucle.
 *   - Al reproducir y luego pausar la música (ej. cuando inicia un video), el botón
 *     del menú reciba la secuencia exacta de estados `[false, true, false]`.
 *   - Al encender la música se dispare el evento global `'wixarika:ambient-start'`
 *     para que cualquier video reproduciéndose se pause solo.
 *   - El truco de desbloqueo de audio para iOS (`primeAmbientForIOS`) prepare el
 *     elemento `<audio>` en silencio sin dejar sonando la música ni mentir sobre
 *     el estado en la UI.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Clase doble de prueba (*Fake*): `class FakeAudio` reemplaza temporalmente a
 *   `globalThis.Audio` con una versión en memoria que simula `.play()`, `.pause()`
 *   y un sistema de eventos (`addEventListener` / `emit`).
 * - Operador de asignación lógica OR (`||=`): `(this.listeners[type] ||= []).push(fn)`
 *   crea el arreglo la primera vez que se registra un evento y luego añade el callback.
 * - Eventos personalizados del DOM (`window.addEventListener('wixarika:ambient-start', ...)`):
 *   cómo espiar con `vi.fn()` que un servicio dispare un `CustomEvent` en `window`.
 * - Sincronización con la cola de tareas (`await new Promise((r) => setTimeout(r, 0))`):
 *   esperar un "tick" del event loop para que terminen las promesas internas de iOS.
 * - `.toEqual(...)` vs `.toBe(...)`: `.toEqual` compara el contenido profundo de
 *   arreglos/objetos (como `[false, true, false]`), mientras `.toBe` compara igualdad estricta.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba directamente el singleton `SoundFX` y la constante `AMBIENT_TRACK_URL`
 *   de `src/services/audioService.js`.
 * - Respalda el botón de Audio Cultural de `WixarikaWelcomeDashboard.jsx`, la
 *   coordinación con `WixarikaVRVideoPlayer.jsx` y los clics/hovers de toda la escena 3D.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Vitest y el servicio de audio del museo
// ----------------------------------------------------------------------------

// Herramientas de Vitest para definir suites, pruebas, aserciones, mocks y
// hooks de ciclo de vida (`beforeEach` / `afterEach`).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Importamos `SoundFX` (instancia única compartida de AudioService) y
// `AMBIENT_TRACK_URL` (ruta del archivo MP3 de música tradicional wixárika).
import { SoundFX, AMBIENT_TRACK_URL } from './audioService.js';

// ----------------------------------------------------------------------------
// 2. SUITE 1: Resiliencia de los efectos de sonido sintetizados (Web Audio API)
// ----------------------------------------------------------------------------

describe('AudioService', () => {
  it('should initialize and play sounds gracefully without crashing', () => {
    // En entornos sin audio real (tests de Node/jsdom o navegadores restringidos),
    // los métodos de SoundFX deben atrapar cualquier ausencia de `AudioContext`
    // y jamás lanzar una excepción no controlada (`.not.toThrow()`).
    // SoundFX methods should safely handle environments where AudioContext is mocked or absent
    expect(() => SoundFX.init()).not.toThrow();
    expect(() => SoundFX.playClick()).not.toThrow();
    expect(() => SoundFX.playHover()).not.toThrow();
  });
});

// ----------------------------------------------------------------------------
// 3. SUITE 2: Audio Cultural (reproducción MP3, suscriptores, eventos e iOS)
// ----------------------------------------------------------------------------

describe('Audio Cultural (música tradicional wixárika)', () => {
  // Aquí guardaremos la clase real `globalThis.Audio` para restaurarla después.
  let OriginalAudio;
  // Arreglo donde iremos registrando cada instancia de `FakeAudio` creada por el servicio.
  let created;

  // Antes de cada prueba instalamos nuestro `FakeAudio` y reseteamos el singleton `SoundFX`.
  beforeEach(() => {
    // Guardamos el constructor original de `Audio`.
    OriginalAudio = globalThis.Audio;
    // Reiniciamos la lista de instancias creadas en esta prueba.
    created = [];

    // Sustituimos `globalThis.Audio` por una clase simulada (`FakeAudio`) que imita
    // el comportamiento mínimo de un `HTMLAudioElement` del navegador.
    globalThis.Audio = class FakeAudio {
      constructor(src) {
        // Guardamos la URL del MP3 que se le pasó al constructor `new Audio(src)`.
        this.src = src;
        // Todo elemento de audio empieza pausado y sin silenciar.
        this.paused = true;
        this.muted = false;
        // Diccionario de listeners por tipo de evento (ej. `{ play: [fn1], pause: [fn2] }`).
        this.listeners = {};
        // Registramos esta instancia en `created` para poder inspeccionarla en los `expect`.
        created.push(this);
      }
      // Método vacío para tolerar llamadas como `el.setAttribute('playsinline', '')`.
      setAttribute() {}
      // Registra un callback para un evento (`'play'`, `'pause'`, `'ended'`, etc.).
      addEventListener(type, fn) {
        // `||=` inicializa `this.listeners[type]` como `[]` solo si aún no existía.
        (this.listeners[type] ||= []).push(fn);
      }
      // Dispara manualmente todos los callbacks suscritos a un evento dado.
      emit(type) {
        (this.listeners[type] || []).forEach((fn) => fn());
      }
      // Simula reproducir el audio: cambia `paused` a `false`, emite `'play'` y devuelve Promesa resuelta.
      play() {
        this.paused = false;
        this.emit('play');
        return Promise.resolve();
      }
      // Simula pausar el audio: cambia `paused` a `true` y emite `'pause'`.
      pause() {
        this.paused = true;
        this.emit('pause');
      }
    };

    // Reiniciamos las propiedades internas del singleton `SoundFX` para que cada
    // prueba empiece como si la página acabara de cargar.
    SoundFX.ambientEl = null;
    SoundFX.ambientPlaying = false;
    SoundFX.ambientUnlocked = false;
    SoundFX.priming = false;
  });

  // Después de cada prueba detenemos la música y devolvemos `globalThis.Audio` a su valor real.
  afterEach(() => {
    SoundFX.pauseAmbient();
    globalThis.Audio = OriginalAudio;
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1: Reproducción del MP3 oficial en modo bucle (loop)
  // --------------------------------------------------------------------------
  it('reproduce la pista MP3 en bucle (no el tono sintetizado)', async () => {
    // Iniciamos la música ambiental y esperamos a que `play()` resuelva.
    await SoundFX.playAmbient();

    // Debe haberse creado exactamente 1 elemento de audio.
    expect(created).toHaveLength(1);
    // Su fuente (`src`) debe ser exactamente la ruta oficial `AMBIENT_TRACK_URL`.
    expect(created[0].src).toBe(AMBIENT_TRACK_URL);
    // Debe estar configurado para repetirse infinitamente (`loop === true`).
    expect(created[0].loop).toBe(true);
    // Y la bandera de estado interno debe reflejar que está sonando.
    expect(SoundFX.ambientPlaying).toBe(true);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Suscripción de la UI (botón del menú) al encender y pausar
  // --------------------------------------------------------------------------
  it('notifica a los suscriptores (botón del menú) cuando un video pausa la música', async () => {
    // Grabaremos en este arreglo cada valor booleano que el servicio emita al suscriptor.
    const states = [];

    // Al suscribirse, `subscribeAmbient` emite de inmediato el estado inicial (`false`).
    const unsubscribe = SoundFX.subscribeAmbient((playing) => states.push(playing));

    // Al iniciar la música, debe emitir `true`.
    await SoundFX.playAmbient();

    // Al pausar la música (lo mismo que hace `WixarikaVRVideoPlayer` al reproducir un video),
    // debe emitir `false` para que el botón del menú se actualice automáticamente.
    SoundFX.pauseAmbient(); // lo que hace el reproductor de video al empezar

    // Cancelamos la suscripción para dejar todo limpio.
    unsubscribe();

    // Verificamos toda la historia de transiciones: apagado -> sonando -> pausado.
    expect(states).toEqual([false, true, false]);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Evento global para pausar videos cuando se reactiva la música
  // --------------------------------------------------------------------------
  it('al activar la música avisa a los videos para que se pausen', async () => {
    // Creamos una función espía para verificar si el evento global se disparó.
    const onStart = vi.fn();

    // Escuchamos el evento personalizado `'wixarika:ambient-start'` en `window`,
    // tal como lo hace el reproductor de video 3D.
    window.addEventListener('wixarika:ambient-start', onStart);

    // Encendemos la música cultural.
    await SoundFX.playAmbient();

    // Quitamos el listener para no dejar efectos colaterales en `window`.
    window.removeEventListener('wixarika:ambient-start', onStart);

    // Confirmamos que el aviso se envió exactamente una vez.
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 4: Desbloqueo silencioso para iOS Safari sin activar la música real
  // --------------------------------------------------------------------------
  it('el desbloqueo para iOS no deja la música sonando ni cambia el estado', async () => {
    // Registramos todos los estados notificados a la interfaz.
    const states = [];
    const unsubscribe = SoundFX.subscribeAmbient((playing) => states.push(playing));

    // En iOS, durante el primer toque del usuario se hace un `play()` silenciado
    // e inmediatamente `pause()` para "desbloquear" el `<audio>` para uso futuro.
    SoundFX.primeAmbientForIOS();

    // Cedemos un turno al event loop (`setTimeout(..., 0)`) para que se resuelva
    // la promesa interna `.then(() => el.pause())` del priming.
    await new Promise((r) => setTimeout(r, 0));

    // Nos desuscribimos después de observar el resultado.
    unsubscribe();

    // El audio debe haber quedado pausado (`true`)...
    expect(created[0].paused).toBe(true);
    // ...con el silencio (`muted`) restaurado a `false` para cuando el usuario sí quiera oírlo...
    expect(created[0].muted).toBe(false);
    // ...y el botón de la interfaz jamás debe haber parpadeado a `true` (solo vio `[false]`).
    expect(states).toEqual([false]);
  });
});
