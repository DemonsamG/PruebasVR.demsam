/**
 * ============================================================================
 * EPISODIO: Precarga Inteligente de Recursos (assetPreloader.js)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este episodio del recorrido técnico por BiblioVR.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Cuando un visitante (por ejemplo, un adulto mayor en una biblioteca) abre un
 * menú o ficha dentro del museo 3D, las imágenes (obras, platillos, referencias,
 * portadas de libros y pósters de videos) se cargan en la GPU usando
 * `THREE.TextureLoader`. Si esas imágenes aún no se habían descargado de
 * internet, el panel se quedaría en blanco o cargando un instante, rompiendo la
 * sensación de fluidez en Realidad Virtual.
 *
 * Este servicio resuelve ese problema con una estrategia de carga por prioridad:
 *   1. Primero deja que termine de bajar el modelo 3D del museo (lo más urgente).
 *   2. Luego descarga en segundo plano todas las imágenes con el mismo modo CORS
 *      que usa Three.js (`'anonymous'`) y mantiene referencias en memoria para
 *      que el navegador las entregue AL INSTANTE desde su caché cuando un panel
 *      las necesite.
 *   3. Por último, y solo si el dispositivo NO tiene activado el "ahorro de datos",
 *      precarga de uno en uno los videos (en calidad 720p) con prioridad baja.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Módulos ES (`import` / `export`) para compartir datos entre servicios y UI.
 * - Estructuras nativas de JavaScript: `Map` (diccionario clave-valor) y `Set`
 *   (conjunto para eliminar duplicados automáticamente).
 * - API `URL` del navegador para normalizar rutas relativas (`./x` y `/x`).
 * - Promesas (`Promise`), `async / await` y un patrón de "cola con workers"
 *   (`IMAGE_CONCURRENCY`) para descargar varias imágenes en paralelo sin saturar
 *   la red.
 * - CORS (`crossOrigin = 'anonymous'`) y por qué es indispensable para que
 *   Three.js y `new Image()` compartan exactamente la misma entrada de caché.
 * - Streaming con `fetch` + `ReadableStream` (`res.body.getReader()`) para
 *   llenar la caché HTTP del navegador sin explotar la memoria RAM.
 * - Network Information API (`navigator.connection.saveData`) para cuidar los
 *   datos móviles del usuario.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lo invoca `src/App.jsx` al arrancar la experiencia llamando a `startAssetPreload()`.
 * - Coordina con `src/services/museumModelLoader.js` (espera el modelo 3D GLB),
 *   `src/services/bookService.js` (trae portadas de libros remotos desde Supabase)
 *   y `src/services/videoService.js` (resuelve la URL exacta de cada video).
 * - Recolecta listas de imágenes desde `wixarikaArtworksData.js`,
 *   `WixarikaVRVideoPanel.jsx`, `WixarikaVRBookPanel.jsx` y
 *   `WixarikaWelcomeDashboard.jsx`.
 * - Sus pruebas unitarias viven en `src/services/assetPreloader.test.js`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Conectamos con otros servicios y catálogos del museo
// ----------------------------------------------------------------------------

// Función que inicia (o devuelve la promesa en curso de) la descarga del modelo 3D (.glb) del museo.
import { startMuseumModelDownload } from './museumModelLoader.js';
// Función asíncrona que consulta libros recomendados remotos (por ejemplo, desde Supabase).
import { fetchRecommendedBooks } from './bookService.js';
// Helper que decide qué archivo de video (.mp4) corresponde según la calidad pedida ('720p' o '480p').
import { resolveVideoSource } from './videoService.js';
// Catálogos estáticos con las obras de arte, platillos de gastronomía y piezas de bienvenida del museo.
import { WIXARIKA_ARTWORKS, WIXARIKA_GASTRONOMY_DISHES, WIXARIKA_WELCOME_PIECES } from '../components/wixarika/wixarikaArtworksData.js';
// Lista por defecto de videos culturales mostrados en el panel de video VR.
import { DEFAULT_WIXARIKA_VIDEOS } from '../components/wixarika/WixarikaVRVideoPanel.jsx';
// Lista por defecto de libros mostrados en el panel de lectura VR (fallback si no hay conexión).
import { DEFAULT_WIXARIKA_BOOKS } from '../components/wixarika/WixarikaVRBookPanel.jsx';
// Diccionario de referencias culturales y función auxiliar para obtener la ruta de imagen de cada referencia.
import { WIXARIKA_REFERENCES, getReferenceImage } from '../components/wixarika/WixarikaWelcomeDashboard.jsx';

// ----------------------------------------------------------------------------
// 2. CONFIGURACIÓN Y ESTADO INTERNO DEL MÓDULO (Singleton en memoria)
// ----------------------------------------------------------------------------

// Número máximo de imágenes que se descargarán al mismo tiempo en paralelo.
// 4 es un punto dulce: aprovecha la red sin ahogar el ancho de banda ni el hilo principal en móviles.
const IMAGE_CONCURRENCY = 4;
// Imágenes ya cargadas: se guardan en un Map (URL -> Promise<HTMLImageElement|null>)
// para evitar descargas duplicadas y para que el recolector de basura del navegador
// no las descarte de su caché en memoria antes de que Three.js las use.
const loadedImages = new Map();
// Bandera booleana (guarda de idempotencia) para asegurar que la precarga global
// solo se dispare una única vez aunque `startAssetPreload()` se llame varias veces.
let started = false;

// ----------------------------------------------------------------------------
// 3. NORMALIZACIÓN DE URLs
// ----------------------------------------------------------------------------

/**
 * Convierte una ruta relativa o absoluta en una URL absoluta completa.
 * Ejemplo: './img/obra.jpg' y '/img/obra.jpg' terminan resolviendo a la misma URL
 * completa (ej. 'https://tudominio.com/img/obra.jpg'), evitando descargar dos veces
 * el mismo archivo solo porque estaba escrito distinto.
 *
 * Nota sobre el parámetro por defecto `base`:
 * Comprobamos `typeof window !== 'undefined'` porque en pruebas unitarias con Node/Vitest
 * `window` puede no existir; en ese caso usamos `'http://localhost/'` como base segura.
 */
