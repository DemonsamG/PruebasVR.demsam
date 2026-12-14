/**
 * ============================================================================
 * 🎬 EPISODIO: Tutorial Interactivo de la Experiencia 2D (Tutorial2D.jsx)
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este episodio dedicado al **Tutorial inicial de la
 * Experiencia 2D** en **BiblioVR (Museo Virtual Wixárika)**.
 *
 * 📌 ¿Qué hace este archivo y por qué existe?
 * Muchos visitantes de la biblioteca (niños, estudiantes y adultos mayores)
 * entran por primera vez a un recorrido 3D en computadora o tableta y no saben
 * si deben arrastrar, hacer clic o usar teclas.
 * Este componente muestra una ventana modal ("diálogo") muy limpia antes de
 * empezar a caminar por el museo:
 * - Detecta automáticamente si el dispositivo usa **mouse** (4 pasos) o
 *   **pantalla táctil** (2 pasos).
 * - Acompaña cada paso con una frase súper corta y un **video corto en bucle y
 *   sin sonido** que demuestra visualmente el gesto, para que casi no haya que
 *   leer.
 * - Incluye un botón grande y claro **"Comenzar"** que simplemente cierra el
 *   tutorial (sin secuestrar todavía el cursor del mouse).
 *
 * 🧠 Conceptos clave que aprendes aquí:
 * - **Detección de dispositivo (`(pointer: fine)`)**: adaptar textos y videos
 *   entre escritorio (mouse) y celular/tableta (táctil).
 * - **Hook `useRef` en React**: obtener acceso directo a elementos reales del
 *   DOM (`<video>` para forzar reproducción silenciosa en iOS Safari, y
 *   `<button>` para poner el foco del teclado automáticamente al abrir el modal).
 * - **Autoplay seguro en navegadores modernos (incluyendo React 18 y iOS Safari)**:
 *   por qué hay que asignar `el.muted = true`, `defaultMuted`, `playsinline` y
 *   capturar errores silenciosos de `el.play()`.
 * - **Renderizado de listas con `.map()` y prop `key`**: generar dinámicamente
 *   las tarjetas numeradas de cada paso del tutorial.
 * - **Accesibilidad en modales (ARIA)**: `role="dialog"`, `aria-modal="true"`,
 *   `aria-labelledby` y manejo de foco inicial.
 *
 * 🔗 ¿Cómo se conecta con el resto del proyecto?
 * - Se renderiza desde `src/App.jsx` al iniciar la Experiencia 2D:
 *   `<Tutorial2D onClose={() => setTutorialOpen(false)} />`.
 * - Consume los videos MP4 y sus imágenes miniatura (`poster`) alojados en
 *   `public/videos/tutorial/`.
 * - Sus constantes (`TUTORIAL_2D_MOUSE_STEPS`, `TUTORIAL_2D_MOUSE_VIDEOS`,
 *   `TUTORIAL_2D_TOUCH_STEPS`, `TUTORIAL_2D_TOUCH_VIDEOS`) y el componente
 *   están verificados por pruebas unitarias en `src/components/pendientesEquipo.test.js`.
 * ============================================================================
 */

// Importamos React y dos hooks clave:
// - `useEffect`: para ejecutar lógica justo después de que el DOM se pinta (reproducir video o dar foco).
// - `useRef`: para guardar referencias directas a etiquetas reales del DOM (`<video>` y `<button>`).
import React, { useEffect, useRef } from 'react';

// Función auxiliar para detectar si el visitante usa un puntero preciso (mouse/trackpad).
// Comprobamos que `window` y `window.matchMedia` existan para no romper entornos de prueba sin DOM completo.
// Devuelve `true` en computadoras con mouse y `false` en celulares/tabletas táctiles.
const hasFinePointer = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: fine)').matches;

// ============================================================================
// SECCIÓN 1: Datos del tutorial (pasos y videos para Mouse vs. Pantalla Táctil)
// ============================================================================
// Exportamos estas constantes para que también puedan ser inspeccionadas y
// validadas directamente desde las pruebas automatizadas del proyecto.

