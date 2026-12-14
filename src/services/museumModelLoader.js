/*
 * ============================================================================
 * 🎬 EPISODIO: Descarga con progreso real del museo 3D — src/services/museumModelLoader.js
 * ============================================================================
 *
 * ¡Hola! Este episodio es oro puro de ingeniería frontend con React + Three.js.
 * Aquí vas a aprender cómo descargar un modelo 3D pesado (~16 MB en formato `.glb`),
 * mostrar una barra de progreso REAL byte por byte, e integrarlo de forma limpia
 * con `<Suspense>` y `useSyncExternalStore` de React 18+.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * El edificio completo del Museo Virtual Wixárika vive en un archivo binario 3D
 * llamado `museo_wixarika_v16.glb` (~16 MB). Cuando un visitante entra desde el Wi-Fi
 * de la biblioteca o un celular con señal lenta, la descarga puede tardar varios
 * segundos. Si dejáramos que Three.js (`useGLTF`) lo descargue directamente sin
 * intermediarios, el usuario solo vería la pantalla en negro sin saber si la página
 * se trabó o cuánto falta.
 *
 * ¿Cómo lo resolvemos aquí?
 *   1. Descargamos el archivo UNA sola vez usando `fetch` y leyendo el flujo de bytes
 *      (`ReadableStream`) conforme llegan de internet.
 *   2. Publicamos el avance (`loaded` / `total`) ~10 veces por segundo para que la
 *      pantalla de carga muestre un porcentaje real y fluido.
 *   3. Cuando termina, guardamos todos los fragmentos en un `Blob` en memoria local
 *      y creamos una dirección temporal (`blob:...`) con `URL.createObjectURL`.
 *   4. Three.js carga instantáneamente desde ese `Blob` local (¡cero doble descarga!).
 *   5. Si algo falla (por ejemplo en un navegador sin Streams o sin `createObjectURL`),
 *      hacemos fallback automático a la URL directa original para que el museo nunca
 *      deje de cargar.
 *
 * 🧠 CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * - `useSyncExternalStore` (React 18+): hook oficial para conectar un estado que vive
 *   FUERA de React (un almacén singleton en un módulo) con componentes de React.
 * - Patrón Singleton + Idempotencia: evitar que llamar `startMuseumModelDownload()`
 *   varias veces dispare múltiples descargas duplicadas de 16 MB.
 * - Fetch API + `ReadableStream` (`res.body.getReader()`): lectura progresiva de
 *   archivos grandes trozo por trozo (`chunks`).
 * - Throttling manual (`now - lastEmit > 100`): limitar las actualizaciones de React
 *   para no re-renderizar cientos de veces por segundo mientras bajan los bytes.
 * - Protocolo de React `<Suspense>`: lanzar (`throw`) una Promesa desde un hook para
 *   pausar el renderizado del componente 3D mientras el modelo termina de bajar.
 * - Cache busting (`?v=16.14`): truco de URL para forzar al navegador a descargar el
 *   nuevo `.glb` cada vez que se regenera con `scripts/generate_museo_glb_v16.js`.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DE BIBLIOVR?
 * - `useMuseumModelUrl()` se llama dentro del componente 3D del museo envuelto en `<Suspense>`,
 *   y su resultado se pasa a `useGLTF(url)` de `@react-three/drei`.
 * - `useMuseumModelProgress()` lo usa la pantalla de carga para pintar la barra de avance.
 * - `startMuseumModelDownload()` puede llamarse temprano (prefetch) para arrancar la
 *   descarga cuanto antes.
 * - `__resetMuseumModelLoader()` existe exclusivamente para reiniciar el estado en Vitest.
 * ============================================================================
 */

// Importamos `useSyncExternalStore` de React.
// A diferencia de `useState` (que vive dentro de un solo componente), este hook permite
// que múltiples componentes se suscriban a una variable compartida fuera de React de
// forma segura, incluso en modo concurrente de React 18+.
import { useSyncExternalStore } from 'react';

// ----------------------------------------------------------------------------
// 1. URL DEL MODELO 3D Y ESTADO COMPARTIDO (STORE EXTERNO)
// ----------------------------------------------------------------------------

/**
 * Descarga del modelo 3D del museo con avance real (bytes).
 * El GLB pesa ~16 MB: con conexión lenta tarda varios segundos y, sin aviso, la escena se veía
 * en negro. Aquí se descarga una sola vez con fetch (midiendo el avance), se convierte en un
 * blob local y three.js lo lee de ahí. Si algo falla, se usa la URL directa como antes.
 *
 * Nota importante del proyecto: cada vez que se regenera el archivo GLB ejecutando
 * `node scripts/generate_museo_glb_v16.js`, se debe incrementar `?v=` aquí para que
 * los navegadores no muestren una versión vieja guardada en caché.
 */
