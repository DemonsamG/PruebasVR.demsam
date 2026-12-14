/**
 * ============================================================================
 * EPISODIO: Servicio de Audio 3D y Música Cultural (audioService.js)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vas a descubrir cómo hacemos que BiblioVR "suene"
 * sin depender de archivos MP3 pesados para cada botoncito, y al mismo tiempo
 * reproducimos música tradicional wixárika respetando las estrictas reglas de
 * iOS Safari y coordinándonos con los videos del museo.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En Realidad Virtual el sonido es media experiencia: cuando apuntas a un botón
 * o lo activas con la mirada, un pequeño sonido confirma inmediatamente que el
 * sistema te entendió (fundamental para visitantes y adultos mayores).
 *
 * Este archivo gestiona DOS sistemas de sonido distintos dentro de un mismo
 * servicio compartido (`SoundFX`):
 *   1. Efectos de interfaz sintetizados en tiempo real (Web Audio API):
 *      En lugar de descargar archivos `.wav` para "clic" y "hover", fabricamos
 *      las ondas de sonido matemáticamente en el navegador usando osciladores
 *      (`OscillatorNode`) y sobres de volumen (`GainNode`). ¡Cero latencia y
 *      cero peso en red!
 *   2. "Audio Cultural" (música tradicional wixárika en bucle):
 *      Reproduce el archivo `./audio/musica_tradicional_wixarika.mp3` usando un
 *      `HTMLAudioElement` compartido. Incluye un patrón observador (Pub/Sub)
 *      para que el botón del menú siempre muestre el estado real, y dispara un
 *      evento global (`wixarika:ambient-start`) para que nunca suenen la música
 *      de fondo y un video al mismo tiempo.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Web Audio API: `AudioContext`, `OscillatorNode`, `GainNode`, rampas
 *   exponenciales (`exponentialRampToValueAtTime`) para evitar chasquidos.
 * - Políticas de Autoplay de navegadores y el truco de desbloqueo en iOS Safari
 *   (`unlock()` con buffer silencioso y `primeAmbientForIOS()`).
 * - Patrón Singleton (`export const SoundFX = new AudioService()`): una única
 *   instancia compartida por toda la aplicación.
 * - Patrón Observador / Suscripción (`Set` de listeners + función de limpieza
 *   compatible directamente con `useEffect` de React).
 * - Eventos personalizados del navegador (`CustomEvent` + `window.dispatchEvent`)
 *   para desacoplar la música ambiental del reproductor de video.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - `src/App.jsx` llama a `SoundFX.unlock()` en el primer toque del usuario y
 *   a `SoundFX.pauseAmbient()` al salir o cambiar estados críticos.
 * - `src/components/wixarika/WixarikaWelcomeDashboard.jsx` se suscribe con
 *   `SoundFX.subscribeAmbient(...)` y usa `SoundFX.toggleAmbient()` para el botón
 *   de Audio Cultural.
 * - `src/components/wixarika/WixarikaVRVideoPlayer.jsx` pausa la música con
 *   `SoundFX.pauseAmbient()` al reproducir un video y escucha el evento
 *   `'wixarika:ambient-start'` para pausar el video si el usuario reactiva la música.
 * - Múltiples componentes (`GazeReticle.jsx`, `WixarikaVRButton.jsx`,
 *   `BadgeCloseButton.jsx`, `WixarikaVRBookPanel.jsx`, `WixarikaVRVideoPanel.jsx`,
 *   `WixarikaGastronomyExhibition.jsx`, `MuseumScene.jsx`, `MuseumModel.jsx`)
 *   llaman a `SoundFX.playClick()` y `SoundFX.playHover()`.
 * - Re-exportado en `src/services/index.js` y `src/utils/sound.js`; probado en
 *   `src/services/audioService.test.js`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. CONSTANTE DE LA PISTA MUSICAL CULTURAL
// ----------------------------------------------------------------------------

/** Ruta relativa de la pista de "Audio Cultural": música tradicional wixárika (Wirikuta). */
export const AMBIENT_TRACK_URL = './audio/musica_tradicional_wixarika.mp3';