/**
 * Tutorial 2D mínimo: frases cortas, sin descripciones extra ni íconos que parezcan botones,
 * para que el visitante entre a la experiencia sin tener que leer mucho.
 */
// Lista ordenada de los 4 pasos cuando el visitante navega con mouse en computadora.
// Cada posición `index` (0, 1, 2, 3) corresponde exactamente con el video del mismo índice abajo.
export const TUTORIAL_2D_MOUSE_STEPS = [
  'Haz clic en el fondo para empezar a mirar.',
  'Mueve el mouse para mirar.',
  'Haz clic en una imagen para ver su información.',
  'Pulsa cualquier tecla para soltar el mouse.'
];

/**
 * Videos cortos de demostración (bucle y silencio) para cada paso de TUTORIAL_2D_MOUSE_STEPS.
 */
// Arreglo paralelo de clips MP4 y sus portadas (`poster`, la imagen que se ve mientras carga el video).
// Las rutas relativas `./videos/...` apuntan a la carpeta `public/videos/tutorial/` al compilar con Vite.
export const TUTORIAL_2D_MOUSE_VIDEOS = [
  { src: './videos/tutorial/2d-mouse-1-clic-fondo.mp4', poster: './videos/tutorial/2d-mouse-1-clic-fondo_poster.jpg' },
  { src: './videos/tutorial/2d-mouse-2-mover-mouse.mp4', poster: './videos/tutorial/2d-mouse-2-mover-mouse_poster.jpg' },
  { src: './videos/tutorial/2d-mouse-3-clic-imagen.mp4', poster: './videos/tutorial/2d-mouse-3-clic-imagen_poster.jpg' },
  { src: './videos/tutorial/2d-mouse-4-soltar-mouse.mp4', poster: './videos/tutorial/2d-mouse-4-soltar-mouse_poster.jpg' }
];

/** Versión para pantallas táctiles (tableta o celular sin visor). */
// Lista simplificada de 2 pasos para usuarios en celular o tableta (no existe captura de cursor).
export const TUTORIAL_2D_TOUCH_STEPS = [
  'Desliza el dedo para mirar.',
  'Toca una imagen para ver su información.'
];

/**
 * Videos cortos de demostración (bucle y silencio) para cada paso de TUTORIAL_2D_TOUCH_STEPS.
 */
// Arreglo paralelo de videos demostrativos para gestos táctiles (deslizar y tocar).
export const TUTORIAL_2D_TOUCH_VIDEOS = [
  { src: './videos/tutorial/2d-touch-1-deslizar.mp4', poster: './videos/tutorial/2d-touch-1-deslizar_poster.jpg' },
  { src: './videos/tutorial/2d-touch-2-tocar-imagen.mp4', poster: './videos/tutorial/2d-touch-2-tocar-imagen_poster.jpg' }
];

// ============================================================================
// SECCIÓN 2: Subcomponente interno para reproducir cada clip de video
// ============================================================================

