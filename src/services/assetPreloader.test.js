/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Pruebas de Precarga de Imágenes y Videos
 * Archivo: src/services/assetPreloader.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este episodio donde aprendemos a escribir y leer pruebas
 * unitarias reales con Vitest dentro de BiblioVR.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En nuestro Museo Virtual Wixárika, los visitantes abren paneles 3D llenos de
 * imágenes (platillos gastronómicos, obras textiles, miniaturas de YouTube,
 * pósters de video y portadas de libros) y también reproducen videos culturales.
 * Si el precargador (`assetPreloader.js`) olvidara incluir alguna carpeta o
 * repitiera la misma URL dos veces, los paneles tardarían en cargar o gastarían
 * internet de más en la biblioteca.
 * Este archivo ejecuta pruebas automáticas en milisegundos para asegurar que:
 *   1. Todas las categorías de imágenes estén incluidas y SIN duplicados.
 *   2. Todos los videos se precarguen exactamente en calidad 720p (la misma que
 *      pide el reproductor 3D para que el navegador reutilice su caché).
 *   3. Dos formas distintas de escribir la misma ruta (`./x` y `/x`) se
 *      conviertan a la misma dirección absoluta y compartan caché.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Vitest (`describe`, `it`, `expect`): cómo organizar una suite de pruebas
 *   con un bloque agrupador (`describe`), casos individuales (`it`) y
 *   aserciones o comprobaciones (`expect`).
 * - `new Set(arreglo)`: truco clásico de JavaScript para detectar duplicados
 *   comparando el tamaño del `Set` (solo valores únicos) contra `arreglo.length`.
 * - Método `.some(...)` y `.includes(...)`: verificar si al menos un elemento
 *   de una lista contiene cierto fragmento de texto.
 * - Expresiones regulares con `.toMatch(/.../)`: comprobar que cada URL termine
 *   exactamente con el patrón `720p.mp4`.
 * - Normalización de URLs para caché HTTP: por qué `./videos/a.jpg` y
 *   `/videos/a.jpg` deben resolverse igual.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba directamente las funciones exportadas por `src/services/assetPreloader.js`.
 * - Indirectamente valida que los catálogos de obras, gastronomía, videos y
 *   portadas que consume `assetPreloader.js` sigan exponiendo sus rutas válidas.
 * - Se ejecuta automáticamente al correr `npm test` antes de subir cambios.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Herramientas de Vitest y funciones a probar
// ----------------------------------------------------------------------------

// Importamos las 3 piezas básicas de Vitest (nuestro framework de pruebas):
// - `describe`: agrupa varias pruebas relacionadas bajo un mismo título.
// - `it`: define una prueba individual (un caso concreto que debe cumplirse).
// - `expect`: recibe un valor real y nos permite compararlo con el valor esperado.
import { describe, it, expect } from 'vitest';

// Importamos las tres funciones puras del servicio `assetPreloader.js` que vamos
// a poner a prueba:
// - `collectImageUrls`: reúne todas las URLs de imágenes que el museo debe precargar.
// - `collectVideoUrls`: reúne todas las URLs de los videos culturales a precargar.
// - `toAbsoluteUrl`: convierte rutas relativas (`./x` o `/x`) en URLs completas.
import { collectImageUrls, collectVideoUrls, toAbsoluteUrl } from './assetPreloader.js';

// ----------------------------------------------------------------------------
// 2. SUITE DE PRUEBAS: Precarga de imágenes y videos de los menús
// ----------------------------------------------------------------------------

// `describe` abre el bloque principal que agrupa todas las pruebas de precarga.
describe('Precarga de imágenes y videos de los menús', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1: Cobertura completa de imágenes y cero duplicados
  // --------------------------------------------------------------------------
  it('incluye las imágenes de fichas, platillos, referencias, portadas y pósters, sin repetidos', () => {
    // Llamamos a `collectImageUrls` pasándole un libro de ejemplo con portada remota
    // (simulando los libros que normalmente llegan desde Supabase).
    const urls = collectImageUrls([{ portadaUrl: 'https://example.com/portada.jpg' }]);

    // Truco de oro en JavaScript para comprobar que NO hay elementos repetidos:
    // Un `Set` elimina duplicados automáticamente. Si `new Set(urls).size` es
    // igual a `urls.length`, significa que todas las URLs son únicas.
    expect(new Set(urls).size).toBe(urls.length);

    // Creamos una mini función auxiliar (`has`) para no repetir `.some((u) => u.includes(...))`
    // en cada línea. Devuelve `true` si alguna URL de la lista contiene el texto `frag`.
    const has = (frag) => urls.some((u) => u.includes(frag));

    // Verificamos que aparezcan imágenes de la exposición de gastronomía:
    expect(has('/gastronomia/gastro_tortillas.png')).toBe(true);

    // Verificamos que aparezcan texturas de las fichas/obras culturales wixárikas:
    expect(has('/texturas/tatewari_nierika.png')).toBe(true);

    // Verificamos que se incluyan las miniaturas de YouTube de los videos de referencia:
    expect(has('i.ytimg.com/vi/')).toBe(true); // miniaturas de los videos de referencia

    // Verificamos que estén los pósters (imagen previa) de los videos locales del museo:
    expect(has('/videos/tambor_poster.jpg')).toBe(true);

    // Verificamos que se precarguen las portadas locales de libros en `/portadas/`:
    expect(has('/portadas/')).toBe(true);

    // Verificamos que también se haya agregado la portada externa que pasamos como parámetro
    // (como las portadas alojadas en Supabase Storage):
    expect(has('example.com/portada.jpg')).toBe(true); // portadas de Supabase
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Calidad exacta de los videos precargados (720p)
  // --------------------------------------------------------------------------
  it('precarga los videos en la calidad que usa el reproductor (720p)', () => {
    // Obtenemos la lista de URLs de video que el precargador piensa descargar.
    const videos = collectVideoUrls();

    // Comprobamos que existan al menos 2 videos registrados (`>= 2`), para evitar
    // que una lista vacía pase silenciosamente el bucle `.forEach` de abajo.
    expect(videos.length).toBeGreaterThanOrEqual(2);

    // Recorremos cada URL de video y verificamos con una expresión regular que
    // termine (`$`) exactamente en `720p.mp4` (el punto se escapa como `\.` para
    // indicar un punto literal y no "cualquier carácter").
    videos.forEach((u) => expect(u).toMatch(/720p\.mp4$/));
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Normalización de rutas relativas para compartir caché HTTP
  // --------------------------------------------------------------------------
  it('"./x" y "/x" apuntan al mismo archivo (misma entrada de caché)', () => {
    // En la web, el navegador guarda la caché por URL exacta. Aquí comprobamos que
    // pasar './videos/a.jpg' o '/videos/a.jpg' con la misma base 'https://museo.test/'
    // produzca exactamente el mismo string final ('https://museo.test/videos/a.jpg').
    expect(toAbsoluteUrl('./videos/a.jpg', 'https://museo.test/')).toBe(toAbsoluteUrl('/videos/a.jpg', 'https://museo.test/'));
  });
});