// ----------------------------------------------------------------------------
// 2. CLASE AudioService (SINTETIZADOR UI + REPRODUCTOR AMBIENTAL)
// ----------------------------------------------------------------------------

class AudioService {
  /**
   * Constructor: prepara las propiedades iniciales en estado inactivo.
   * No creamos el `AudioContext` ni el `<audio>` todavía ("lazy initialization")
   * porque los navegadores bloquean el audio creado antes de un gesto del usuario.
   */
  constructor() {
    // Referencia al `AudioContext` de la Web Audio API (se crea la primera vez que hace falta).
    this.ctx = null;
    // Audio Cultural: pista de música tradicional wixárika en bucle (`HTMLAudioElement`).
    this.ambientEl = null;
    // Estado booleano que indica si el Audio Cultural está sonando actualmente.
    this.ambientPlaying = false;
    // Bandera para recordar si ya "cebamos" (desbloqueamos) el elemento `<audio>` en iOS.
    this.ambientUnlocked = false;
    // Conjunto (`Set`) de funciones suscritas que quieren enterarse cuando la música
    // empieza o se detiene (por ejemplo, el botón del menú para cambiar su ícono/etiqueta).
    this.ambientListeners = new Set();
  }

  // --------------------------------------------------------------------------
  // 3. INICIALIZACIÓN Y DESBLOQUEO DE WEB AUDIO API (ESPECIALMENTE PARA iOS)
  // --------------------------------------------------------------------------