export function toAbsoluteUrl(url, base = typeof window !== 'undefined' ? window.location.href : 'http://localhost/') {
  // Usamos try/catch porque el constructor `new URL(...)` lanza un TypeError si `url` es inválida o está vacía.
  try {
    // `new URL(url, base)` combina la ruta con la dirección base y `.href` devuelve el texto completo normalizado.
    return new URL(url, base).href;
  } catch {
    // Si la URL estaba mal formada, devolvemos `null` para filtrarla fácilmente más adelante.
    return null;
  }
}

// ----------------------------------------------------------------------------
// 4. RECOLECCIÓN DE RECURSOS (IMÁGENES Y VIDEOS)
// ----------------------------------------------------------------------------

/**
 * Recorre todos los catálogos del museo y arma una lista SIN REPETIDOS
 * con todas las URLs de imágenes que eventualmente mostrarán los paneles 3D.
 *
 * @param {Array} extraBooks - Libros adicionales traídos dinámicamente (ej. de Supabase).
 */
export function collectImageUrls(extraBooks = []) {
  // `WIXARIKA_REFERENCES` es un objeto agrupado por categoría (cada valor es un arreglo).
  // `Object.values(...)` extrae todos los arreglos y `.flat()` los aplana en una sola lista.
  // El `|| {}` protege contra valores nulos o indefinidos.
  const refs = Object.values(WIXARIKA_REFERENCES || {}).flat();

  // Usamos el operador spread (`...`) junto con `.map(...)` para juntar en un solo arreglo
  // la propiedad de imagen de cada colección del museo:
  const urls = [
    // Imágenes de los platillos tradicionales wixárikas.
    ...WIXARIKA_GASTRONOMY_DISHES.map((d) => d.image),
    // Imágenes de las obras principales de la galería.
    ...WIXARIKA_ARTWORKS.map((a) => a.image),
    // Imágenes de las piezas destacadas en la zona de bienvenida.
    ...WIXARIKA_WELCOME_PIECES.map((a) => a.image),
    // Imágenes de cada ficha de referencia cultural usando su función extractora.
    ...refs.map((r) => getReferenceImage(r)),
    // Pósters (miniaturas de portada) de los videos antes de darles Play.
    ...DEFAULT_WIXARIKA_VIDEOS.map((v) => v.poster),
    // Portadas de los libros locales por defecto.
    ...DEFAULT_WIXARIKA_BOOKS.map((b) => b.portadaUrl),
    // Portadas de los libros extra cargados remotamente (si existen).
    ...extraBooks.map((b) => b.portadaUrl)
  ];

  // Cadena de limpieza súper clásica y elegante en JavaScript moderno:
  // 1. `.filter(Boolean)` quita valores vacíos (`undefined`, `null`, `''`).
  // 2. `.map((u) => toAbsoluteUrl(u))` convierte cada ruta a URL absoluta canónica.
  // 3. Segundo `.filter(Boolean)` descarta cualquier URL inválida que haya devuelto `null`.
  // 4. `new Set(...)` elimina automáticamente todos los duplicados.
  // 5. `[...new Set(...)]` vuelve a convertir el Set en un arreglo normal (`Array`).
  return [...new Set(urls.filter(Boolean).map((u) => toAbsoluteUrl(u)).filter(Boolean))];
}

