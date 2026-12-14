/**
 * ============================================================================
 * EPISODIO: Servicio de Streaming de Video y HTTP 206 (videoService.js)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vamos a explorar cómo BiblioVR maneja sus videos
 * culturales para que carguen rápido, se adapten a redes móviles lentas y
 * permitan adelantar o retroceder al instante sin descargar el video entero.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En una biblioteca pública o en el celular de un visitante, el internet puede
 * ser rápido (Wi-Fi) o muy lento (3G con ahorro de datos). Si enviáramos un
 * único archivo pesado sin control, el video tardaría demasiado o se congelaría.
 *
 * Este servicio concentra toda la lógica pura de video del museo:
 *   1. Define las calidades disponibles (`720p` HD y `480p` Ligero), sus
 *      etiquetas amigables y rutas por defecto.
 *   2. Formatea tiempos en segundos a cadenas legibles (`MM:SS` o `H:MM:SS`)
 *      para la barra de progreso del reproductor 3D.
 *   3. Detecta automáticamente la mejor calidad inicial según la red del usuario
 *      usando la Network Information API del navegador.
 *   4. Resuelve de forma segura qué URL de video reproducir con múltiples
 *      respaldos (fallbacks) si faltara alguna calidad.
 *   5. Verifica con una "sonda" diminuta de 1 KB (`Range: bytes=0-1023`) si el
 *      servidor soporta HTTP 206 Partial Content (streaming por rangos de bytes),
 *      calcula el tamaño total real del archivo en MB y cancela el flujo enseguida
 *      para no desperdiciar datos.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Constantes de metadatos y diseño de estructuras limpias para la interfaz.
 * - Aritmética de tiempo (`Math.floor`, operador módulo `%`) y relleno con ceros
 *   (`String.prototype.padStart`).
 * - Network Information API (`navigator.connection`: `saveData`, `effectiveType`, `downlink`).
 * - Expresiones regulares (`RegExp`) con grupos de captura para leer cabeceras HTTP
 *   como `Content-Range: bytes 0-1023/17502331`.
 * - Protocolo HTTP avanzado: petición `Range`, respuesta `206 Partial Content`,
 *   cabeceras `Accept-Ranges` y `Content-Length`, cancelación con `AbortSignal`
 *   y cierre temprano de `ReadableStream` (`response.body.cancel()`).
 * - Inyección de dependencias (`fetchImpl = globalThis.fetch`) para poder hacer
 *   pruebas unitarias rápidas sin conexión real a internet.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - `src/components/wixarika/WixarikaVRVideoPanel.jsx` usa `getDefaultVideoQuality`
 *   para elegir si arranca en 720p o 480p.
 * - `src/components/wixarika/WixarikaVRVideoPlayer.jsx` usa `resolveVideoSource`
 *   y `formatVideoTime` para reproducir el video en 3D y pintar el reloj `01:25 / 04:10`.
 * - `src/services/assetPreloader.js` importa `resolveVideoSource` para saber qué
 *   archivos `.mp4` precargar en segundo plano.
 * - Re-exportado en `src/services/index.js` y verificado a fondo en
 *   `src/services/videoService.test.js`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. CATÁLOGO DE CALIDADES Y FUENTES POR DEFECTO
// ----------------------------------------------------------------------------

// Lista ordenada de los identificadores de calidad admitidos por el reproductor.
export const VIDEO_QUALITIES = ['720p', '480p'];

// Metadatos descriptivos de cada calidad para mostrar etiquetas claras y entendibles
// en los botones 3D (pensados también para personas no técnicas / adultos mayores).
export const VIDEO_QUALITY_META = {
  '720p': {
    id: '720p',
    label: '720p HD',
    shortLabel: '720p',
    approxSize: '16.7 MB'
  },
  '480p': {
    id: '480p',
    label: '480p Ligero',
    shortLabel: '480p',
    approxSize: '8.4 MB'
  }
};

// Rutas locales de respaldo por si un objeto de video no trae sus propias URLs.
export const DEFAULT_VIDEO_SOURCES = {
  '720p': './videos/videoPrueba_720p.mp4',
  '480p': './videos/videoPrueba_480p.mp4'
};

// Imagen de portada (póster) por defecto que se muestra antes de reproducir el video.
export const DEFAULT_VIDEO_POSTER = './videos/videoPrueba_poster.jpg';

// ----------------------------------------------------------------------------
// 2. FORMATEO DE TIEMPO PARA EL REPRODUCTOR (SEGUNDOS -> "MM:SS" / "H:MM:SS")
// ----------------------------------------------------------------------------

/**
 * Formatea segundos numéricos en una cadena legible `MM:SS` (o `H:MM:SS` si excede 1 hora).
 * Ejemplo: `125` -> `'02:05'`, `3665` -> `'1:01:05'`, `NaN` -> `'00:00'`.
 *
 * @param {number} seconds - Cantidad de segundos (puede venir con decimales desde `<video>.currentTime`).
 * @returns {string} Cadena lista para pintarse en pantalla.
 */
