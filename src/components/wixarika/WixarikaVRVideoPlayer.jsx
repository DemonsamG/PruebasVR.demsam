/*
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Reproductor de Video 3D en Realidad Virtual (BiblioVR)
 * Archivo: src/components/wixarika/WixarikaVRVideoPlayer.jsx
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este archivo clave del Museo Virtual Wixárika (BiblioVR).
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Este componente construye un reproductor de documentales y videos culturales
 * completamente en 3D dentro de la sala audiovisual del museo. Permite que los
 * visitantes de una biblioteca (incluidos adultos mayores, tanto en visor VR
 * como en computadora 2D) puedan ver videos en una pantalla virtual 16:9,
 * pausar/reproducir, silenciar el audio, adelantar o retroceder tocando la
 * barra de progreso 3D y cambiar entre tres formatos de vista:
 *   1) Modo normal: pantalla a la izquierda + ficha cultural legible a la derecha.
 *   2) Modo cine (cinemaMode): pantalla ampliada centrada sin ficha lateral.
 *   3) Modo teatro (theater): pantalla gigante fija (5.20 x 2.925 m) con botones
 *      para pasar al video anterior y siguiente.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - React: Hooks fundamentales (`useState` para estado reactivo, `useRef` para
 *   referencias persistentes sin re-renderizar, `useEffect` para efectos
 *   secundarios y limpieza, `useMemo` para memorizar cálculos y `useCallback`
 *   para estabilizar funciones).
 * - Three.js: Cómo proyectar un `<video>` HTML5 real sobre un plano 3D usando
 *   `THREE.VideoTexture`, cómo cargar imágenes de portada con `TextureLoader`,
 *   manejo de espacio de color sRGB, filtros de textura, liberación de memoria
 *   GPU con `.dispose()` y conversión de coordenadas del mundo 3D a locales con
 *   `.worldToLocal()`.
 * - React Three Fiber (R3F): Declaración de escenas 3D con JSX (`<group>`,
 *   `<mesh>`, `<planeGeometry>`, `<meshBasicMaterial>`), coordenadas `[x, y, z]`
 *   en metros y el bucle de animación por cuadro `useFrame`.
 * - WebXR / Interacción VR: Registro de mallas 3D en el raycaster del visor
 *   para que la mirada fija (Gaze Fuse) y controles físicos (como Homido Grab)
 *   puedan activar botones y la pantalla directamente.
 * - Video HTML5 y políticas del navegador: Reproducción segura con respaldo
 *   automático en silencio si el navegador bloquea el autoplay con audio,
 *   recuperación ante pérdida de internet (`online` / `error`) y coordinación
 *   con el audio ambiental del museo mediante eventos personalizados en `window`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Usa `Text` de `./VRText.jsx` (texto 3D optimizado para legibilidad en VR).
 * - Usa `WixarikaVRButton` (`./WixarikaVRButton.jsx`) para los botones 3D con
 *   estética de cantera y soporte de Gaze Fuse.
 * - Usa `LucideVRIcon` (`./LucideVRIcon.jsx`) para mostrar íconos vectoriales 3D.
 * - Usa `SoundFX` (`../../services/audioService.js`) para sonidos de clic y para
 *   pausar la música ambiental cultural cuando empieza un video.
 * - Usa utilidades de `../../services/videoService.js` para resolver la URL
 *   según calidad, obtener el póster por defecto y formatear minutos/segundos.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// SECCIÓN 1: IMPORTACIONES (Dependencias de React, 3D, UI VR y Servicios)
// ----------------------------------------------------------------------------

// Importamos React y cinco hooks esenciales:
// - useEffect: ejecuta código al montar, actualizar o desmontar el componente.
// - useRef: guarda valores u objetos DOM/3D que persisten entre renders sin disparar redibujados.
// - useState: guarda el estado visual del reproductor (play, tiempo, error, etc.).
// - useCallback: memoriza funciones para evitar recrearlas innecesariamente.
// - useMemo: memoriza resultados calculados (como URLs) mientras sus dependencias no cambien.
import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';

// `useFrame` es un hook de React Three Fiber que ejecuta una función en CADA cuadro
// de renderizado (60 a 90 veces por segundo). Lo usaremos para refrescar la textura del video.
import { useFrame } from '@react-three/fiber';

// Importamos nuestro componente `Text` adaptado para VR (envuelve troika-three-text).
// En BiblioVR siempre usamos este en vez del de drei para garantizar legibilidad en visor.
import { Text } from './VRText.jsx';

// Importamos la biblioteca completa de Three.js bajo el alias `THREE`
// para crear texturas de video (`VideoTexture`), cargadores de imágenes (`TextureLoader`)
// y constantes gráficas (`SRGBColorSpace`, `LinearFilter`).
import * as THREE from 'three';

// Botón interactivo 3D con estilo artesanal Wixárika / cantera y barra de carga por mirada (Gaze Fuse).
import { WixarikaVRButton } from './WixarikaVRButton.jsx';

// Componente que dibuja íconos 3D (play, pause, volumen, flechas) estilo Lucide dentro de la escena.
import { LucideVRIcon } from './LucideVRIcon.jsx';

// Servicio global de efectos de sonido (clics de interfaz) y control de música ambiental del museo.
import { SoundFX } from '../../services/audioService.js';

// Utilidades del servicio de video del proyecto:
// - DEFAULT_VIDEO_POSTER: imagen de portada de respaldo si el video no trae póster propio.
// - formatVideoTime: convierte segundos (ej. 125) a texto legible tipo "02:05".
// - resolveVideoSource: elige la URL correcta del video según la calidad solicitada (ej. 720p).
import {
  DEFAULT_VIDEO_POSTER,
  formatVideoTime,
  resolveVideoSource
} from '../../services/videoService.js';

// ----------------------------------------------------------------------------
// SECCIÓN 2: CONSTANTES EXPORTADAS
// ----------------------------------------------------------------------------

// Aviso neutro (sin rojo ni mensaje técnico) cuando el video no se puede cargar, p. ej. sin internet.
// Se exporta para que otros módulos o pruebas unitarias puedan validar exactamente este mismo mensaje.
export const VIDEO_UNAVAILABLE_MSG = 'Video no disponible por ahora';

// ----------------------------------------------------------------------------
// SECCIÓN 3: DEFINICIÓN DEL COMPONENTE PRINCIPAL Y SUS PROPS
// ----------------------------------------------------------------------------

/**
 * WixarikaVRVideoPlayer - Reproductor audiovisual 3D en sala cultural.
 */