// Componente auxiliar (privado de este archivo) encargado de renderizar un video
// en silencio, en bucle infinito y compatible con políticas estrictas de autoplay (como iOS Safari).
// Recibe `{ src, poster }` con la ruta del MP4 y su imagen de vista previa.
function TutorialVideoClip({ src, poster }) {
  // `videoRef` guardará la referencia al nodo `<video>` real una vez montado en el navegador.
  const videoRef = useRef(null);

  // Este `useEffect` se ejecuta al montar y cada vez que cambie `src`.
  useEffect(() => {
    // Obtenemos el elemento HTML `<video>` real desde `videoRef.current`.
    const el = videoRef.current;
    // Si por alguna razón aún no existe en el DOM, salimos sin hacer nada.
    if (!el) return;

    // Asegurar silencio e inline en React 18 / iOS Safari para autoplay en bucle
    // Curiosidad técnica de React: en React 18 el atributo JSX `muted` a veces no se refleja
    // como atributo HTML en el DOM inicial, lo que hace que Safari bloquee el autoplay.
    // Por eso lo reforzamos imperativamente tanto en propiedades JS como en atributos HTML:
    el.muted = true;
    el.defaultMuted = true;
    el.setAttribute('muted', '');
    // `playsinline` y `webkit-playsinline` evitan que iPhone abra el video a pantalla completa al reproducirse.
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');

    // Intentamos arrancar la reproducción manualmente.
    // Envolvemos `el.play?.()` en `Promise.resolve(...)` y `.catch(() => {})` porque:
    // 1) En entornos de prueba (jsdom) `el.play` puede no existir o no devolver Promesa.
    // 2) Si un navegador aún bloquea el autoplay por ahorro de energía, ignoramos el rechazo sin romper la app.
    Promise.resolve(el.play?.()).catch(() => {});
  }, [src]);

  // Renderizamos el video dentro de una caja con relación de aspecto 16:9 (`aspect-video`).
  return (
    // Contenedor 16:9 con fondo oscuro `#070b16` mientras aparece el primer fotograma.
    <div className="aspect-video w-full overflow-hidden bg-[#070b16]">
      {/* Etiqueta HTML5 `<video>`:
          - `ref={videoRef}`: conecta este elemento con nuestro `useRef`.
          - `src` y `poster`: video y miniatura inicial.
          - `autoPlay`, `loop`, `muted`, `playsInline`: reproducción automática, infinita, sin audio y dentro de la tarjeta.
          - `preload="auto"`: sugiere al navegador empezar a descargar el clip cuanto antes.
          - `aria-hidden="true"`: el clip es apoyo visual; el lector de pantalla leerá el texto del paso.
          - `object-cover`: llena toda la caja 16:9 sin dejar franjas negras. */}
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        className="h-full w-full object-cover"
      />
    </div>
  );
}

// ============================================================================
// SECCIÓN 3: Componente principal del modal Tutorial2D
// ============================================================================

/**
 * Tutorial inicial de la Experiencia 2D. "Comenzar" solo lo cierra; el control con el mouse
 * se activa cuando el visitante hace clic en la escena.
 */