export function formatVideoTime(seconds) {
  // Validación defensiva: si llega `NaN`, `Infinity`, `undefined` o un número negativo, devolvemos `'00:00'`.
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  // Descartamos los decimales redondeando hacia abajo para trabajar con segundos enteros.
  const totalSeconds = Math.floor(seconds);
  // 1 hora = 3600 segundos -> cuántas horas completas caben.
  const hours = Math.floor(totalSeconds / 3600);
  // El resto después de quitar las horas (`totalSeconds % 3600`) dividido entre 60 nos da los minutos (0..59).
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  // El resto al dividir entre 60 nos da los segundos sobrantes (0..59).
  const secs = totalSeconds % 60;

  // Pequeña función auxiliar: convierte un número a texto y le antepone un `'0'` si tiene solo 1 dígito (ej. `5` -> `'05'`).
  const pad = (val) => String(val).padStart(2, '0');
  // Si el video dura 1 hora o más, incluimos el prefijo de horas (`H:MM:SS`).
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(secs)}`;
  }
  // Para videos menores a 1 hora (lo habitual en el museo), devolvemos el formato compacto `MM:SS`.
  return `${pad(minutes)}:${pad(secs)}`;
}

// ----------------------------------------------------------------------------
// 3. ADAPTACIÓN INTELIGENTE A LA VELOCIDAD DE RED
// ----------------------------------------------------------------------------

/**
 * Selecciona la calidad inicial recomendada (`'720p'` o `'480p'`)
 * según la Network Information API (modo ahorro de datos o red móvil lenta).
 *
 * Nota de diseño: aceptamos `nav` como parámetro opcional (por defecto el `navigator` global)
 * para que las pruebas unitarias puedan simular redes 2G, 3G o Wi-Fi fácilmente sin tocar el navegador real.
 *
 * @param {Navigator|null} nav
 * @returns {'720p'|'480p'}
 */
export function getDefaultVideoQuality(nav = typeof navigator !== 'undefined' ? navigator : null) {
  // Algunos navegadores usaron prefijos experimentales (`mozConnection`, `webkitConnection`); revisamos los tres.
  const conn = nav?.connection || nav?.mozConnection || nav?.webkitConnection;
  // Si el navegador no expone información de red (como Safari/Firefox de escritorio), asumimos buena conexión: `'720p'`.
  if (!conn) return '720p';

  // Regla 1: si el usuario activó explícitamente "Ahorro de datos", respetamos su preferencia con `'480p'`.
  if (conn.saveData === true) return '480p';
  // Regla 2: si el tipo efectivo de red móvil es lento (2G o 3G), bajamos a `'480p'` para evitar pausas.
  if (['slow-2g', '2g', '3g'].includes(conn.effectiveType)) return '480p';
  // Regla 3: si el ancho de banda estimado (`downlink`, en Mbps) es positivo pero menor a 2.5 Mbps, elegimos `'480p'`.
  if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 2.5) {
    return '480p';
  }
  // En cualquier otro caso (4G rápido, Wi-Fi, fibra), ofrecemos la mejor calidad: `'720p'`.
  return '720p';
}

// ----------------------------------------------------------------------------
// 4. RESOLUCIÓN SEGURA DE LA URL DEL VIDEO
// ----------------------------------------------------------------------------

/**
 * Resuelve la URL de stream para un objeto `video` y una `quality` dados,
 * cayendo ordenadamente en alternativas de respaldo si faltara alguna propiedad.
 *
 * @param {Object} video - Objeto del catálogo de videos (puede tener `sources['720p']`, `sources['480p']` o `src`).
 * @param {'720p'|'480p'} quality - Calidad deseada.
 * @returns {string} URL final lista para pasársela al elemento `<video>`.
 */
export function resolveVideoSource(video, quality = '720p') {
  // Saneamos la calidad solicitada: si alguien pasa un texto desconocido (ej. `'4k'`), usamos `'720p'`.
  const safeQuality = VIDEO_QUALITIES.includes(quality) ? quality : '720p';
  // Cadena de prioridad con operador OR (`||`) y encadenamiento opcional (`?.`):
  return (
    // 1. La calidad exacta pedida dentro de `video.sources`.
    video?.sources?.[safeQuality] ||
    // 2. Si no existía, intentamos con `'720p'` del mismo video.
    video?.sources?.['720p'] ||
    // 3. Si tampoco, probamos `'480p'` del mismo video.
    video?.sources?.['480p'] ||
    // 4. Compatibilidad con objetos simples que solo definen `video.src`.
    video?.src ||
    // 5. Último salvavidas: el video de prueba por defecto en la calidad saneada.
    DEFAULT_VIDEO_SOURCES[safeQuality]
  );
}

// ----------------------------------------------------------------------------
// 5. PARSEO DE CABECERAS HTTP Y FORMATEO DE TAMAÑO EN MEGABYTES
// ----------------------------------------------------------------------------

/**
 * Extrae el tamaño total en bytes de una cabecera HTTP `Content-Range`.
 * Por ejemplo, de `"bytes 0-1023/17502331"` extrae el número `17502331`.
 *
 * @param {string|null|undefined} contentRange
 * @returns {number|null} Total de bytes o `null` si la cabecera no tiene el formato esperado.
 */
export function parseContentRangeTotal(contentRange) {
  // Si no recibimos texto válido, devolvemos `null` de inmediato.
  if (!contentRange || typeof contentRange !== 'string') return null;
  // Expresión regular explicada paso a paso:
  // - `bytes\s+` : la palabra "bytes" seguida de uno o más espacios.
  // - `\d+-\d+`  : el rango devuelto, ej. "0-1023" (dígitos, guion, dígitos).
  // - `\/(\d+)`  : una barra `/` seguida del tamaño total capturado entre paréntesis `match[1]`.
  // - bandera `i`: insensible a mayúsculas/minúsculas.
  const match = contentRange.match(/bytes\s+\d+-\d+\/(\d+)/i);
  // Si no coincidió con el patrón (por ejemplo, `"bytes 0-1023/*"` con tamaño desconocido), devolvemos `null`.
  if (!match) return null;
  // Convertimos el texto capturado (`match[1]`) a número.
  const parsed = Number(match[1]);
  // Solo aceptamos números finitos y estrictamente mayores que cero.
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Formatea un tamaño en bytes a megabytes legibles con un decimal (ej. `"16.7 MB"`).
 *
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytesMB(bytes) {
  // Protección contra valores inválidos, cero o negativos.
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.0 MB';
  // 1 Megabyte (binario / MiB) = 1024 * 1024 = 1,048,576 bytes. `.toFixed(1)` redondea a 1 decimal.
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ----------------------------------------------------------------------------
// 6. SONDA DE SOPORTE HTTP 206 PARTIAL CONTENT (BYTE-RANGE STREAMING)
// ----------------------------------------------------------------------------

/**
 * Verifica mediante una petición súper ligera de 1 KB (`Range: bytes=0-1023`) si el
 * servidor soporta streaming HTTP 206 Partial Content.
 *
 * ¿POR QUÉ IMPORTA HTTP 206?
 * Cuando un servidor soporta `206 Partial Content`, el navegador puede empezar a
 * reproducir el video de inmediato y saltar a cualquier minuto (seek) pidiendo solo
 * ese bloque de bytes, sin esperar a descargar los 16 MB completos.
 *
 * @param {string} url - URL del archivo de video a comprobar.
 * @param {Object} [options] - Opciones avanzadas (útiles para cancelación y tests).
 * @param {AbortSignal} [options.signal] - Señal de `AbortController` para cancelar la sonda si el componente se desmonta.
 * @param {Function} [options.fetchImpl] - Implementación de `fetch` inyectable (por defecto `globalThis.fetch`).
 * @param {number} [options.rangeEnd=1023] - Último byte a pedir (0..1023 = exactamente 1024 bytes = 1 KB).
 * @returns {Promise<{
 *   url: string,
 *   status: number,
 *   supported: boolean,
 *   partialContent: boolean,
 *   acceptRanges: string|null,
 *   contentRange: string|null,
 *   totalBytes: number|null,
 *   sizeLabel: string|null,
 *   aborted?: boolean,
 *   error?: string
 * }>}
 */
export async function probeHttpRangeSupport(
  url,
  { signal, fetchImpl = globalThis.fetch, rangeEnd = 1023 } = {}
) {
  // Cláusula de guarda: si falta la URL o el entorno no tiene `fetch`, devolvemos un informe controlado sin lanzar excepción.
  if (!url || typeof fetchImpl !== 'function') {
    return {
      url: url || '',
      status: 0,
      supported: false,
      partialContent: false,
      acceptRanges: null,
      contentRange: null,
      totalBytes: null,
      sizeLabel: null,
      error: 'Fetch API unavailable'
    };
  }

  try {
    // Lanzamos una petición GET pidiendo únicamente los primeros `rangeEnd + 1` bytes (1 KB por defecto).
    // También pasamos `signal` para que pueda cancelarse al instante si el usuario cambia de video o cierra el panel.
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Range: `bytes=0-${rangeEnd}`
      },
      signal
    });

    // Cancelar el resto del stream inmediatamente para no descargar más allá de la sonda
    // (especialmente importante si un servidor ignoró `Range` y devolvió `200 OK` con todo el video).
    try {
      await response.body?.cancel?.();
    } catch (_cancelErr) {
      // Ignorar si el cuerpo ya cerró o el entorno no permite cancelar el stream.
    }

    // Leemos las cabeceras HTTP clave de la respuesta (usando `?.` para tolerar mocks simples en tests):
    // - `accept-ranges`: suele ser `'bytes'` cuando el servidor anuncia soporte de rangos.
    const acceptRanges = response.headers?.get?.('accept-ranges') || null;
    // - `content-range`: en un HTTP 206 trae algo como `'bytes 0-1023/17502331'`.
    const contentRange = response.headers?.get?.('content-range') || null;
    // - `content-length`: en un HTTP 200 indica el peso total del archivo en bytes.
    const contentLength = response.headers?.get?.('content-length') || null;

    // `206` es el código oficial HTTP "Partial Content" (el servidor nos devolvió solo el rango pedido).
    const partialContent = response.status === 206;
    // Consideramos soportado el streaming por rangos si respondió 206 o si anuncia `Accept-Ranges: bytes`.
    const supported =
      partialContent || (acceptRanges ? acceptRanges.toLowerCase().includes('bytes') : false);

    // Convertimos `contentLength` a número si venía presente.
    const parsedLength = contentLength ? Number(contentLength) : null;
    // Calculamos el tamaño total del video:
    // 1. Primero intentamos extraerlo de `Content-Range` (caso HTTP 206).
    // 2. Si no hubo `Content-Range` pero respondió `200 OK` con un `Content-Length` válido, usamos ese valor.
    //    (Nota: en un 206 NO usamos `Content-Length` como tamaño total porque ahí vale solo 1024 bytes).
    const totalBytes =
      parseContentRangeTotal(contentRange) ||
      (response.status === 200 && Number.isFinite(parsedLength) && parsedLength > 0
        ? parsedLength
        : null);

    // Devolvemos el diagnóstico estructurado con todas las métricas listas para la UI o depuración.
    return {
      url,
      status: response.status,
      supported,
      partialContent,
      acceptRanges,
      contentRange,
      totalBytes,
      // Si pudimos determinar el peso total, adjuntamos la etiqueta legible (ej. `'16.7 MB'`).
      sizeLabel: totalBytes ? formatBytesMB(totalBytes) : null
    };
  } catch (err) {
    // Caso especial: si la petición falló porque nosotros mismos la abortamos con `AbortController`,
    // lo señalamos con `aborted: true` para que la UI no lo trate como un error de red.
    if (err?.name === 'AbortError') {
      return {
        url,
        status: 0,
        supported: false,
        partialContent: false,
        acceptRanges: null,
        contentRange: null,
        totalBytes: null,
        sizeLabel: null,
        aborted: true
      };
    }

    // Cualquier otro fallo (sin internet, bloqueo CORS, timeout, etc.) se devuelve en un objeto uniforme.
    return {
      url,
      status: 0,
      supported: false,
      partialContent: false,
      acceptRanges: null,
      contentRange: null,
      totalBytes: null,
      sizeLabel: null,
      error: err?.message || 'Network error'
    };
  }
}
