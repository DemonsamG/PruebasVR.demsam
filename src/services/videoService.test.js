/**
 * ============================================================================
 * EPISODIO: Pruebas Unitarias del Servicio de Streaming de Video (videoService.test.js)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vamos a ver cómo protegemos con pruebas automatizadas
 * todo el motor de streaming de video de BiblioVR para que nunca falle cuando
 * un visitante vea un documental o video cultural en la biblioteca.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En lugar de abrir el navegador cada vez y probar a mano si el reloj marca bien
 * `03:22`, si una red 3G baja automáticamente a `480p` o si el servidor responde
 * `HTTP 206 Partial Content`, este archivo ejecuta todas esas comprobaciones en
 * milisegundos con Vitest cada vez que corremos `npm test`.
 *
 * Aquí verificamos 5 áreas críticas de `videoService.js`:
 *   1. `formatVideoTime`: que cualquier cantidad de segundos (incluso `0`,
 *      negativos o `NaN`) se convierta en `MM:SS` o `H:MM:SS` sin romper la UI.
 *   2. `getDefaultVideoQuality`: que redes lentas (`2g`, `3g`, `downlink < 2.5`)
 *      o con modo ahorro de datos (`saveData: true`) elijan `480p`, y el resto `720p`.
 *   3. `resolveVideoSource` y constantes: que siempre devuelva una ruta `.mp4`
 *      válida con respaldos (fallbacks) seguros aunque falte información.
 *   4. `parseContentRangeTotal` y `formatBytesMB`: que lea el tamaño real desde
 *      la cabecera HTTP `Content-Range` y lo convierta a megabytes legibles.
 *   5. `probeHttpRangeSupport`: que la sonda de 1 KB (`Range: bytes=0-1023`)
 *      detecte servidores con `206 Partial Content`, soporte servidores `200 OK`,
 *      cancele el stream para no gastar datos y maneje cancelaciones `AbortError`.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Estructura de pruebas en Vitest: `describe` (agrupar), `it` (caso individual)
 *   y `expect` (afirmación/aserción que debe cumplirse).
 * - Matchers de Vitest: `.toBe()` (igualdad estricta), `.toEqual()` (igualdad
 *   profunda de arreglos/objetos), `.toBeNull()`, `.toHaveBeenCalledWith()` y
 *   `.toHaveBeenCalledTimes()`.
 * - Mocking y espías con `vi.fn()`, `.mockResolvedValue()` y `.mockRejectedValue()`
 *   para simular `fetch` y respuestas HTTP sin depender de internet real.
 * - Pruebas asíncronas con `async / await` para funciones que devuelven Promesas.
 * - Inyección de dependencias (`fetchImpl: mockFetch`): el truco profesional
 *   para probar código de red de forma 100% rápida y determinista.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba directamente las funciones exportadas por `src/services/videoService.js`,
 *   que a su vez alimentan a `WixarikaVRVideoPanel.jsx`, `WixarikaVRVideoPlayer.jsx`
 *   y `src/services/assetPreloader.js`.
 * - Se ejecuta automáticamente al correr `npm test` antes de subir cambios.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES DE VITEST Y DEL SERVICIO A PROBAR
// ----------------------------------------------------------------------------

// Importamos las herramientas principales de Vitest (nuestro framework de testing):
// - `describe`: agrupa pruebas relacionadas en bloques ordenados (como capítulos).
// - `it`: define un caso de prueba específico ("debería hacer tal cosa").
// - `expect`: nos permite comprobar si el resultado real coincide con lo esperado.
// - `vi`: utilidad para crear funciones falsas (mocks/espías) y simular `fetch`.
import { describe, it, expect, vi } from 'vitest';

// Importamos todas las constantes y funciones puras que queremos verificar desde `videoService.js`.
import {
  VIDEO_QUALITIES,
  DEFAULT_VIDEO_SOURCES,
  DEFAULT_VIDEO_POSTER,
  formatVideoTime,
  getDefaultVideoQuality,
  resolveVideoSource,
  parseContentRangeTotal,
  formatBytesMB,
  probeHttpRangeSupport
} from './videoService.js';

// ----------------------------------------------------------------------------
// 2. SUITE PRINCIPAL: SERVICIO DE STREAMING DE VIDEO
// ----------------------------------------------------------------------------

// `describe` abre la suite principal que envuelve todos los bloques de pruebas de este archivo.
describe('Video Streaming Service (720p/480p + HTTP Range)', () => {
  // --------------------------------------------------------------------------
  // 2.1 PRUEBAS DE `formatVideoTime` (Reloj del reproductor: segundos -> MM:SS)
  // --------------------------------------------------------------------------
  describe('formatVideoTime', () => {
    // Verificamos que la función convierta segundos a formato humano de manera segura.
    it('formats seconds safely into MM:SS or H:MM:SS', () => {
      // Caso base: 0 segundos debe mostrarse como '00:00'.
      expect(formatVideoTime(0)).toBe('00:00');
      // Caso defensivo: un tiempo negativo nunca debe mostrar signos raros; cae a '00:00'.
      expect(formatVideoTime(-5)).toBe('00:00');
      // Caso defensivo: si el elemento `<video>` aún no carga duración (`NaN`), devuelve '00:00'.
      expect(formatVideoTime(Number.NaN)).toBe('00:00');
      // 65 segundos = 1 minuto y 5 segundos -> debe rellenar con cero a la izquierda: '01:05'.
      expect(formatVideoTime(65)).toBe('01:05');
      // 202 segundos = 3 minutos y 22 segundos -> '03:22'.
      expect(formatVideoTime(202)).toBe('03:22');
      // 3661 segundos = 1 hora (3600s) + 1 minuto (60s) + 1 segundo -> activa formato 'H:MM:SS' ('1:01:01').
      expect(formatVideoTime(3661)).toBe('1:01:01');
    });
  });

  // --------------------------------------------------------------------------
  // 2.2 PRUEBAS DE `getDefaultVideoQuality` (Adaptación automática a la red)
  // --------------------------------------------------------------------------
  describe('getDefaultVideoQuality', () => {
    // Escenario A: redes lentas o usuarios con "Ahorro de datos" activado -> deben recibir 480p.
    it('selects 480p when Save-Data or slow mobile networks are reported', () => {
      // Aunque esté en 4G, si el usuario activó `saveData: true` respetamos su ahorro con '480p'.
      expect(getDefaultVideoQuality({ connection: { saveData: true, effectiveType: '4g' } })).toBe('480p');
      // En red móvil 3G, bajamos a '480p' para evitar que el video se trabe cargando.
      expect(getDefaultVideoQuality({ connection: { saveData: false, effectiveType: '3g' } })).toBe('480p');
      // En red 2G (muy lenta), también elegimos la versión ligera '480p'.
      expect(getDefaultVideoQuality({ connection: { saveData: false, effectiveType: '2g' } })).toBe('480p');
      // Incluso reportando 4G, si la velocidad real (`downlink`) es menor a 2.5 Mbps (1.8 Mbps), baja a '480p'.
      expect(getDefaultVideoQuality({ connection: { saveData: false, effectiveType: '4g', downlink: 1.8 } })).toBe('480p');
    });

    // Escenario B: redes rápidas o navegadores que no exponen `navigator.connection` -> 720p por defecto.
    it('defaults to 720p on fast or unknown connections', () => {
      // Red 4G saludable con 10 Mbps de bajada -> ofrece calidad HD '720p'.
      expect(getDefaultVideoQuality({ connection: { saveData: false, effectiveType: '4g', downlink: 10 } })).toBe('720p');
      // Si `navigator` es `null` (por ejemplo en un entorno sin navegador), no falla y elige '720p'.
      expect(getDefaultVideoQuality(null)).toBe('720p');
      // Si el navegador no soporta la Network Information API (`{}` sin `.connection`), elige '720p'.
      expect(getDefaultVideoQuality({})).toBe('720p');
    });
  });

  // --------------------------------------------------------------------------
  // 2.3 PRUEBAS DE `resolveVideoSource` Y CONSTANTES DE CALIDAD
  // --------------------------------------------------------------------------
  describe('resolveVideoSource & quality constants', () => {
    // Verificamos las constantes exportadas y la resolución de URLs con respaldos.
    it('resolves 720p and 480p sources accurately with safe fallbacks', () => {
      // Usamos `.toEqual()` (y no `.toBe()`) porque comparamos el contenido de un arreglo nuevo.
      expect(VIDEO_QUALITIES).toEqual(['720p', '480p']);
      // Confirmamos la ruta esperada de la imagen de portada (póster) por defecto.
      expect(DEFAULT_VIDEO_POSTER).toBe('./videos/videoPrueba_poster.jpg');

      // Creamos un objeto de video de prueba (mock) con sus dos calidades definidas.
      const mockVideo = {
        sources: {
          '720p': './videos/videoPrueba_720p.mp4',
          '480p': './videos/videoPrueba_480p.mp4'
        }
      };

      // Pedir '720p' devuelve la ruta 720p correspondiente.
      expect(resolveVideoSource(mockVideo, '720p')).toBe(DEFAULT_VIDEO_SOURCES['720p']);
      // Pedir '480p' devuelve la ruta 480p correspondiente.
      expect(resolveVideoSource(mockVideo, '480p')).toBe(DEFAULT_VIDEO_SOURCES['480p']);
      // Si alguien pasa una calidad inexistente ('invalid'), la función sanea y cae a '720p'.
      expect(resolveVideoSource(mockVideo, 'invalid')).toBe(DEFAULT_VIDEO_SOURCES['720p']);
      // Si el objeto de video viene vacío (`{}`), cae a la fuente por defecto en la calidad pedida ('480p').
      expect(resolveVideoSource({}, '480p')).toBe(DEFAULT_VIDEO_SOURCES['480p']);
    });
  });

  // --------------------------------------------------------------------------
  // 2.4 PRUEBAS DE PARSEO `Content-Range` Y FORMATEO EN MEGABYTES
  // --------------------------------------------------------------------------
  describe('Content-Range & byte formatting helpers', () => {
    // Probamos la extracción del peso total desde la cabecera HTTP `Content-Range`.
    it('parses HTTP Content-Range total bytes cleanly', () => {
      // De 'bytes 0-1023/17502331' debe extraer el número total tras la barra: 17502331 bytes.
      expect(parseContentRangeTotal('bytes 0-1023/17502331')).toBe(17502331);
      // Funciona también con otros rangos intermedios como '1024-2047' -> 8797062 bytes.
      expect(parseContentRangeTotal('bytes 1024-2047/8797062')).toBe(8797062);
      // Si el servidor responde con asteriscos ('bytes */*'), el tamaño es desconocido -> `null`.
      expect(parseContentRangeTotal('bytes */*')).toBeNull();
      // Si la cabecera no existe (`null`), debe devolver `null` sin lanzar error.
      expect(parseContentRangeTotal(null)).toBeNull();
    });

    // Probamos la conversión de bytes a una etiqueta humana en MB con 1 decimal.
    it('formats byte counts in megabytes', () => {
      // 17,502,331 / (1024 * 1024) ≈ 16.69 -> redondeado a 1 decimal: '16.7 MB' (video 720p).
      expect(formatBytesMB(17502331)).toBe('16.7 MB');
      // 8,797,062 / (1024 * 1024) ≈ 8.39 -> redondeado a 1 decimal: '8.4 MB' (video 480p).
      expect(formatBytesMB(8797062)).toBe('8.4 MB');
      // Cero bytes se formatea limpiamente como '0.0 MB'.
      expect(formatBytesMB(0)).toBe('0.0 MB');
    });
  });

  // --------------------------------------------------------------------------
  // 2.5 PRUEBAS DE `probeHttpRangeSupport` (Sonda HTTP 206 de 1 KB)
  // --------------------------------------------------------------------------
  describe('probeHttpRangeSupport', () => {
    // Caso ideal: el servidor soporta streaming por rangos y responde HTTP 206 Partial Content.
    // Fíjate que esta prueba es `async` porque `probeHttpRangeSupport` devuelve una Promesa.
    it('detects HTTP 206 Partial Content with Content-Range metadata using a 1KB GET Range probe', async () => {
      // Creamos un "espía" (`vi.fn()`) para vigilar que el cuerpo del stream se cancele enseguida
      // y no siga descargando el archivo completo en segundo plano.
      const cancelSpy = vi.fn().mockResolvedValue(undefined);

      // Simulamos la función `fetch` devolviendo una Promesa resuelta con una respuesta HTTP 206 falsa.
      const mockFetch = vi.fn().mockResolvedValue({
        // Código HTTP 206 = Partial Content (el servidor sí entendió la cabecera `Range`).
        status: 206,
        // Simulamos el objeto `Headers` con su método `.get(key)` insensible a mayúsculas.
        headers: {
          get: (key) => {
            const k = key.toLowerCase();
            if (k === 'accept-ranges') return 'bytes';
            if (k === 'content-range') return 'bytes 0-1023/17502331';
            if (k === 'content-length') return '1024';
            return null;
          }
        },
        // Adjuntamos el `body` falso con nuestro espía `cancelSpy`.
        body: { cancel: cancelSpy }
      });

      // Ejecutamos la sonda inyectando `mockFetch` en lugar del `fetch` real del navegador.
      const result = await probeHttpRangeSupport('./videos/videoPrueba_720p.mp4', {
        fetchImpl: mockFetch
      });

      // Comprobamos que `fetch` fue invocado exactamente con GET y la cabecera `Range: bytes=0-1023` (1 KB).
      expect(mockFetch).toHaveBeenCalledWith('./videos/videoPrueba_720p.mp4', {
        method: 'GET',
        headers: { Range: 'bytes=0-1023' },
        signal: undefined
      });
      // Verificamos que `response.body.cancel()` se llamó exactamente 1 vez para ahorrar ancho de banda.
      expect(cancelSpy).toHaveBeenCalledTimes(1);
      // Confirmamos cada campo del diagnóstico devuelto por la sonda:
      expect(result.status).toBe(206);
      expect(result.supported).toBe(true);
      expect(result.partialContent).toBe(true);
      expect(result.totalBytes).toBe(17502331);
      expect(result.sizeLabel).toBe('16.7 MB');
    });

    // Caso alternativo: un servidor antiguo ignora `Range` y responde `200 OK` normal.
    it('handles HTTP 200 servers without 206 Partial Content gracefully', async () => {
      // Simulamos un servidor que devuelve 200 y solo informa `content-length` (sin `content-range`).
      const mockFetch = vi.fn().mockResolvedValue({
        status: 200,
        headers: {
          get: (key) => (key.toLowerCase() === 'content-length' ? '8797062' : null)
        },
        body: { cancel: vi.fn() }
      });

      // Ejecutamos la sonda contra la URL del video 480p usando el mock.
      const result = await probeHttpRangeSupport('./videos/videoPrueba_480p.mp4', {
        fetchImpl: mockFetch
      });

      // Debe reportar correctamente que el estado fue 200 y que NO hay soporte 206...
      expect(result.status).toBe(200);
      expect(result.supported).toBe(false);
      expect(result.partialContent).toBe(false);
      // ...pero aun así aprovecha `content-length` para calcular la etiqueta legible '8.4 MB'.
      expect(result.sizeLabel).toBe('8.4 MB');
    });

    // Caso de cancelación: el usuario cerró el panel de video mientras la sonda estaba en vuelo.
    it('returns aborted flag cleanly when request is cancelled', async () => {
      // Creamos un error idéntico al que lanza el navegador cuando se dispara `AbortController.abort()`.
      const abortErr = new Error('The operation was aborted.');
      abortErr.name = 'AbortError';
      // Hacemos que `mockFetch` rechace la Promesa con ese `AbortError`.
      const mockFetch = vi.fn().mockRejectedValue(abortErr);

      // Ejecutamos la sonda esperando que capture la excepción y no rompa la app.
      const result = await probeHttpRangeSupport('./videos/videoPrueba_720p.mp4', {
        fetchImpl: mockFetch
      });

      // Confirmamos que marca `aborted: true` y `supported: false` en lugar de lanzar un crash.
      expect(result.aborted).toBe(true);
      expect(result.supported).toBe(false);
    });
  });
});