// Exportamos `Tutorial2D`. Recibe la prop `onClose`, una función callback proporcionada
// por el padre (`App.jsx`) que oculta el modal cuando el visitante pulsa "Comenzar".
export function Tutorial2D({ onClose }) {
  // Detectamos si estamos en un dispositivo con mouse (`true`) o pantalla táctil (`false`).
  const isMouse = hasFinePointer();

  // Elegimos qué arreglo de frases y qué arreglo de videos mostrar según el tipo de dispositivo.
  const steps = isMouse ? TUTORIAL_2D_MOUSE_STEPS : TUTORIAL_2D_TOUCH_STEPS;
  const videos = isMouse ? TUTORIAL_2D_MOUSE_VIDEOS : TUTORIAL_2D_TOUCH_VIDEOS;

  // Referencia al botón "Comenzar" para enfocarlo automáticamente al abrir el diálogo.
  const startRef = useRef(null);

  // Al montarse el modal (`[]`), movemos el foco del teclado al botón "Comenzar".
  // Esto es una buena práctica de accesibilidad: alguien que usa teclado puede presionar Enter enseguida.
  useEffect(() => {
    startRef.current?.focus();
  }, []);

  // Manejador de clic del botón "Comenzar":
  // Solo cierra el tutorial: la vista empieza a seguir al mouse hasta que el visitante
  // hace clic en la escena (no se captura el cursor desde este botón).
  // Usamos `onClose?.()` (encadenamiento opcional) por si alguien renderizara el componente sin pasar `onClose`.
  const handleStart = () => {
    onClose?.();
  };

  // Renderizamos el modal completo centrado sobre la escena 3D.
  return (
    // Fondo oscuro traslúcido ("backdrop") que cubre toda la pantalla:
    // - `role="dialog"` y `aria-modal="true"`: indican a lectores de pantalla que esto es una ventana modal.
    // - `aria-labelledby="tutorial-2d-title"`: asocia el diálogo con el título `<h2>` de abajo.
    // - `z-[1100]`: se coloca por encima de la escena 3D, de `PointerLockHint` (z-900) y de `ModelLoadingOverlay` (z-1050).
    // - `bg-[#0B1A30]/70 backdrop-blur-sm`: difumina suavemente la escena de atrás para destacar el tutorial.
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-2d-title"
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-[#0B1A30]/70 p-4 font-sans backdrop-blur-sm"
    >
      {/* Tarjeta principal del diálogo:
          - `max-h-[94vh] overflow-y-auto`: si la pantalla es muy pequeña, permite hacer scroll interno sin cortarse.
          - `max-w-3xl`: ancho cómodo para mostrar 2 columnas de videos en escritorio.
          - Borde dorado translúcido (`border-[#E5A00D]/70`) y fondo azul marino (`bg-[#0B1A30]`). */}
      <div className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E5A00D]/70 bg-[#0B1A30] p-4 text-white shadow-2xl sm:p-5">
        {/* Título del modal cuyo `id` coincide con `aria-labelledby` del diálogo */}
        <h2 id="tutorial-2d-title" className="text-xl font-extrabold tracking-wide sm:text-2xl">
          Cómo explorar
        </h2>

        {/* Lista de pasos en cuadrícula responsiva:
            1 columna en celulares (`grid-cols-1`) y 2 columnas en pantallas medianas/grandes (`sm:grid-cols-2`). */}
        <ul className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {/* Recorremos cada frase del arreglo `steps` usando `.map((step, index) => ...)`.
              Por cada elemento devolvemos un `<li>` (tarjeta de paso). */}
          {steps.map((step, index) => {
            // Buscamos el objeto `{ src, poster }` correspondiente a este mismo índice en `videos`.
            const media = videos[index];
            return (
              // Tarjeta individual de un paso:
              // - `key={step}`: identificador único requerido por React para rastrear cada elemento de la lista.
              <li
                key={step}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E5A00D]/40 bg-[#071224]"
              >
                {/* Renderizado condicional con `&&`: si existe un video para este paso,
                    mostramos el reproductor `TutorialVideoClip` en la parte superior de la tarjeta. */}
                {media && <TutorialVideoClip src={media.src} poster={media.poster} />}

                {/* Pie de la tarjeta: círculo numerado + texto corto del paso */}
                <div className="flex items-start gap-2.5 p-3">
                  {/* Insignia circular dorada con el número del paso (`index + 1` porque los arreglos empiezan en 0).
                      `shrink-0` evita que el círculo se aplaste si el texto ocupa varias líneas. */}
                  <span
                    aria-hidden="true"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E5A00D] text-sm font-extrabold text-[#0B1A30]"
                  >
                    {index + 1}
                  </span>
                  {/* Texto de la instrucción en letra grande y alto contraste blanco sobre azul oscuro */}
                  <span className="text-base font-semibold leading-snug text-white">
                    {step}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Botón principal de acción para cerrar el tutorial y entrar al recorrido:
            - `ref={startRef}`: recibe el foco automáticamente al abrir el modal.
            - `type="button"`: buena práctica para evitar envíos accidentales si algún día viviera dentro de un `<form>`.
            - `onClick={handleStart}`: dispara `onClose` para ocultar el tutorial.
            - Degradado dorado llamativo con alto contraste (`text-[#0B1A30]`) y anillo visible de foco (`focus-visible:ring-4`). */}
        <button
          ref={startRef}
          type="button"
          onClick={handleStart}
          className="mt-4 w-full rounded-full border border-[#fcd34d] bg-gradient-to-br from-[#f5b82e] to-[#E5A00D] px-6 py-2.5 text-lg font-extrabold uppercase tracking-wide text-[#0B1A30] shadow-lg transition hover:brightness-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#E5A00D]/50"
        >
          Comenzar
        </button>
      </div>
    </div>
  );
}

// Exportación por defecto para compatibilidad con ambos estilos de importación.
export default Tutorial2D;