  /**
   * Crea el `AudioContext` si aún no existe y lo reanuda si el navegador lo dejó en pausa (`suspended`).
   */
  init() {
    if (!this.ctx) {
      // `webkitAudioContext` da compatibilidad con versiones antiguas de Safari.
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      // Si el navegador soporta Web Audio API, instanciamos el motor de audio.
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    // Los navegadores modernos arrancan el contexto en estado `'suspended'` hasta que haya interacción.
    if (this.ctx && this.ctx.state === 'suspended') {
      // `resume()` devuelve una promesa; atrapamos errores silenciosamente con `.catch(() => {})`
      // para evitar avisos no controlados en consola si todavía no hubo gesto del usuario.
      this.ctx.resume().catch(() => {});
    }
  }

  /**
   * Desbloqueo de audio en móviles:
   * iOS Safari solo permite reproducir audio después de un toque real del usuario.
   * Se invoca en el primer `touchend`/`click`: ceba el audio cultural, reanuda el
   * contexto de Web Audio y reproduce un buffer completamente mudo de 1 muestra.
   *
   * @returns {boolean} `true` si el contexto ya quedó activo (`'running'`), `false` en caso contrario.
   */
  unlock() {
    // Primero aprovechamos este toque real del usuario para desbloquear también la música MP3 en iOS.
    this.primeAmbientForIOS();
    // Aseguramos que el `AudioContext` esté creado y reanudado.
    this.init();
    // Si el entorno no soporta Web Audio API (ej. algunos tests), devolvemos `false`.
    if (!this.ctx) return false;
    try {
      // Truco clásico de Web Audio en iOS: crear un buffer de 1 canal, 1 muestra (silencio puro) a 22050 Hz.
      const buffer = this.ctx.createBuffer(1, 1, 22050);
      // Creamos un nodo reproductor de buffer y le asignamos ese silencio.
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      // Lo conectamos a los altavoces (`destination`) y lo disparamos de inmediato (`0`).
      source.connect(this.ctx.destination);
      source.start(0);
    } catch {
      // Mejor esfuerzo ("best-effort"): si el navegador no necesita o rechaza el truco, seguimos sin romper nada.
    }
    // Informamos si el motor de audio ya está efectivamente en estado `'running'`.
    return this.ctx.state === 'running';
  }

  // --------------------------------------------------------------------------
  // 4. EFECTOS DE SONIDO SINTETIZADOS (CLIC Y HOVER)
  // --------------------------------------------------------------------------

  // Alias corto para `playClick()` (comodidad y compatibilidad con llamadas breves).
  click() {
    this.playClick();
  }

  // Alias corto para `playHover()`.
  hover() {
    this.playHover();
  }

  /**
   * Sintetiza un sonido de "clic" agradable y limpio (un pequeño tono ascendente de 80 ms).
   * Se usa cuando se activa cualquier botón, obra, libro o control en el museo VR.
   */
  playClick() {
    try {
      // Garantizamos que el contexto de audio esté inicializado y despierto.
      this.init();
      if (!this.ctx) return;
      // Creamos un oscilador (genera la onda sonora) y un nodo de ganancia (controla el volumen).
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      // Onda senoidal (`'sine'`): produce un timbre puro, suave y nada estridente.
      osc.type = 'sine';
      // Frecuencia inicial de 600 Hz en el instante actual del reloj de audio (`this.ctx.currentTime`).
      osc.frequency.setValueAtTime(600, this.ctx.currentTime);
      // Sube rápidamente hasta 1000 Hz en 0.08 segundos (80 ms), dando sensación positiva de "confirmación".
      osc.frequency.exponentialRampToValueAtTime(1000, this.ctx.currentTime + 0.08);
      // Volumen inicial moderado (0.2 = 20%) para no asustar al usuario con audífonos.
      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      // Desvanecemos el volumen casi a cero (0.001, porque las rampas exponenciales no aceptan 0 exacto)
      // en 80 ms para que el sonido termine suave sin un "pop" o chasquido digital.
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
      // Conectamos la cadena de audio: Oscilador -> Volumen (Gain) -> Altavoces (destination).
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      // Encendemos el oscilador ahora y programamos su apagado automático a los 80 ms.
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    } catch (err) {
      // Si el audio falla o está bloqueado, lo registramos solo en nivel debug sin interrumpir la UI.
      console.debug('Sound playClick bypassed:', err);
    }
  }

  /**
   * Sintetiza un sonido de "hover" muy sutil y corto (40 ms) cuando la mirada entra en un botón.
   */
  playHover() {
    try {
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      // Onda triangular (`'triangle'`): ligeramente más cálida/táctil que una senoidal pura.
      osc.type = 'triangle';
      // Tono fijo de 440 Hz (la nota musical La4, estándar de afinación).
      osc.frequency.setValueAtTime(440, this.ctx.currentTime);
      // Volumen muy bajito (0.04 = 4%) para acompañar sin distraer al recorrer botones con la mirada.
      gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
      // Se desvanece rapidísimo (40 ms) para sentirse como un "tick" delicado.
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);
      // Cableamos: Oscilador -> Gain -> Altavoces.
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      // Reproducimos durante 40 ms y detenemos.
      osc.start();
      osc.stop(this.ctx.currentTime + 0.04);
    } catch (err) {
      console.debug('Sound playHover bypassed:', err);
    }
  }

  // ---------------------------------------------------------------------------
  // 5. AUDIO CULTURAL (MÚSICA TRADICIONAL WIXÁRIKA)
  // Un solo estado compartido: el menú se suscribe y los videos lo pausan para
  // que nunca suenen la música y un video al mismo tiempo.
  // ---------------------------------------------------------------------------