export const MUSEUM_MODEL_URL = './museo_wixarika_v16.glb?v=16.14';

// Estado actual de la descarga (es un objeto inmutable que reemplazamos en cada cambio):
// - `loaded`: cuántos bytes llevamos descargados hasta el momento.
// - `total`: tamaño total en bytes reportado por el servidor (o `0` si no vino `content-length`).
// - `done`: `true` cuando ya tenemos una URL lista para Three.js (éxito o respaldo).
// - `url`: URL final (`blob:...` si se descargó bien, o `MUSEUM_MODEL_URL` si hubo respaldo).
// - `error`: guarda el error si tuvimos que recurrir al respaldo (útil para diagnóstico).
let state = { loaded: 0, total: 0, done: false, url: null, error: null };

// Guarda la Promesa de la descarga en curso (o ya terminada).
// Mientras sea `null`, nadie ha iniciado la descarga; apenas arranca, se guarda aquí
// para que llamadas posteriores reutilicen la MISMA promesa (patrón idempotente).
let promise = null;

// Conjunto (`Set`) de funciones suscriptoras que React registra automáticamente
// a través de `useSyncExternalStore`. Usamos `Set` para evitar duplicados y borrar en O(1).
const listeners = new Set();

// Función auxiliar para actualizar el estado y avisar a todos los componentes suscritos.
// Fíjate en el detalle crucial para React: `{ ...state, ...patch }` crea un NUEVO objeto
// en memoria; `useSyncExternalStore` compara referencias con `Object.is`, así que crear
// una nueva referencia es lo que le indica a React que debe volver a renderizar.
const setState = (patch) => {
  state = { ...state, ...patch };
  // Recorremos cada callback suscrito y lo ejecutamos para disparar la actualización en React.
  listeners.forEach((l) => l());
};

// ----------------------------------------------------------------------------
// 2. DESCARGA PROGRESIVA POR STREAMS CON RESPALDO SEGURO
// ----------------------------------------------------------------------------

/**
 * Inicia la descarga (idempotente) y devuelve una promesa con la URL lista para useGLTF.
 * "Idempotente" significa que puedes llamarla 1 vez o 10 veces seguidas y el efecto es
 * exactamente el mismo: solo se hace UNA petición de red.
 */
export function startMuseumModelDownload() {
  // Si ya hay una descarga en curso o completada, devolvemos la misma Promesa inmediatamente.
  if (promise) return promise;

  // Guardamos una IIFE asíncrona (`(async () => { ... })()`) en `promise`.
  // Esto ejecuta el bloque inmediatamente y almacena su Promesa resultante.
  promise = (async () => {
    try {
      // Comprobación defensiva: necesitamos `fetch` y `URL.createObjectURL` para descargar
      // a un Blob local. Si faltan (por ejemplo en algunos entornos de prueba), lanzamos
      // un error controlado para irnos al bloque `catch` (respaldo directo).
      if (typeof fetch !== 'function' || typeof URL?.createObjectURL !== 'function') {
        throw new Error('fetch/Blob no disponibles');
      }
      // Pedimos el archivo `.glb` al servidor. Nota: `await fetch(...)` resuelve en cuanto
      // llegan las cabeceras HTTP, ANTES de haber bajado los 16 MB del cuerpo.
      const res = await fetch(MUSEUM_MODEL_URL);
      // `fetch` no lanza error automático en HTTP 404 o 500; debemos comprobar `res.ok`.
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // Leemos la cabecera `content-length` para saber cuántos bytes pesa el modelo en total.
      // `Number(...) || 0` convierte el texto a número y usa `0` si el servidor no envió esa cabecera.
      const total = Number(res.headers.get('content-length')) || 0;
      // Publicamos el tamaño total de inmediato para que la barra de carga conozca el 100%.
      setState({ total });

      // Aquí guardaremos el archivo binario completo al terminar de leer la respuesta.
      let blob;
      // Comprobamos si el navegador soporta lectura en streaming (`res.body.getReader`).
      if (res.body && typeof res.body.getReader === 'function') {
        // Obtenemos el lector del flujo de bytes (`ReadableStreamDefaultReader`).
        const reader = res.body.getReader();
        // Arreglo donde iremos acumulando cada paquete binario (`Uint8Array`) que llega.
        const chunks = [];
        // Contador acumulado de bytes descargados.
        let loaded = 0;
        // Marca de tiempo (en milisegundos) de la última vez que avisamos a la UI.
        let lastEmit = 0;
        // Bucle infinito clásico `for (;;)` que se rompe explícitamente cuando el stream termina.
        for (;;) {
          // Leemos el siguiente trozo que haya llegado por la red.
          // `done` será `true` cuando ya no queden bytes; `value` es el `Uint8Array` recibido.
          const { done, value } = await reader.read();
          // Cuando el stream señala `done`, salimos del bucle.
          if (done) break;
          // Guardamos este fragmento en nuestra lista para armar el Blob al final.
          chunks.push(value);
          // Sumamos la longitud real en bytes de este fragmento al contador.
          loaded += value.byteLength;
          // Limitar avisos a la interfaz (~10 por segundo)
          // Sin este "throttle", una conexión rápida emitiría miles de eventos por segundo
          // y pondría a React a re-renderizar sin parar. Con > 100 ms actualizamos ~10 veces/seg.
          const now = Date.now();
          if (now - lastEmit > 100) {
            lastEmit = now;
            setState({ loaded });
          }
        }
        // Juntamos todos los fragmentos en un único archivo binario en memoria (`Blob`)
        // especificando el tipo MIME oficial de archivos `.glb` (`model/gltf-binary`).
        blob = new Blob(chunks, { type: 'model/gltf-binary' });
      } else {
        // Camino alternativo para navegadores sin Streams: bajamos todo de golpe con `res.blob()`.
        blob = await res.blob();
      }
      // Creamos una URL interna del navegador (tipo `blob:https://.../uuid`) que apunta
      // directo a los 16 MB que ya tenemos en RAM. Three.js podrá leerla al instante.
      const url = URL.createObjectURL(blob);
      // Marcamos la descarga como terminada (`done: true`), con 100% de bytes cargados
      // (si `total` era 0 porque faltó `content-length`, usamos `blob.size`) y la nueva `url`.
      setState({ loaded: blob.size, total: total || blob.size, done: true, url });
      // Resolvemos la promesa entregando la URL lista para usar.
      return url;
    } catch (error) {
      // Respaldo: three.js descarga directamente la URL original (sin avance)
      // Si hubo cualquier problema (red rara, CORS, entorno limitado), no dejamos colgado
      // a React ni a `<Suspense>`: marcamos `done: true` y devolvemos `MUSEUM_MODEL_URL`.
      setState({ done: true, url: MUSEUM_MODEL_URL, error });
      return MUSEUM_MODEL_URL;
    }
  })();
  // Devolvemos la promesa para que quien llamó pueda esperarla con `await` o lanzarla a `<Suspense>`.
  return promise;
}