/**
 * Arma la lista sin duplicados de URLs de videos (en la calidad que reproduce el panel,
 * por defecto `'720p'`) para precargarlos silenciosamente en segundo plano.
 */
export function collectVideoUrls(quality = '720p') {
  // Para cada video por defecto, resolvemos su archivo según la calidad, lo pasamos a URL absoluta,
  // quitamos nulos con `.filter(Boolean)` y eliminamos repetidos con `Set`.
  return [...new Set(DEFAULT_WIXARIKA_VIDEOS.map((v) => toAbsoluteUrl(resolveVideoSource(v, quality))).filter(Boolean))];
}

// ----------------------------------------------------------------------------
// 5. PRECARGA DE IMÁGENES (CACHÉ EN MEMORIA + COLA CONCURRENTE)
// ----------------------------------------------------------------------------

/**
 * Descarga una sola imagen y la guarda en el mapa `loadedImages`.
 * Devuelve una Promesa que resuelve al elemento `Image` (o `null` si falló,
 * sin rechazar la promesa para no detener el resto de la cola).
 */
export function preloadImage(url) {
  // Memoización: si esta URL ya se pidió o ya se cargó antes, devolvemos la misma Promesa
  // existente para no gastar ancho de banda descargándola de nuevo.
  if (loadedImages.has(url)) return loadedImages.get(url);

  // Creamos manualmente una Promesa porque el objeto `Image` del navegador funciona con eventos (`onload`/`onerror`).
  const promise = new Promise((resolve) => {
    // Creamos un nodo de imagen en memoria (no hace falta insertarlo en el DOM HTML).
    const img = new Image();
    // ¡DETALLE CLAVE DE THREE.JS!
    // Establecemos `crossOrigin = 'anonymous'` igual que `THREE.TextureLoader`.
    // Los navegadores separan la caché entre peticiones con CORS y sin CORS;
    // si no pusiéramos esto, Three.js volvería a descargar la imagen ignorando nuestra precarga.
    img.crossOrigin = 'anonymous'; // igual que THREE.TextureLoader, para reutilizar la misma caché
    // Le pedimos al navegador que decodifique los píxeles en un hilo secundario sin congelar la animación VR.
    img.decoding = 'async';
    // Cuando la imagen termina de bajar correctamente, resolvemos la promesa devolviendo el objeto `img`.
    img.onload = () => resolve(img);
    // Si ocurre un error de red o la imagen no existe (404):
    img.onerror = () => {
      // La borramos del Map para no dejar cacheado el fallo: así el panel podrá reintentarla después.
      loadedImages.delete(url); // se reintentará cuando el panel la pida
      // Resolvemos con `null` en vez de `reject` para que un solo archivo roto no aborte toda la precarga.
      resolve(null);
    };
    // Asignar `.src` es el disparador real que le ordena al navegador comenzar la descarga HTTP.
    // Se pone al final para asegurarnos de que `crossOrigin`, `onload` y `onerror` ya estén configurados.
    img.src = url;
  });

  // Guardamos la promesa de inmediato en el Map (antes de que termine) para deduplicar llamadas simultáneas.
  loadedImages.set(url, promise);
  // Devolvemos la promesa a quien la haya solicitado.
  return promise;
}

/**
 * Descarga una lista de imágenes usando un "pool de trabajadores" (worker pool)
 * limitado a `IMAGE_CONCURRENCY` descargas simultáneas.
 */
async function preloadImages(urls) {
  // Hacemos una copia superficial (`[...urls]`) para poder sacar elementos con `.shift()`
  // sin mutar el arreglo original que recibió la función.
  const queue = [...urls];

  // Definimos un "trabajador" asíncrono: mientras queden URLs en la cola, saca la primera
  // con `queue.shift()` y espera (`await`) a que termine de bajar antes de tomar la siguiente.
  const worker = async () => {
    while (queue.length) await preloadImage(queue.shift());
  };

  // Lanzamos tantos trabajadores en paralelo como el menor entre `IMAGE_CONCURRENCY` (4)
  // y el total de imágenes (por si solo hay 2 imágenes, no creamos trabajadores de sobra).
  // `Promise.all(...)` espera a que todos los trabajadores vacíen la cola por completo.
  await Promise.all(Array.from({ length: Math.min(IMAGE_CONCURRENCY, queue.length) }, worker));
}