  /**
   * Devuelve (creándolo la primera vez) el elemento `HTMLAudioElement` de la música ambiental.
   */
  getAmbientElement() {
    // Leemos `globalThis.Audio` en lugar de `window.Audio` para mayor portabilidad (también facilita mocks en Vitest).
    const AudioCtor = globalThis.Audio;
    // Si ya lo habíamos creado antes, o el entorno no tiene constructor `Audio`, devolvemos lo que haya.
    if (this.ambientEl || typeof AudioCtor !== 'function') return this.ambientEl;
    // Creamos el reproductor HTML5 apuntando al MP3 tradicional wixárika.
    const el = new AudioCtor(AMBIENT_TRACK_URL);
    // La música se repite indefinidamente en bucle mientras esté activa.
    el.loop = true;
    // Sugerimos al navegador precargar el audio para que arranque sin retraso.
    el.preload = 'auto';
    // Volumen al 55% para que sea envolvente pero deje oír los clics y la conversación en la biblioteca.
    el.volume = 0.55;
    // `playsinline` evita que navegadores móviles (iOS) intenten abrir controles a pantalla completa.
    el.setAttribute?.('playsinline', '');
    // Escuchamos los eventos nativos `pause` y `play` del navegador (por ejemplo, si el usuario pausa
    // desde los controles del celular o los audífonos) para mantener sincronizado el estado de la UI.
    // Ignoramos estos eventos mientras `this.priming` sea `true` (el cebado silencioso de iOS).
    el.addEventListener?.('pause', () => {
      if (!this.priming) this.setAmbientState(false);
    });
    el.addEventListener?.('play', () => {
      if (!this.priming) this.setAmbientState(true);
    });
    // Guardamos la instancia para reutilizarla siempre.
    this.ambientEl = el;
    return el;
  }

  /**
   * Actualiza la bandera `ambientPlaying` y avisa a todos los componentes suscritos
   * solo si el estado realmente cambió.
   */
  setAmbientState(playing) {
    // Evitamos notificaciones redundantes si ya estábamos en ese mismo estado.
    if (this.ambientPlaying === playing) return;
    // Actualizamos el estado interno.
    this.ambientPlaying = playing;
    // Recorremos cada función suscrita y le pasamos el nuevo booleano (`true` o `false`).
    this.ambientListeners.forEach((fn) => {
      try {
        fn(playing);
      } catch {
        // Si un listener externo falla, lo ignoramos para no impedir que el resto reciba la actualización.
        /* listener best-effort */
      }
    });
  }

  /**
   * Suscribe una función a los cambios de reproducción del Audio Cultural.
   * Llama inmediatamente al listener con el estado actual y devuelve una función
   * de desuscripción (ideal para retornarla directamente en `useEffect(() => SoundFX.subscribeAmbient(...), [])`).
   */
  subscribeAmbient(listener) {
    // Agregamos el callback al `Set` de oyentes.
    this.ambientListeners.add(listener);
    // Sincronización inicial: le avisamos enseguida si la música ya está sonando o no.
    listener(this.ambientPlaying);
    // Retornamos la función de limpieza que elimina este listener cuando el componente se desmonte.
    return () => this.ambientListeners.delete(listener);
  }

  /**
   * Inicia la música tradicional y emite el evento global `'wixarika:ambient-start'`
   * para que cualquier video en reproducción se pause automáticamente.
   *
   * @returns {Promise<boolean>} Resuelve a `true` si empezó a sonar, `false` si fue bloqueada.
   */
  playAmbient() {
    // Obtenemos (o creamos) el elemento `<audio>`.
    const el = this.getAmbientElement();
    // Si el entorno no soporta `<audio>`, devolvemos una promesa resuelta en `false`.
    if (!el) return Promise.resolve(false);
    // Si justo estaba ocurriendo el cebado silencioso de iOS, lo cancelamos porque ahora sí queremos oírla.
    this.priming = false;
    // Emitimos un `CustomEvent` en `window` para que el reproductor de video (`WixarikaVRVideoPlayer.jsx`)
    // escuche esta señal y se pause, evitando mezclar dos pistas de audio.
    const EventCtor = globalThis.CustomEvent;
    if (typeof window !== 'undefined' && typeof EventCtor === 'function') {
      window.dispatchEvent(new EventCtor('wixarika:ambient-start'));
    }
    // Actualizamos el estado optimista a "reproduciendo" para que la interfaz responda al instante.
    this.setAmbientState(true);
    // Envolvemos `el.play()` en `Promise.resolve(...)` porque en navegadores antiguos o mocks puede no devolver Promesa.
    return Promise.resolve(el.play())
      // Si el navegador aceptó reproducirla, devolvemos `true`.
      .then(() => true)
      // Si la política de autoplay bloqueó la reproducción, revertimos el estado a `false` limpiamente.
      .catch((err) => {
        console.debug('Audio cultural bloqueado por el navegador:', err?.message);
        this.setAmbientState(false);
        return false;
      });
  }