export function WixarikaVRVideoPlayer({
  // Objeto con los datos del documental actual: id, title, synopsis, poster, duration, badge, sources, etc.
  video,
  // Calidad deseada del video; por defecto '720p' para equilibrar nitidez y fluidez en visores VR.
  quality = '720p',
  // Callback opcional de cambio de calidad (prefijo `_` indica que actualmente se recibe pero no se usa aquí).
  onQualityChange: _onQualityChange,
  // Bandera booleana: si es true, agranda la pantalla y oculta la ficha cultural lateral.
  cinemaMode = false,
  // Función que se ejecuta al pulsar "Ampliar Pantalla" o "Ver Ficha" para alternar `cinemaMode`.
  onToggleCinemaMode,
  // theater: pantalla grande fija (5.20 × 2.925 m) sin ficha ni botón Ampliar/Ver Ficha
  theater = false,
  // Video anterior / siguiente (botones solo con ícono junto a reproducir y audio)
  onPrev,
  onNext,
  // Callback para avisar al componente padre si el video empezó a reproducirse (`true`) o se detuvo (`false`).
  onPlaybackChange,
  // Funciones heredadas/alternativas para registrar y desregistrar elementos interactivos por ID en VR.
  onRegister,
  onUnregister,
  // Funciones modernas para registrar/desregistrar la malla 3D (`THREE.Mesh`) directamente en el raycaster VR.
  registerMesh,
  unregisterMesh,
  // ID del botón o elemento 3D que el usuario está mirando o señalando actualmente.
  hoveredId,
  // Progreso de 0 a 1 del temporizador Gaze Fuse (cuánto lleva el usuario mirando un botón para activarlo).
  fuseProgress = 0
}) {
  // --------------------------------------------------------------------------
  // SECCIÓN 4: REFERENCIAS MUTABLES (`useRef`) - Memoria sin re-render
  // --------------------------------------------------------------------------
  // A diferencia de `useState`, cambiar `.current` en un `useRef` NO vuelve a
  // ejecutar el componente. Es ideal para objetos HTML/Three.js y valores de control.

  // Referencia al elemento `<video>` de HTML5 que creamos en memoria (fuera del DOM visible).
  const videoElRef = useRef(null);
  // Referencia a la textura `THREE.VideoTexture` que convierte los cuadros del `<video>` en material 3D.
  const videoTextureRef = useRef(null);
  // Guarda el `id` del último video cargado para saber si cambió de video o solo de calidad.
  const lastTrackIdRef = useRef(null);
  // Guarda la última calidad activa ('720p', '1080p', etc.) para detectar cambios de calidad en el mismo video.
  const lastQualityRef = useRef(quality);
  // Guarda una función de limpieza temporal si quedó pendiente un listener `loadedmetadata` al cambiar calidad.
  const pendingMetaCleanupRef = useRef(null);
  // Referencia al `<group>` 3D de la barra de progreso (la necesitamos para calcular en qué punto exacto se hizo clic).
  const seekBarGroupRef = useRef(null);
  // Referencia a la malla `<mesh>` de la pantalla principal del video (para registrarla en el raycaster VR).
  const videoScreenMeshRef = useRef(null);
  // Referencia a la malla `<mesh>` del botón central flotante "Iniciar documental" (también registrable en VR).
  const overlayPlayMeshRef = useRef(null);

  // --------------------------------------------------------------------------
  // SECCIÓN 5: ESTADOS REACTIVOS (`useState`) - Lo que actualiza la interfaz 3D
  // --------------------------------------------------------------------------
  // Cada vez que llamamos a una función `set...`, React vuelve a renderizar la UI 3D
  // para reflejar el nuevo estado en pantalla.

  // Textura 3D en vivo del video (`THREE.VideoTexture`), inicialmente nula hasta crear el `<video>`.
  const [videoTexture, setVideoTexture] = useState(null);
  // Textura 3D estática de la imagen de portada (póster) que se muestra antes de tener cuadros del video.
  const [posterTexture, setPosterTexture] = useState(null);
  // Indica si el `<video>` ya decodificó al menos un cuadro real (`readyState >= 2`) para mostrar video en vez del póster.
  const [hasFrame, setHasFrame] = useState(false);
  // True cuando el video está reproduciéndose activamente; false cuando está en pausa o detenido.
  const [isPlaying, setIsPlaying] = useState(false);
  // True si el audio del video está silenciado (muteado).
  const [isMuted, setIsMuted] = useState(false);
  // True cuando el video está esperando datos de la red (buffering / "Cargando video...").
  const [isBuffering, setIsBuffering] = useState(false);
  // Segundo actual de reproducción (ej. 42.5). Se actualiza con el evento `timeupdate`.
  const [currentTime, setCurrentTime] = useState(0);
  // Duración total del video en segundos (ej. 202). Se conoce al cargarse los metadatos.
  const [duration, setDuration] = useState(0);
  // Fracción entre 0 y 1 que indica cuánto porcentaje del video ya está descargado en caché (buffer).
  const [bufferedRatio, setBufferedRatio] = useState(0);
  // Nota informativa temporal sobre la pantalla (por ejemplo, si el navegador forzó reproducir en silencio).
  const [statusNote, setStatusNote] = useState('');
  // Mensaje de error amigable si el video no carga o requiere un toque explícito; null si no hay error.
  const [errorMsg, setErrorMsg] = useState(null);

  // --------------------------------------------------------------------------
  // SECCIÓN 6: CÁLCULO MEMORIZADO DE URLs (`useMemo`)
  // --------------------------------------------------------------------------

  // Calculamos la URL final del archivo de video a reproducir.
  // `useMemo` evita recalcularla en cada render; solo corre si cambia `video` o `quality`.
  const sourceUrl = useMemo(() => {
    // Pedimos al servicio la ruta correspondiente al objeto `video` y la `quality` elegida.
    const raw = resolveVideoSource(video, quality);
    // Si es una ruta relativa que empieza con "./" (ej. "./videos/demo.mp4"),
    // la normalizamos a ruta absoluta desde la raíz "/" para que funcione bien desde cualquier ruta SPA.
    if (typeof raw === 'string' && raw.startsWith('./')) {
      return raw.replace(/^\.\//, '/');
    }
    // De lo contrario, devolvemos la URL tal cual (por ejemplo, una URL https:// o /videos/...).
    return raw;
  }, [video, quality]);

  // Calculamos la URL final de la imagen de portada (póster) del video.
  // Solo se recalcula cuando cambia `video?.poster`.
  const posterUrl = useMemo(() => {
    // Usamos el póster propio del video, o si no existe (`?.` evita error si `video` es null), el póster por defecto.
    const raw = video?.poster || DEFAULT_VIDEO_POSTER;
    // Igual que arriba, normalizamos "./" inicial a "/" para evitar rutas rotas.
    if (typeof raw === 'string' && raw.startsWith('./')) {
      return raw.replace(/^\.\//, '/');
    }
    return raw;
  }, [video?.poster]);

  // --------------------------------------------------------------------------
  // SECCIÓN 7: CARGA DE LA TEXTURA DE PORTADA (PÓSTER) CON THREE.TextureLoader
  // --------------------------------------------------------------------------

  // Este `useEffect` se ejecuta cada vez que cambia `posterUrl`.
  // Descarga la imagen y la convierte en una textura 3D que Three.js puede pintar sobre la pantalla.
  useEffect(() => {
    // Si no hay URL o estamos en un entorno sin DOM (como renderizado en servidor/tests sin document),
    // limpiamos la textura y salimos de inmediato.
    if (!posterUrl || typeof document === 'undefined') {
      setPosterTexture(null);
      return;
    }

    // Bandera de seguridad: nos indica si el componente sigue montado cuando termine la descarga asíncrona.
    let isMounted = true;
    // Guardamos aquí la textura cargada para poder liberar su memoria GPU cuando se desmonte o cambie de póster.
    let loadedRef = null;
    // Instanciamos el cargador oficial de texturas de Three.js.
    const loader = new THREE.TextureLoader();
    // Si la imagen viene de otro servidor web (http/https), habilitamos CORS anónimo
    // para que WebGL nos permita usarla como textura sin errores de seguridad ("tainted canvas").
    if (posterUrl.startsWith('http://') || posterUrl.startsWith('https://')) {
      loader.setCrossOrigin('anonymous');
    }
    // Iniciamos la carga asíncrona: recibe (url, callbackExito, callbackProgreso, callbackError).
    loader.load(
      posterUrl,
      (tex) => {
        // Si el usuario ya cambió de video o cerró el componente antes de que llegara la imagen,
        // liberamos la textura de inmediato para no fugar memoria en la tarjeta gráfica (GPU).
        if (!isMounted) {
          tex.dispose();
          return;
        }
        // Indicamos que los colores de la imagen están en espacio sRGB (evita que se vea lavada u oscura).
        tex.colorSpace = THREE.SRGBColorSpace;
        // Usamos filtrado lineal al achicar o agrandar la textura para que se vea suave y nítida.
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        // Desactivamos mipmaps porque los videos/pósters rectangulares no siempre tienen dimensiones potencia de 2
        // y así ahorramos memoria VRAM en dispositivos móviles/VR.
        tex.generateMipmaps = false;
        // Guardamos la referencia para el cleanup y la colocamos en el estado para renderizarla.
        loadedRef = tex;
        setPosterTexture(tex);
      },
      // No necesitamos callback de progreso intermedio, por eso pasamos `undefined`.
      undefined,
      () => {
        // Si la imagen falla al cargar (404 o sin red), limpiamos el estado si el componente sigue vivo.
        if (isMounted) setPosterTexture(null);
      }
    );

    // Función de limpieza (cleanup) de React: se ejecuta antes de volver a correr el efecto o al desmontar.
    return () => {
      // Marcamos como desmontado para ignorar cargas que lleguen tarde.
      isMounted = false;
      // Liberamos la textura anterior de la memoria de la GPU.
      if (loadedRef) loadedRef.dispose();
    };
  }, [posterUrl]);

  // --------------------------------------------------------------------------
  // SECCIÓN 8: REPRODUCCIÓN SEGURA CON RESPALDO ANTE POLÍTICAS DEL NAVEGADOR
  // --------------------------------------------------------------------------

  // `useCallback` memoriza esta función asíncrona (`async`) para que siempre tenga
  // la misma referencia en memoria y no dispare efectos innecesarios donde se pasa como dependencia.
  // ¿Por qué `async/await`? Porque `el.play()` devuelve una Promesa que puede rechazarse
  // si el navegador bloquea la reproducción automática con sonido.
  const startSafePlayback = useCallback(async () => {
    // Obtenemos el elemento `<video>` guardado en nuestro ref.
    const el = videoElRef.current;
    // Si todavía no existe (ej. componente desmontado), salimos sin hacer nada.
    if (!el) return;

    try {
      // Limpiamos cualquier mensaje de error o nota previa antes de intentar reproducir.
      setErrorMsg(null);
      setStatusNote('');
      // Si el video ya llegó al final (`el.ended`) o está a menos de 0.1 segundos de terminar,
      // rebobinamos el cabezal al segundo 0 para que vuelva a empezar desde el inicio.
      if (
        el.ended ||
        (Number.isFinite(el.duration) && el.duration > 0 && el.currentTime >= el.duration - 0.1)
      ) {
        el.currentTime = 0;
      }
      // Nunca suenan la música del Audio Cultural y un video al mismo tiempo:
      // pausamos la música ambiental del museo justo antes de darle play al documental.
      SoundFX.pauseAmbient();
      // Intento 1: reproducir normalmente (con audio habilitado si no estaba silenciado).
      await el.play();
    } catch (err) {
      // Si el navegador rechazó `el.play()` (muy común en móviles y visores VR por políticas de autoplay),
      // registramos una advertencia en consola e intentamos el plan B.
      console.warn('Playback attempt 1 (normal) failed:', err);
      // Fallback 1: Políticas de reproducción automática con audio -> reproducir en silencio
      try {
        // Silenciamos el video en el elemento HTML y actualizamos el estado visual de mute.
        el.muted = true;
        setIsMuted(true);
        // Avisamos al visitante de forma amigable cómo activar el sonido.
        setStatusNote('Audio en silencio · Pulsa Audio para activar sonido');
        // Intento 2: los navegadores casi siempre permiten reproducir video si está silenciado.
        await el.play();
      } catch (retryErr) {
        // Si incluso en silencio falló (por ejemplo, faltó un gesto directo del usuario),
        // lo registramos y mostramos un aviso claro invitando a pulsar "Iniciar".
        console.warn('Playback attempt 2 (muted) failed:', retryErr);
        // Fallback 3: Si aún no se reproduce, solicitar interacción explícita
        setErrorMsg('Pulsa Iniciar para reproducir');
      }
    }
  }, []);

  // --------------------------------------------------------------------------
  // SECCIÓN 9: CREACIÓN DEL `<video>` HTML5, `THREE.VideoTexture` Y EVENTOS
  // --------------------------------------------------------------------------

  // Este `useEffect` se ejecuta al montar el componente (y si cambiara `onPlaybackChange`).
  // Crea el reproductor HTML5 invisible, lo envuelve en una textura WebGL de Three.js
  // y conecta todos los eventos del ciclo de vida del video y de la ventana.
  useEffect(() => {
    // Protección SSR / entorno sin navegador: si no existe `document`, no podemos crear `<video>`.
    if (typeof document === 'undefined') return;

    // Creamos un elemento `<video>` de HTML5 en memoria (no hace falta insertarlo en el HTML visible;
    // Three.js leerá sus cuadros directamente y los pintará sobre la pantalla 3D).
    const el = document.createElement('video');
    // Si la fuente es externa (http/https), activamos CORS anónimo para que WebGL pueda leer sus píxeles.
    if (sourceUrl && (sourceUrl.startsWith('http://') || sourceUrl.startsWith('https://'))) {
      el.crossOrigin = 'anonymous';
    }
    // `playsInline` evita que celulares (especialmente iOS/Safari) saquen el video a pantalla completa nativa,
    // obligándolo a reproducirse dentro de nuestra textura 3D.
    el.playsInline = true;
    // `preload = 'auto'` sugiere al navegador empezar a descargar metadatos y primeros cuadros cuanto antes.
    el.preload = 'auto';
    // Además de la propiedad JS, añadimos los atributos HTML estándar y de WebKit para máxima compatibilidad móvil.
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');

    // Variable local para guardar la textura y poder liberarla limpiamente en el return (cleanup).
    let vTex = null;
    try {
      // ¡Aquí ocurre la magia 3D! `THREE.VideoTexture(el)` toma el `<video>` HTML5 y lo convierte
      // en una textura viva de Three.js que podemos asignar al `map` de un material 3D.
      vTex = new THREE.VideoTexture(el);
      // Definimos el espacio de color sRGB para respetar los colores reales del documental.
      vTex.colorSpace = THREE.SRGBColorSpace;
      // Filtrado lineal para evitar dientes de sierra y mantener suavidad al ver la pantalla en VR.
      vTex.minFilter = THREE.LinearFilter;
      vTex.magFilter = THREE.LinearFilter;
      // Desactivamos mipmaps porque en video en tiempo real regenerarlos cada cuadro sería muy costoso.
      vTex.generateMipmaps = false;
      // Guardamos la textura tanto en ref (para `useFrame`) como en estado (para renderizar el material).
      videoTextureRef.current = vTex;
      setVideoTexture(vTex);
    } catch (_err) {
      // En entornos sin WebGL real (como algunos tests) puede fallar; dejamos la referencia en null sin romper la app.
      videoTextureRef.current = null;
    }

    // Guardamos el elemento `<video>` en `videoElRef` para que los handlers (play, mute, seek) accedan a él.
    videoElRef.current = el;

    // Función auxiliar que calcula qué porcentaje (0 a 1) del video ya se descargó en el buffer del navegador.
    const syncBuffered = () => {
      try {
        // Verificamos que existan rangos descargados (`buffered.length > 0`) y una duración válida mayor a 0.
        if (el.buffered && el.buffered.length > 0 && Number.isFinite(el.duration) && el.duration > 0) {
          // Tomamos el segundo final del último rango descargado en caché.
          const end = el.buffered.end(el.buffered.length - 1);
          // Dividimos entre la duración total y acotamos ("clamp") el resultado entre 0 y 1.
          setBufferedRatio(Math.min(1, Math.max(0, end / el.duration)));
        }
      } catch (_err) {
        // Ignorar rangos inválidos durante cambio de fuente
      }
    };

    // Evento `loadedmetadata`: llega en cuanto el navegador conoce duración y dimensiones del archivo.
    const onLoadedMetadata = () => {
      if (Number.isFinite(el.duration)) setDuration(el.duration);
      syncBuffered();
    };

    // Evento `durationchange`: se dispara si la duración del video se actualiza después de cargar.
    const onDurationChange = () => {
      if (Number.isFinite(el.duration)) setDuration(el.duration);
    };

    // Evento `loadeddata`: ya se cargó el primer cuadro visible (`readyState >= 2` equivale a HAVE_CURRENT_DATA).
    const onLoadedData = () => {
      if (el.readyState >= 2) setHasFrame(true);
      setIsBuffering(false);
      syncBuffered();
    };

    // Evento `canplay`: el navegador estima que ya hay suficientes datos para iniciar la reproducción sin cortes.
    const onCanPlay = () => {
      if (el.readyState >= 2) setHasFrame(true);
      setIsBuffering(false);
    };

    // Evento `playing`: el video efectivamente comenzó a avanzar (tras play o tras terminar un buffering).
    const onPlaying = () => {
      // Reforzamos la regla: si corre un video, pausamos el audio ambiental.
      SoundFX.pauseAmbient();
      setIsPlaying(true);
      setIsBuffering(false);
      if (el.readyState >= 2) setHasFrame(true);
      // Notificamos al componente padre (con `?.` por si no nos pasaron el callback).
      onPlaybackChange?.(true);
    };

    // Evento `pause`: el video se pausó (por botón del usuario o por evento global).
    const onPause = () => {
      setIsPlaying(false);
      onPlaybackChange?.(false);
    };

    // Evento `ended`: el documental llegó hasta el último segundo.
    const onEnded = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      onPlaybackChange?.(false);
    };

    // Evento `waiting`: el video se detuvo temporalmente esperando más datos de red -> mostramos "Cargando video...".
    const onWaiting = () => {
      setIsBuffering(true);
    };

    // Evento `seeked`: terminó un salto en la barra de progreso y el nuevo cuadro está listo.
    const onSeeked = () => {
      setIsBuffering(false);
      if (el.readyState >= 2) setHasFrame(true);
      syncBuffered();
    };

    // Evento `timeupdate`: se dispara varias veces por segundo mientras el video avanza, actualizando el reloj y la barra.
    const onTimeUpdate = () => {
      if (Number.isFinite(el.currentTime)) setCurrentTime(el.currentTime);
      syncBuffered();
    };

    // Evento `progress`: el navegador acaba de descargar un nuevo bloque de bytes del video -> actualizamos barra de buffer.
    const onProgress = () => {
      syncBuffered();
    };

    // Evento `volumechange`: sincroniza nuestro estado `isMuted` si cambió el volumen o el silencio del `<video>`.
    const onVolumeChange = () => {
      setIsMuted(Boolean(el.muted || el.volume === 0));
    };

    // Sin conexión (o archivo no disponible) no se muestra un error técnico: un aviso neutro, y el
    // video se vuelve a intentar cargar al regresar la conexión o al pulsarlo de nuevo.
    const onError = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      setErrorMsg(VIDEO_UNAVAILABLE_MSG);
      onPlaybackChange?.(false);
    };
    // Escuchador global de navegador: cuando regresa el Wi-Fi/internet (`online`),
    // si estábamos mostrando el aviso de video no disponible, recargamos el video automáticamente.
    const onOnline = () => {
      // Usamos la forma funcional `setErrorMsg((prev) => ...)` para leer el valor más reciente sin depender de `errorMsg`.
      setErrorMsg((prev) => {
        if (prev === VIDEO_UNAVAILABLE_MSG) {
          try {
            el.load();
          } catch (_e) {
            // Se reintentará al pulsar el video
          }
          // Limpiamos el mensaje de error para devolver la pantalla a su estado normal.
          return null;
        }
        return prev;
      });
    };
    // Suscribimos el evento `online` en el objeto global `window`.
    window.addEventListener('online', onOnline);
    // Al salir de la experiencia (VR o 2D) se detiene cualquier video mediante este evento personalizado de BiblioVR.
    const onStopMedia = () => {
      if (!el.paused) el.pause();
    };
    window.addEventListener('wixarika:stop-media', onStopMedia);

    // Registramos todos los manejadores de eventos nativos sobre nuestro elemento `<video>`.
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('durationchange', onDurationChange);
    el.addEventListener('loadeddata', onLoadedData);
    el.addEventListener('canplay', onCanPlay);
    el.addEventListener('playing', onPlaying);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('waiting', onWaiting);
    el.addEventListener('seeked', onSeeked);
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('progress', onProgress);
    el.addEventListener('volumechange', onVolumeChange);
    el.addEventListener('error', onError);

    // Si el visitante activa el Audio Cultural mientras corre un video, el video se pausa
    // para que nunca se mezclen dos pistas de audio al mismo tiempo.
    const onAmbientStart = () => {
      if (!el.paused) el.pause();
    };
    window.addEventListener('wixarika:ambient-start', onAmbientStart);

    // Función de limpieza (cleanup) al desmontar el reproductor:
    // ¡Regla de oro en React y Three.js! Todo listener que agregues debes quitarlo,
    // y toda textura que crees debes destruirla con `.dispose()` para evitar fugas de memoria.
    return () => {
      // Quitamos los listeners globales de `window`.
      window.removeEventListener('wixarika:ambient-start', onAmbientStart);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('wixarika:stop-media', onStopMedia);
      // Si había un listener pendiente de cambio de calidad, lo ejecutamos y limpiamos.
      if (pendingMetaCleanupRef.current) {
        pendingMetaCleanupRef.current();
        pendingMetaCleanupRef.current = null;
      }

      // Quitamos todos los listeners del elemento `<video>`.
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('durationchange', onDurationChange);
      el.removeEventListener('loadeddata', onLoadedData);
      el.removeEventListener('canplay', onCanPlay);
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('waiting', onWaiting);
      el.removeEventListener('seeked', onSeeked);
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('progress', onProgress);
      el.removeEventListener('volumechange', onVolumeChange);
      el.removeEventListener('error', onError);

      // Detenemos el video y vaciamos su `src` + `el.load()` para liberar el decodificador de video del navegador.
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch (_cleanupErr) {
        // Ignorar al desmontar
      }

      // Liberamos la memoria de la textura de video en la tarjeta gráfica (GPU).
      if (vTex) {
        vTex.dispose();
      }
      // Limpiamos las referencias y avisamos al padre que ya no hay reproducción activa.
      videoElRef.current = null;
      videoTextureRef.current = null;
      onPlaybackChange?.(false);
    };
  }, [onPlaybackChange]);

  // --------------------------------------------------------------------------
  // SECCIÓN 10: CAMBIO DE DOCUMENTAL O CAMBIO DE CALIDAD (SIN PERDER EL MINUTO)
  // --------------------------------------------------------------------------

  // Este `useEffect` se dispara cuando cambia el ID del video, la URL resuelta o la calidad.
  // Distingue dos escenarios muy distintos:
  //   A) Mismo video, distinta calidad -> mantiene el segundo exacto y reanuda si estaba sonando.
  //   B) Nuevo video -> reinicia contadores y carga el nuevo archivo desde cero.
  useEffect(() => {
    // Obtenemos nuestro elemento `<video>`; si no existe o no hay URL, no hacemos nada.
    const el = videoElRef.current;
    if (!el || !sourceUrl) return;

    // Identificamos el video actual (usando 'default' si el objeto no trajera `id`).
    const trackId = video?.id || 'default';
    // ¿Seguimos viendo el mismo documental que antes?
    const isSameTrack = lastTrackIdRef.current === trackId;
    // ¿Es el mismo documental pero cambió la calidad (ej. de 720p a 1080p)?
    const isQualitySwitch = isSameTrack && lastQualityRef.current !== quality;

    // Actualizamos los refs con los valores actuales para la próxima comparación.
    lastTrackIdRef.current = trackId;
    lastQualityRef.current = quality;

    // Si había quedado un listener de cambio de calidad anterior sin ejecutarse, lo cancelamos ahora.
    if (pendingMetaCleanupRef.current) {
      pendingMetaCleanupRef.current();
      pendingMetaCleanupRef.current = null;
    }

    if (isQualitySwitch) {
      // ESCENARIO A: Cambio de calidad del mismo video.
      // Recordamos en qué segundo iba el visitante y si el video estaba reproduciéndose.
      const resumeTime = Number.isFinite(el.currentTime) ? el.currentTime : 0;
      const shouldResume = !el.paused && !el.ended;

      // Mostramos indicador de carga y limpiamos avisos anteriores.
      setIsBuffering(true);
      setErrorMsg(null);
      setStatusNote('');

      // Pausamos, cambiamos la fuente al archivo de nueva calidad y forzamos la recarga.
      el.pause();
      el.src = sourceUrl;
      el.load();

      // Cuando los metadatos del nuevo archivo estén listos, saltamos al segundo guardado.
      const onSwitchMeta = () => {
        // Este listener solo debe correr una vez, así que nos desuscribimos de inmediato.
        el.removeEventListener('loadedmetadata', onSwitchMeta);
        pendingMetaCleanupRef.current = null;

        // Si había avanzado más de 0.2 s, restauramos la posición sin pasarnos del final del video.
        if (resumeTime > 0.2 && Number.isFinite(el.duration) && el.duration > 0) {
          el.currentTime = Math.min(resumeTime, Math.max(0, el.duration - 0.1));
        }
        // Si antes estaba reproduciéndose, reanudamos de forma segura; si no, quitamos el estado de carga.
        if (shouldResume) {
          startSafePlayback();
        } else {
          setIsBuffering(false);
        }
      };

      // Registramos el listener y guardamos su función de limpieza por si el usuario cambia rápido otra vez.
      el.addEventListener('loadedmetadata', onSwitchMeta);
      pendingMetaCleanupRef.current = () => {
        el.removeEventListener('loadedmetadata', onSwitchMeta);
      };
    } else {
      // ESCENARIO B: Cambiamos a otro video (o es la primera carga inicial).
      // Reiniciamos todos los estados visuales del reproductor a cero.
      setIsPlaying(false);
      setIsBuffering(false);
      setHasFrame(false);
      setCurrentTime(0);
      setDuration(0);
      setBufferedRatio(0);
      setErrorMsg(null);
      setStatusNote('');

      // Si la URL ya está cargada en el elemento (los videos demo comparten archivo mp4), solo reiniciar posición
      if (el.src && el.src.includes(sourceUrl)) {
        try {
          el.pause();
          el.currentTime = 0;
        } catch (_seekErr) {
          // Ignorar error menor de seek
        }
      } else {
        // Si es una URL diferente, pausamos, asignamos la nueva `src` y pedimos al navegador cargarla.
        el.pause();
        el.src = sourceUrl;
        el.load();
      }
    }
  }, [video?.id, sourceUrl, quality, startSafePlayback]);

  // --------------------------------------------------------------------------
  // SECCIÓN 11: BUCLE DE RENDERIZADO 3D (`useFrame`) - ACTUALIZAR TEXTURA
  // --------------------------------------------------------------------------

  // `useFrame` corre automáticamente en cada fotograma de la escena 3D (60-90 FPS).
  // Mientras el video esté reproduciéndose (`!el.paused && !el.ended`), marcamos
  // `tex.needsUpdate = true` para indicarle a WebGL que suba el cuadro más reciente a la GPU.
  useFrame(() => {
    const el = videoElRef.current;
    const tex = videoTextureRef.current;
    if (el && tex && !el.paused && !el.ended) {
      tex.needsUpdate = true;
    }
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 12: HANDLERS DE INTERACCIÓN Y REGISTRO EN EL RAYCASTER VR
  // --------------------------------------------------------------------------

  // Manejador para alternar entre reproducir y pausar (usado por el botón Play, la pantalla y el overlay).
  const handleTogglePlay = useCallback((e) => {
    // Detenemos la propagación del evento para que un clic en la pantalla no dispare objetos detrás de ella.
    e?.stopPropagation?.();
    const el = videoElRef.current;
    if (!el) return;
    // Reproducimos el sonido táctil de clic del museo para confirmar la acción al visitante.
    SoundFX.playClick();
    // Limpiamos cualquier nota temporal en pantalla.
    setStatusNote('');

    // Si antes no se pudo cargar (p. ej. sin internet), reintentar desde cero
    if (errorMsg === VIDEO_UNAVAILABLE_MSG) {
      setErrorMsg(null);
      try {
        el.load();
      } catch (_e) {
        // Si vuelve a fallar, el evento error muestra el aviso neutro otra vez
      }
    }

    // Si está en pausa o ya terminó, iniciamos la reproducción segura; si ya está sonando, pausamos.
    if (el.paused || el.ended) {
      startSafePlayback();
    } else {
      el.pause();
    }
  }, [startSafePlayback, errorMsg]);

  // Registrar la pantalla de video y el botón central "Iniciar documental" en el raycaster VR
  // para que Gaze Fuse y el botón físico Homido Grab inicien/pausen directamente el video.
  // ¿Qué es un raycaster? Es un rayo invisible que sale del centro de tu mirada (o control VR)
  // y detecta qué objeto 3D (`mesh`) estás apuntando.
  useEffect(() => {
    const screenMesh = videoScreenMeshRef.current;
    if (screenMesh) {
      // Adjuntamos metadatos en `userData` (propiedad estándar de Three.js para datos propios)
      // con el ID único y los callbacks que ejecutará el sistema VR al seleccionar la pantalla.
      screenMesh.userData = {
        id: 'video-screen-play-toggle',
        onClick: handleTogglePlay,
        onSelect: handleTogglePlay
      };
      // Registramos la malla en ambos sistemas de interacción (el moderno `registerMesh` y el legado `onRegister`).
      registerMesh?.(screenMesh);
      onRegister?.('video-screen-play-toggle', screenMesh, handleTogglePlay);
    }
    // Al desmontar o actualizar dependencias, desregistramos la malla para evitar referencias huérfanas.
    return () => {
      if (screenMesh) {
        unregisterMesh?.(screenMesh);
        onUnregister?.('video-screen-play-toggle');
      }
    };
  }, [handleTogglePlay, registerMesh, unregisterMesh, onRegister, onUnregister]);

  // Decidimos qué textura pintar en la pantalla:
  // Si el video ya tiene al menos un cuadro listo (`hasFrame`) y existe `videoTexture`, mostramos el video;
  // en caso contrario, mostramos la imagen estática de portada (`posterTexture`).
  const activeTexture = hasFrame && videoTexture ? videoTexture : posterTexture;
  // Determinamos si debemos mostrar la capa flotante (overlay) sobre la pantalla:
  // aparece si hay error, si está cargando, si hay una nota de estado o si aún no inicia el video.
  const showOverlay = Boolean(errorMsg || isBuffering || statusNote || (!isPlaying && !hasFrame));

  // Segundo efecto de registro VR: registra el botón central flotante ("Iniciar documental")
  // únicamente cuando `showOverlay` está activo y su malla existe en la escena.
  useEffect(() => {
    const overlayMesh = overlayPlayMeshRef.current;
    if (showOverlay && overlayMesh) {
      overlayMesh.userData = {
        id: 'video-overlay-play-toggle',
        onClick: handleTogglePlay,
        onSelect: handleTogglePlay
      };
      registerMesh?.(overlayMesh);
      onRegister?.('video-overlay-play-toggle', overlayMesh, handleTogglePlay);
    }
    // Limpieza: en cuanto el overlay desaparece (porque empezó el video), lo quitamos del raycaster
    // para que el rayo atraviese libremente hacia la pantalla principal.
    return () => {
      if (overlayMesh) {
        unregisterMesh?.(overlayMesh);
        onUnregister?.('video-overlay-play-toggle');
      }
    };
  }, [showOverlay, handleTogglePlay, registerMesh, unregisterMesh, onRegister, onUnregister]);

  // Manejador del botón de audio/silencio (Mute / Unmute).
  const handleToggleMute = useCallback(() => {
    const el = videoElRef.current;
    if (!el) return;
    // Sonido de clic para dar retroalimentación inmediata.
    SoundFX.playClick();
    // Invertimos el estado actual de silencio directamente sobre el elemento `<video>`.
    const nextMuted = !el.muted;
    el.muted = nextMuted;
    setIsMuted(nextMuted);
    // Quitamos la nota "Audio en silencio..." si estaba visible.
    setStatusNote('');
    // Si el usuario activó el sonido (`!nextMuted`), nos aseguramos de pausar la música ambiental.
    if (!nextMuted) {
      SoundFX.pauseAmbient();
    }
  }, []);

  // --------------------------------------------------------------------------
  // SECCIÓN 13: CÁLCULO DE DIMENSIONES Y POSICIONES 3D (EN METROS)
  // --------------------------------------------------------------------------
  // En React Three Fiber / Three.js las coordenadas `[x, y, z]` se miden en metros:
  //   - `x`: negativo = izquierda, positivo = derecha.
  //   - `y`: negativo = abajo, positivo = arriba.
  //   - `z`: negativo = más lejos/atrás, positivo = más cerca del visitante.

  // `isWide` es true cuando la pantalla ocupa todo el ancho (sin ficha cultural a la derecha).
  const isWide = cinemaMode || theater;
  // Ancho de la pantalla en metros según el modo: teatro (5.20m), cine (3.60m) o normal (2.60m).
  const screenWidth = theater ? 5.20 : cinemaMode ? 3.60 : 2.60;
  // Alto calculado matemáticamente para mantener la proporción exacta de cine/HD 16:9.
  const screenHeight = screenWidth * (9 / 16); // Relación exacta 16:9
  // Posición horizontal de la columna del reproductor: centrada (0) en modo ancho, o a la izquierda (-1.45m) para dejar espacio a la ficha.
  const columnX = isWide ? 0 : -1.45;
  // Altura (eje Y) del centro de la pantalla según el modo.
  const screenY = theater ? 0 : cinemaMode ? 0.06 : 0.20;
  // Altura de la barra de progreso (justo debajo del borde inferior de la pantalla).
  const seekBarY = theater ? -screenHeight / 2 - 0.10 : cinemaMode ? -1.04 : -0.63;
  // Altura del texto de tiempo ("01:15 / 03:22") debajo de la barra de progreso.
  const timeY = theater ? seekBarY - 0.27 : cinemaMode ? -1.12 : -0.71;

  // --------------------------------------------------------------------------
  // SECCIÓN 14: SALTO EN LA BARRA DE PROGRESO 3D (`handleSeekBarClick`)
  // --------------------------------------------------------------------------

  // Permite que el usuario haga clic en cualquier punto horizontal de la barra 3D
  // para adelantar o retroceder el video al instante.
  const handleSeekBarClick = useCallback(
    (e) => {
      // Evitamos que el clic se propague a otros paneles 3D detrás de la barra.
      e.stopPropagation?.();
      const el = videoElRef.current;
      const group = seekBarGroupRef.current;
      // `e.point` es el punto exacto `[x, y, z]` en coordenadas del MUNDO 3D donde pegó el rayo del puntero.
      if (!el || !group || !e?.point) return;

      // Usamos la duración real del elemento `<video>`, o el estado `duration` como respaldo.
      const maxDur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
      if (!maxDur || maxDur <= 0) return;

      // Ancho total de la barra (coincide con el ancho de la pantalla).
      const barW = screenWidth;
      // Clonamos el punto 3D de impacto para no mutar el objeto del evento original.
      const localPoint = e.point.clone();
      // ¡Paso clave de Three.js! `worldToLocal` transforma el punto de coordenadas globales de la sala
      // a coordenadas locales de la barra, donde X=0 es el centro, -barW/2 es el inicio y +barW/2 es el final.
      group.worldToLocal(localPoint);
      // Convertimos `localPoint.x` (de `-barW/2` a `+barW/2`) en una proporción de 0 a 1.
      const ratio = Math.max(0, Math.min(1, (localPoint.x + barW / 2) / barW));
      // Multiplicamos esa proporción por la duración total para obtener el segundo exacto destino.
      const nextTime = ratio * maxDur;

      // Reproducimos clic de confirmación y movemos el cabezal del video + estado visual.
      SoundFX.playClick();
      el.currentTime = nextTime;
      setCurrentTime(nextTime);
    },
    [screenWidth, duration]
  );

  // --------------------------------------------------------------------------
  // SECCIÓN 15: CÁLCULOS DERIVADOS PARA LA BARRA DE PROGRESO Y EL RELOJ
  // --------------------------------------------------------------------------

  // Fracción de avance reproducido (de 0 a 1). Si aún no hay duración, vale 0.
  const progressRatio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  // Ancho en metros de la barra rellena naranja; mínimo 0.001 para evitar geometrías de ancho 0 en WebGL.
  const fillWidth = Math.max(0.001, screenWidth * progressRatio);
  // Ancho en metros de la barra amarilla de descarga (buffer); mismo mínimo seguro de 0.001.
  const bufferedWidth = Math.max(0.001, screenWidth * bufferedRatio);

  // Texto formateado del reloj (ej. "00:45 / 03:22"). Si aún no cargó la duración real,
  // muestra la duración declarada en los datos del video o '03:22' por defecto.
  const timeLabel = `${formatVideoTime(currentTime)} / ${
    duration > 0 ? formatVideoTime(duration) : video?.duration || '03:22'
  }`;

  // --------------------------------------------------------------------------
  // SECCIÓN 16: RENDERIZADO DE LA ESCENA 3D (JSX DE REACT THREE FIBER)
  // --------------------------------------------------------------------------
  return (
    <group>
      {/* 1. ÁREA DEL REPRODUCTOR: agrupa pantalla, overlay, barra de progreso, reloj y controles */}
      {/* Se desplaza en X según `columnX` (izquierda en modo normal, centrada en cine/teatro) */}
      <group position={[columnX, 0, 0]}>
        {/* Marco decorativo y Pantalla 16:9 elevados a `screenY` y ligeramente al frente en Z (0.01 m) */}
        <group position={[0, screenY, 0.01]}>
          {/* Capa trasera del marco: borde exterior color madera oscura (#5c381e), 3.6 cm más grande que la pantalla */}
          {/* Se coloca en z = -0.004 para evitar "z-fighting" (parpadeo cuando dos planos están a la misma profundidad) */}
          <mesh position={[0, 0, -0.004]}>
            <planeGeometry args={[screenWidth + 0.036, screenHeight + 0.036]} />
            <meshBasicMaterial color="#5c381e" />
          </mesh>

          {/* Capa intermedia del marco: filete dorado (#d4af37) entre la madera y la pantalla de video */}
          <mesh position={[0, 0, -0.002]}>
            <planeGeometry args={[screenWidth + 0.016, screenHeight + 0.016]} />
            <meshBasicMaterial color="#d4af37" />
          </mesh>

          {/* Pantalla principal 16:9 donde se proyecta el video o su póster.
              - `ref={videoScreenMeshRef}` permite registrarla en el raycaster VR.
              - `onPointerDown` detiene la propagación para evitar arrastres de cámara al tocar la pantalla.
              - `onClick={handleTogglePlay}` inicia o pausa al tocar cualquier parte del video. */}
          <mesh
            ref={videoScreenMeshRef}
            position={[0, 0, 0]}
            onPointerDown={(e) => e.stopPropagation?.()}
            onClick={handleTogglePlay}
          >
            {/* Geometría rectangular plana del tamaño exacto de la pantalla */}
            <planeGeometry args={[screenWidth, screenHeight]} />
            {/* Si tenemos textura activa (video o póster), usamos `meshBasicMaterial` (no depende de luces de la sala)
                con `toneMapped={false}` para que los colores del video se vean fieles y no lavados.
                Si aún no hay textura, mostramos un fondo café oscuro (#2d1b0e) elegante. */}
            {activeTexture ? (
              <meshBasicMaterial map={activeTexture} toneMapped={false} />
            ) : (
              <meshBasicMaterial color="#2d1b0e" />
            )}
          </mesh>


          {/* Capa flotante (Overlay) sobre la pantalla: aparece al inicio, al cargar, con avisos o errores.
              Se coloca en z = +0.004 m para quedar nítidamente por delante del plano de video. */}
          {showOverlay && (
            <group position={[0, 0, 0.004]}>
              {/* Velo oscuro semitransparente que mejora el contraste del botón central sobre el póster o cuadro */}
              <mesh position={[0, 0, -0.001]}>
                <planeGeometry args={[screenWidth, screenHeight]} />
                <meshBasicMaterial color="#070a14" transparent opacity={hasFrame ? 0.32 : 0.40} />
              </mesh>

              {/* Borde dorado de la tarjeta/botón central del aviso o "Iniciar documental" */}
              <mesh position={[0, 0, -0.0005]}>
                <planeGeometry args={[theater ? 2.40 : cinemaMode ? 1.84 : 1.54, theater ? 0.36 : 0.28]} />
                <meshBasicMaterial color="#c69214" />
              </mesh>
              {/* Fondo crema claro (#faf6eb) interactivo del botón central; registrado en VR con `overlayPlayMeshRef` */}
              <mesh
                ref={overlayPlayMeshRef}
                position={[0, 0, 0]}
                onPointerDown={(e) => e.stopPropagation?.()}
                onClick={handleTogglePlay}
              >
                <planeGeometry args={[theater ? 2.36 : cinemaMode ? 1.80 : 1.50, theater ? 0.33 : 0.25]} />
                <meshBasicMaterial color="#faf6eb" transparent opacity={0.96} />
              </mesh>

              {/* Ícono de "play" naranja a la izquierda del texto; solo se muestra cuando está listo para iniciar
                  (es decir, cuando no hay mensaje de error, ni buffering, ni nota de estado) */}
              {!errorMsg && !isBuffering && !statusNote && (
                <LucideVRIcon
                  name="play"
                  size={theater ? 0.16 : 0.12}
                  color="#b45309"
                  position={[-(theater ? 0.86 : cinemaMode ? 0.64 : 0.52), 0, 0.002]}
                />
              )}

              {/* Texto 3D centrado dentro del botón/aviso usando nuestro componente `Text` de VRText.jsx.
                  Prioridad del mensaje: 1) errorMsg, 2) "Cargando video...", 3) statusNote, 4) "Iniciar documental". */}
              <Text
                position={[!errorMsg && !isBuffering && !statusNote ? 0.08 : 0, 0, 0.002]}
                fontSize={theater ? 0.130 : 0.098}
                color="#1c1917"
                anchorX="center"
                anchorY="middle"
                maxWidth={theater ? 1.90 : cinemaMode ? 1.40 : 1.15}
                textAlign="center"
              >
                {errorMsg ||
                  (isBuffering
                    ? 'Cargando video...'
                    : statusNote || 'Iniciar documental')}
              </Text>
            </group>
          )}
        </group>

        {/* Barra de Progreso 3D interactiva (construida en capas de Z creciente: borde -> carril -> buffer -> avance -> indicador) */}
        <group ref={seekBarGroupRef} position={[0, seekBarY, 0.012]}>
          {/* Borde dorado exterior del riel de la barra */}
          <mesh position={[0, 0, -0.001]}>
            <planeGeometry args={[screenWidth + 0.016, 0.060]} />
            <meshBasicMaterial color="#c69214" />
          </mesh>

          {/* Carril base clickeable: captura `onClick={handleSeekBarClick}` para saltar a cualquier segundo */}
          <mesh position={[0, 0, 0]} onClick={handleSeekBarClick}>
            <planeGeometry args={[screenWidth, 0.048]} />
            <meshBasicMaterial color="#e7dec8" />
          </mesh>

          {/* Barra de buffer (amarillo claro #fde68a): muestra cuánto video ya está descargado.
              Truco de geometría 3D: como `planeGeometry` se centra en su origen, para alinearlo al borde izquierdo
              lo colocamos en `-screenWidth / 2 + bufferedWidth / 2`. */}
          {bufferedRatio > 0 && (
            <mesh position={[-screenWidth / 2 + bufferedWidth / 2, 0, 0.001]}>
              <planeGeometry args={[bufferedWidth, 0.048]} />
              <meshBasicMaterial color="#fde68a" />
            </mesh>
          )}

          {/* Barra de progreso reproducido (ámbar/terracota #b45309): crece de izquierda a derecha según `fillWidth` */}
          {progressRatio > 0 && (
            <mesh position={[-screenWidth / 2 + fillWidth / 2, 0, 0.002]}>
              <planeGeometry args={[fillWidth, 0.048]} />
              <meshBasicMaterial color="#b45309" />
            </mesh>
          )}

          {/* Cabezal / marcador vertical oscuro (#1c1917) que indica la posición exacta del segundo actual */}
          <mesh position={[-screenWidth / 2 + screenWidth * progressRatio, 0, 0.003]}>
            <planeGeometry args={[0.032, 0.076]} />
            <meshBasicMaterial color="#1c1917" />
          </mesh>
        </group>

        {/* Indicador de Tiempo actual / Duración total (en modo teatro se mueve a la derecha X=1.90 para compartir fila con botones) */}
        <Text
          position={[theater ? 1.90 : 0, timeY, 0.012]}
          fontSize={theater ? 0.130 : 0.088}
          color="#1c1917"
          anchorX="center"
          anchorY="middle"
        >
          {timeLabel}
        </Text>

        {/* Controles del reproductor: pocos botones, grandes y claros (pensados para visitantes y adultos mayores).
            Renderizado condicional ternario encadenado con tres variantes de distribución:
              1) `theater`: botones grandes en la misma fila que el reloj + anterior/siguiente.
              2) `cinemaMode`: botones medianos + botón "Ver Ficha" para volver al modo normal.
              3) Modo normal: botones medianos + botón "Ampliar Pantalla" para pasar a modo cine. */}
        {theater ? (
          <group position={[0, timeY, 0.014]}>
            {/* Botón Reproducir / Pausar en modo teatro (0.50 x 0.38 m, solo ícono, variante estética "cantera") */}
            <WixarikaVRButton
              id="btn-video-play"
              label={undefined}
              iconName={isPlaying ? 'pause' : 'play'}
              variant="cantera"
              active={isPlaying}
              width={0.50}
              height={0.38}
              position={[-1.66, 0, 0]}
              onClick={handleTogglePlay}
              onRegister={onRegister}
              onUnregister={onUnregister}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Botón Silenciar / Activar audio en modo teatro; alterna ícono entre `volume-x` y `volume-2` */}
            <WixarikaVRButton
              id="btn-video-mute"
              label={undefined}
              iconName={isMuted ? 'volume-x' : 'volume-2'}
              variant="cantera"
              active={isMuted}
              width={0.50}
              height={0.38}
              position={[-0.38, 0, 0]}
              onClick={handleToggleMute}
              onRegister={onRegister}
              onUnregister={onUnregister}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Botón Video anterior (flecha izquierda): solo se dibuja si el padre pasó el callback `onPrev` */}
            {onPrev && (
              <WixarikaVRButton
                id="btn-video-prev"
                iconName="chevron-left"
                variant="cantera"
                width={0.50}
                height={0.38}
                position={[-2.30, 0, 0]}
                onClick={onPrev}
                registerMesh={registerMesh}
                unregisterMesh={unregisterMesh}
                hoveredId={hoveredId}
                fuseProgress={fuseProgress}
                showDiamonds={false}
              />
            )}
            {/* Botón Video siguiente (flecha derecha): solo se dibuja si el padre pasó el callback `onNext` */}
            {onNext && (
              <WixarikaVRButton
                id="btn-video-next"
                iconName="chevron-right"
                variant="cantera"
                width={0.50}
                height={0.38}
                position={[-1.02, 0, 0]}
                onClick={onNext}
                registerMesh={registerMesh}
                unregisterMesh={unregisterMesh}
                hoveredId={hoveredId}
                fuseProgress={fuseProgress}
                showDiamonds={false}
              />
            )}
          </group>
        ) : cinemaMode ? (
          <group position={[0, -1.28, 0.014]}>
            {/* Botón Reproducir / Pausar en modo cine (pantalla ampliada) */}
            <WixarikaVRButton
              id="btn-video-play"
              label={undefined}
              iconName={isPlaying ? 'pause' : 'play'}
              variant="cantera"
              active={isPlaying}
              width={0.32}
              height={0.24}
              position={[-0.70, 0, 0]}
              onClick={handleTogglePlay}
              onRegister={onRegister}
              onUnregister={onUnregister}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Botón Silenciar / Activar audio en modo cine */}
            <WixarikaVRButton
              id="btn-video-mute"
              label={undefined}
              iconName={isMuted ? 'volume-x' : 'volume-2'}
              variant="cantera"
              active={isMuted}
              width={0.32}
              height={0.24}
              position={[-0.30, 0, 0]}
              onClick={handleToggleMute}
              onRegister={onRegister}
              onUnregister={onUnregister}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Botón "Ver Ficha" (ícono `minimize-2`): reduce la pantalla y vuelve a mostrar la ficha cultural */}
            <WixarikaVRButton
              id="btn-video-cinema"
              label="Ver Ficha"
              iconName="minimize-2"
              variant="cantera"
              width={0.96}
              height={0.20}
              position={[1.05, 0, 0]}
              onClick={onToggleCinemaMode}
              onRegister={onRegister}
              onUnregister={onUnregister}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
          </group>
        ) : (
          <group position={[0, -0.88, 0.014]}>
            {/* Botón Reproducir / Pausar en modo normal (junto a la ficha cultural) */}
            <WixarikaVRButton
              id="btn-video-play"
              label={undefined}
              iconName={isPlaying ? 'pause' : 'play'}
              variant="cantera"
              active={isPlaying}
              width={0.32}
              height={0.24}
              position={[-0.70, 0, 0]}
              onClick={handleTogglePlay}
              onRegister={onRegister}
              onUnregister={onUnregister}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Botón Silenciar / Activar audio en modo normal */}
            <WixarikaVRButton
              id="btn-video-mute"
              label={undefined}
              iconName={isMuted ? 'volume-x' : 'volume-2'}
              variant="cantera"
              active={isMuted}
              width={0.32}
              height={0.24}
              position={[-0.30, 0, 0]}
              onClick={handleToggleMute}
              onRegister={onRegister}
              onUnregister={onUnregister}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Botón "Ampliar Pantalla" (ícono `maximize-2`): activa `cinemaMode` para ver el video más grande */}
            <WixarikaVRButton
              id="btn-video-cinema"
              label="Ampliar Pantalla"
              iconName="maximize-2"
              variant="cantera"
              width={0.80}
              height={0.20}
              position={[0.86, 0, 0]}
              onClick={onToggleCinemaMode}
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
      </group>

      {/* 2. COLUMNA DERECHA: FICHA CULTURAL AMPLIA Y LEGIBLE (Solo Título, Sinopsis y Sello)
          Se muestra únicamente en modo normal (`!isWide`) y cuando existe un objeto `video` válido. */}
      {!isWide && video && (
        <group position={[1.45, -0.06, 0.01]}>
          {/* Marco dorado exterior de la tarjeta (2.44 x 1.89 m) ligeramente detrás en Z = -0.004 */}
          <mesh position={[0, 0, -0.004]}>
            <planeGeometry args={[2.44, 1.89]} />
            <meshBasicMaterial color="#c69214" transparent opacity={0.9} />
          </mesh>

          {/* Fondo papel/pergamino claro (#faf6eb) que da alto contraste al texto oscuro para facilitar la lectura */}
          <mesh position={[0, 0, -0.002]}>
            <planeGeometry args={[2.40, 1.85]} />
            <meshBasicMaterial color="#faf6eb" />
          </mesh>

          {/* Barra decorativa superior color terracota/ámbar (#b45309) que encabeza la ficha museográfica */}
          <mesh position={[0, 0.82, 0.001]}>
            <planeGeometry args={[2.24, 0.024]} />
            <meshBasicMaterial color="#b45309" />
          </mesh>

          {/* Título principal monumental del documental: letra grande (0.150 m), centrada y con salto de línea automático (`maxWidth`) */}
          <Text
            position={[0, 0.64, 0.003]}
            fontSize={0.150}
            color="#1c1917"
            anchorX="center"
            anchorY="top"
            maxWidth={2.20}
            textAlign="center"
            lineHeight={1.20}
          >
            {video.title}
          </Text>

          {/* Línea divisora horizontal dorada y sutil entre el título y la sinopsis */}
          <mesh position={[0, 0.36, 0.002]}>
            <planeGeometry args={[2.10, 0.005]} />
            <meshBasicMaterial color="#d4af37" transparent opacity={0.7} />
          </mesh>

          {/* Sinopsis con tipografía amplia y buen interlineado (`lineHeight={1.40}`) pensada para lectura cómoda en VR */}
          <Text
            position={[0, 0.24, 0.003]}
            fontSize={0.122}
            color="#292524"
            anchorX="center"
            anchorY="top"
            maxWidth={2.15}
            textAlign="center"
            lineHeight={1.40}
          >
            {video.synopsis}
          </Text>

          {/* Sello cultural inferior limpio (etiqueta tipo "ACERVO CULTURAL" o categoría del video) */}
          <group position={[0, -0.70, 0.003]}>
            {/* Pastilla de fondo beige suave (#f3ebd6) detrás del texto del sello */}
            <mesh position={[0, 0, -0.001]}>
              <planeGeometry args={[2.10, 0.16]} />
              <meshBasicMaterial color="#f3ebd6" />
            </mesh>
            {/* Texto del sello; si el video no define `video.badge`, usa el respaldo 'ACERVO CULTURAL' */}
            <Text
              position={[0, 0, 0.001]}
              fontSize={0.092}
              color="#78350f"
              anchorX="center"
              anchorY="middle"
              maxWidth={2.00}
            >
              {video.badge || 'ACERVO CULTURAL'}
            </Text>
          </group>
        </group>
      )}
    </group>
  );
}

// Exportación por defecto además de la exportación nombrada (`export function WixarikaVRVideoPlayer`),
// permitiendo importar este componente con cualquiera de las dos sintaxis en el resto del proyecto.
export default WixarikaVRVideoPlayer;
