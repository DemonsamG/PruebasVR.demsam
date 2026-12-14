/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Pruebas de Descarga por Streaming del Modelo 3D (.glb)
 * Archivo: src/services/museumModelLoader.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vas a ver uno de los patrones más elegantes del
 * testing en JavaScript moderno: cómo simular una descarga de red por trozos
 * (`ReadableStream`) y la creación de URLs `blob:` sin descargar ni un solo
 * byte real de internet.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * El modelo 3D del Museo Virtual Wixárika (`museo_wixarika_v16.glb`) pesa
 * varios megabytes. Para mostrar una barra de carga real y no descargarlo dos
 * veces si varios componentes lo piden al mismo tiempo, `museumModelLoader.js`
 * descarga el archivo usando `fetch` + streaming y lo convierte en un `Blob` local.
 * Este archivo prueba dos escenarios críticos:
 *   1. Camino feliz + deduplicación: si llamas dos veces seguidas a
 *      `startMuseumModelDownload()`, ambas llamadas reciben EXACTAMENTE la misma
 *      Promesa, `fetch` se dispara UNA sola vez, lee los trozos de bytes y al
 *      terminar entrega una URL local (`blob:museo`).
 *   2. Plan de respaldo (fallback): si el servidor responde con error (ej. 503),
 *      el cargador no deja al usuario bloqueado, sino que entrega la URL original
 *      (`MUSEUM_MODEL_URL`) para que Three.js intente cargarlo directamente.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Simulación de `ReadableStream` (`getReader().read()`): cómo entregar bloques
 *   binarios (`Uint8Array`) uno tras otro hasta devolver `{ done: true }`.
 * - Mocking de APIs globales (`globalThis.fetch` y `URL.createObjectURL`) y su
 *   restauración obligatoria en `afterEach` para mantener aisladas las pruebas.
 * - Comparación por referencia (`.toBe(p2)`): verificar que dos variables apuntan
 *   literalmente al MISMO objeto Promesa en memoria (patrón Singleton/in-flight).
 * - `.resolves.toBe(...)`: aserción de Vitest para validar el valor final al que
 *   se resuelve una Promesa.
 * - Función de reseteo exclusivo para tests (`__resetMuseumModelLoader()`).
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba directamente `src/services/museumModelLoader.js`.
 * - Asegura la fiabilidad de la pantalla de carga inicial (`useMuseumModelProgress`)
 *   y del modelo 3D cargado con `<Suspense>` y `useGLTF` en la escena del museo.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Vitest y funciones del cargador del modelo 3D
// ----------------------------------------------------------------------------

// Importamos las utilidades de Vitest, incluyendo `beforeEach` (se ejecuta antes
// de cada test) y `afterEach` (se ejecuta después de cada test para limpiar).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Importamos del servicio `museumModelLoader.js`:
// - `startMuseumModelDownload`: inicia (o reutiliza) la descarga del archivo `.glb`.
// - `MUSEUM_MODEL_URL`: ruta pública del modelo 3D con versión de caché (`?v=...`).
// - `__resetMuseumModelLoader`: función auxiliar para reiniciar el estado interno
//   singleton entre prueba y prueba.
import { startMuseumModelDownload, MUSEUM_MODEL_URL, __resetMuseumModelLoader } from './museumModelLoader.js';

// ----------------------------------------------------------------------------
// 2. FUNCIÓN AUXILIAR DE PRUEBA: Simulador de ReadableStream (flujo de bytes)
// ----------------------------------------------------------------------------

// `streamOf` recibe un arreglo de fragmentos binarios (`parts`, ej. varios `Uint8Array`)
// y fabrica un objeto que imita el `res.body` de `fetch` (un `ReadableStream`).
const streamOf = (parts) => {
  // Índice que recuerda qué fragmento toca entregar en la siguiente lectura.
  let i = 0;
  return {
    // El cargador llama a `res.body.getReader()` para obtener el lector del stream.
    getReader: () => ({
      // Cada llamada a `read()` es asíncrona y devuelve:
      // - `{ done: false, value: parts[i++] }` mientras queden trozos por leer.
      // - `{ done: true }` cuando ya se entregaron todos los trozos (fin de descarga).
      read: async () => (i < parts.length ? { done: false, value: parts[i++] } : { done: true })
    })
  };
};

// ----------------------------------------------------------------------------
// 3. SUITE DE PRUEBAS: Descarga del modelo 3D con seguimiento de avance
// ----------------------------------------------------------------------------

describe('Descarga del modelo 3D con avance', () => {
  // Guardamos las implementaciones REALES de `fetch` y `URL.createObjectURL`
  // antes de reemplazarlas con mocks, para poder devolverlas intactas en `afterEach`.
  const realFetch = globalThis.fetch;
  const realCreate = URL.createObjectURL;

  // Antes de cada prueba:
  beforeEach(() => {
    // Reiniciamos el estado interno del módulo (caché de promesa y URL resuelta).
    __resetMuseumModelLoader();
    // Reemplazamos `URL.createObjectURL` por un mock que siempre devuelve `'blob:museo'`.
    URL.createObjectURL = vi.fn(() => 'blob:museo');
  });

  // Después de cada prueba:
  afterEach(() => {
    // Restauramos el `fetch` y el `URL.createObjectURL` originales del entorno.
    globalThis.fetch = realFetch;
    URL.createObjectURL = realCreate;
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1: Descarga única (deduplicación), lectura de bytes y entrega de Blob URL
  // --------------------------------------------------------------------------
  it('descarga una sola vez, mide los bytes y entrega una URL local', async () => {
    // Simulamos un archivo de 1000 bytes partido en dos fragmentos: 400 B + 600 B.
    const parts = [new Uint8Array(400), new Uint8Array(600)];

    // Simulamos `fetch` para que responda con éxito (`ok: true`), cabecera
    // `Content-Length` de `'1000'` y nuestro stream falso con los dos fragmentos.
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      headers: { get: () => '1000' },
      body: streamOf(parts)
    }));

    // Llamamos DOS veces seguidas a `startMuseumModelDownload()` como ocurriría si
    // dos partes de la app (prefetch y escena 3D) pidieran el modelo al mismo tiempo.
    const p1 = startMuseumModelDownload();
    const p2 = startMuseumModelDownload();

    // Comprobamos que `p1` y `p2` son exactamente la MISMA instancia de Promesa
    // (evitando descargar el archivo gigante por duplicado).
    expect(p1).toBe(p2);

    // Esperamos a que la Promesa se resuelva y verificamos que entregue nuestra URL blob.
    await expect(p1).resolves.toBe('blob:museo');

    // Confirmamos que `fetch` fue llamado estrictamente 1 vez (y no 2).
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    // Confirmamos que descargó la URL oficial del modelo 3D del museo.
    expect(globalThis.fetch).toHaveBeenCalledWith(MUSEUM_MODEL_URL);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Fallback seguro cuando la descarga falla (ej. error HTTP 503)
  // --------------------------------------------------------------------------
  it('si la descarga falla, usa la URL original del modelo', async () => {
    // Simulamos que el servidor responde con fallo HTTP 503 (Servicio no disponible).
    globalThis.fetch = vi.fn(async () => ({ ok: false, status: 503, headers: { get: () => null } }));

    // En lugar de rechazar la promesa y romper la escena 3D, el servicio debe
    // resolverse devolviendo `MUSEUM_MODEL_URL` como respaldo automático.
    await expect(startMuseumModelDownload()).resolves.toBe(MUSEUM_MODEL_URL);
  });
});