  /**
   * Detiene (pausa) la música tradicional wixárika si estaba sonando y notifica a la interfaz.
   */
  pauseAmbient() {
    // Solo llamamos a `.pause()` si el elemento existe y no estaba ya pausado.
    if (this.ambientEl && !this.ambientEl.paused) this.ambientEl.pause();
    // Sincronizamos el estado compartido y avisamos a todos los listeners.
    this.setAmbientState(false);
  }

  /**
   * Alterna entre reproducir y pausar el Audio Cultural (interruptor encendido/apagado).
   *
   * @returns {boolean} El nuevo estado deseado (`true` si se mandó reproducir, `false` si se pausó).
   */
  toggleAmbient() {
    if (this.ambientPlaying) {
      this.pauseAmbient();
      return false;
    }
    this.playAmbient();
    return true;
  }

  /**
   * Cebado especial para iOS Safari ("priming"):
   * En iOS, un elemento `<audio>` solo puede reproducirse después sin un toque directo
   * (por ejemplo, cuando en VR el usuario activa el botón mirando 2 segundos con Gaze Fuse)
   * si ANTES ese mismo `<audio>` fue reproducido dentro de un toque real en la pantalla.
   * Por eso, en el primer toque del usuario lo silenciamos, le damos `play()` y al instante lo pausamos.
   */
  primeAmbientForIOS() {
    // Si ya fue desbloqueado antes o la música ya está sonando de verdad, no hacemos nada.
    if (this.ambientUnlocked || this.ambientPlaying) return;
    const el = this.getAmbientElement();
    if (!el) return;
    // Marcamos que ya iniciamos el desbloqueo y activamos `priming` para que los eventos
    // `play`/`pause` de este truco no engañen a la interfaz ni cambien el botón del menú.
    this.ambientUnlocked = true;
    this.priming = true;
    // Guardamos si el audio estaba silenciado originalmente para restaurarlo al terminar.
    const wasMuted = el.muted;
    // Lo silenciamos para que el usuario no oiga ni un milisegundo de música al tocar la pantalla.
    el.muted = true;
    // Lanzamos la reproducción muda; en cuanto iOS la autoriza, lo pausamos y rebobinamos al segundo 0.
    Promise.resolve(el.play())
      .then(() => {
        // Comprobamos `this.priming` por si el usuario justo presionó "Reproducir música" a mitad del cebado.
        if (this.priming) {
          el.pause();
          el.currentTime = 0;
        }
      })
      .catch(() => {
        // Si falló (por ejemplo, aún no había gesto válido), permitimos reintentar en el próximo toque.
        this.ambientUnlocked = false;
      })
      .finally(() => {
        // Siempre restauramos el estado `muted` original y apagamos la bandera `priming`.
        el.muted = wasMuted;
        this.priming = false;
      });
  }
}

// ----------------------------------------------------------------------------
// 6. EXPORTACIÓN SINGLETON: UNA SOLA INSTANCIA PARA TODA LA APLICACIÓN
// ----------------------------------------------------------------------------

// Creamos y exportamos una única instancia global (`SoundFX`) para que toda la app
// comparta el mismo `AudioContext`, el mismo `<audio>` ambiental y la misma lista de suscriptores.
export const SoundFX = new AudioService();
// También la exportamos como `default` para soportar ambos estilos de importación.
export default SoundFX;