// ----------------------------------------------------------------------------
// 6. PRECARGA DE VIDEOS EN SEGUNDO PLANO (CON RESPETO AL AHORRO DE DATOS)
// ----------------------------------------------------------------------------

// Función flecha de una línea que detecta si el usuario activó el modo "Ahorro de datos"
// en su celular o navegador. Usa `typeof navigator !== 'undefined'` por seguridad en entornos
// de servidor/tests y encadenamiento opcional (`?.`) porque no todos los navegadores exponen `navigator.connection`.
const saveDataEnabled = () =>
  typeof navigator !== 'undefined' && Boolean(navigator.connection?.saveData);

/**
 * Precarga los videos secuencialmente (uno detrás de otro, nunca todos a la vez)
 * para llenar la caché HTTP del navegador sin competir con la experiencia 3D.
 */
async function preloadVideos(urls) {
  // Usamos `for...of` (en lugar de `Promise.all`) para descargar un video completo antes de iniciar el siguiente.
  for (const url of urls) {
    try {
      // Pedimos el archivo con `priority: 'low'` (Fetch Priority API) para indicarle al navegador
      // que cualquier otra petición urgente del usuario tiene preferencia sobre este video.
      // Al consumirse la respuesta completa, queda guardada en la caché HTTP y el reproductor la reutiliza.
      const res = await fetch(url, { priority: 'low' });
      // Si el servidor respondió bien (HTTP 200-299) y el cuerpo soporta lectura en flujo (`ReadableStream`):
      if (res.ok && res.body?.getReader) {
        // Obtenemos un lector de fragmentos (`chunks`) para ir drenando el video trozo a trozo
        // sin acumular todo el archivo de decenas de MB en una variable de JavaScript (ahorra RAM).
        const reader = res.body.getReader();
        // Bucle infinito controlado (`for (;;)`): lee cada fragmento hasta que `done` sea `true`.
        for (;;) {
          // Leemos el siguiente trozo de bytes y solo nos interesa saber si ya terminó (`done`).
          const { done } = await reader.read();
          // Cuando `done` es `true`, ya se descargó el 100% del video a la caché del navegador; salimos del bucle.
          if (done) break;
        }
      }
    } catch {
      // Si el visitante se quedó sin internet o ocurrió un fallo temporal, lo ignoramos en silencio:
      // el reproductor de video intentará cargarlo normalmente cuando el usuario le dé Play.
    }
  }
}

// ----------------------------------------------------------------------------
// 7. PUNTO DE ENTRADA PRINCIPAL: ORQUESTADOR DE PRECARGA
// ----------------------------------------------------------------------------

/**
 * Inicia la precarga global del museo (una sola vez por sesión):
 *   Paso 1 -> Espera a que termine de bajar el modelo 3D principal del museo.
 *   Paso 2 -> Consulta los libros remotos para conocer sus portadas.
 *   Paso 3 -> Precarga todas las imágenes del museo (4 a la vez).
 *   Paso 4 -> Si el usuario no activó ahorro de datos, precarga los videos (1 a la vez).
 */
export function startAssetPreload() {
  // Cláusula de guarda: si ya se inició antes o estamos fuera de un navegador (SSR / tests Node), salimos.
  if (started || typeof window === 'undefined') return;
  // Marcamos la bandera como iniciada para evitar ejecuciones duplicadas (ej. React StrictMode).
  started = true;

  // IIFE asíncrona (Immediately Invoked Async Function Expression):
  // Se lanza "dispara y olvida" (fire-and-forget) en segundo plano para no bloquear el arranque de React.
  (async () => {
    // 1. Esperamos la descarga del modelo 3D del museo para no robarle ancho de banda al inicio.
    await startMuseumModelDownload();

    // 2. Intentamos traer el catálogo remoto de libros (para también precargar sus portadas).
    let remoteBooks = [];
    try {
      // Si `fetchRecommendedBooks()` devuelve un arreglo lo usamos; si devuelve falsy, usamos `[]`.
      remoteBooks = (await fetchRecommendedBooks()) || [];
    } catch {
      // Si falla la red o Supabase no responde, continuamos sin libros remotos sin romper la precarga.
      remoteBooks = [];
    }

    // 3. Recolectamos todas las URLs únicas de imágenes (incluyendo portadas remotas) y las precargamos.
    await preloadImages(collectImageUrls(remoteBooks));

    // 4. Solo si el usuario NO tiene activado el ahorro de datos, precargamos los videos en segundo plano.
    if (!saveDataEnabled()) await preloadVideos(collectVideoUrls());
  })();
}