// ----------------------------------------------------------------------------
// 3. HOOKS DE REACT: INTEGRACIÓN CON <Suspense> Y BARRA DE PROGRESO
// ----------------------------------------------------------------------------

/**
 * Para usar dentro de un componente bajo <Suspense>: devuelve la URL del modelo cuando ya
 * terminó de descargarse; mientras tanto suspende.
 *
 * 🎓 ¿Cómo funciona la magia de `<Suspense>` en React?
 * Cuando un componente (o un hook que usa) lanza (`throw`) una Promesa en lugar de un Error,
 * React la atrapa, muestra el `fallback` del `<Suspense>` más cercano (por ejemplo el
 * indicador de carga) y, apenas esa Promesa se resuelve, vuelve a renderizar el componente.
 */
export function useMuseumModelUrl() {
  // Nos suscribimos al estado actual de la descarga.
  const snapshot = useMuseumModelProgress();
  // Si todavía no termina (`!snapshot.done`), iniciamos (o reutilizamos) la descarga y
  // lanzamos la Promesa para suspender el componente 3D hasta que el archivo esté listo.
  if (!snapshot.done) throw startMuseumModelDownload();
  // Cuando ya terminó, devolvemos la URL (`blob:...` o respaldo) lista para `useGLTF(url)`.
  return snapshot.url;
}

// Función `subscribe` exigida por `useSyncExternalStore`:
// registra el listener `l` y devuelve una función de limpieza que lo quita al desmontar.
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

// Función `getSnapshot` exigida por `useSyncExternalStore`:
// devuelve la fotografía actual (inmutable) del estado.
const getSnapshot = () => state;

/**
 * Avance de la descarga: { loaded, total, done, url, error }.
 * Hook reactivo que cualquier componente de interfaz (como la pantalla de carga) puede
 * llamar para leer los bytes descargados y el total en tiempo real.
 */
export function useMuseumModelProgress() {
  // Pasamos `getSnapshot` como segundo argumento (cliente) y tercero (SSR/hidratación).
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// ----------------------------------------------------------------------------
// 4. UTILIDAD EXCLUSIVA PARA PRUEBAS UNITARIAS (VITEST)
// ----------------------------------------------------------------------------

/**
 * Solo para pruebas: reinicia el estado.
 * Como `state` y `promise` son variables a nivel de módulo (persisten entre tests),
 * las pruebas unitarias llaman a esta función en `beforeEach`/`afterEach` para empezar
 * cada caso de prueba desde cero. (El prefijo `__` señala por convención "uso interno/tests").
 */
export function __resetMuseumModelLoader() {
  state = { loaded: 0, total: 0, done: false, url: null, error: null };
  promise = null;
}
