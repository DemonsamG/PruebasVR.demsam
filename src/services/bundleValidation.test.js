/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Prueba de Rendimiento y Tamaño del Bundle (QA)
 * Archivo: src/services/bundleValidation.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vas a conocer un tipo de prueba muy útil en proyectos
 * profesionales llamada "Quality Gate" (compuerta de calidad de rendimiento).
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Cuando empaquetamos nuestra aplicación de React + Three.js para producción
 * (`npm run build`), Vite genera archivos JavaScript optimizados dentro de la
 * carpeta `dist/assets/`.
 * Si por accidente importamos una librería gigante sin dividir el código (code
 * splitting), el archivo JS puede volverse enorme y hacer que el museo tarde
 * demasiado en abrir en computadoras de la biblioteca o visores VR.
 * Este test automatizado revisa la carpeta `dist/assets` después del build y
 * comprueba que:
 *   1. Realmente exista la carpeta `dist/assets` (señal de que el build corrió).
 *   2. Cada archivo `.js` generado, una vez comprimido con `gzip` (que es como
 *      los servidores web modernos envían el código por internet), pese MENOS
 *      de 500 KB.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Módulos nativos de Node.js:
 *     * `fs` (File System): para consultar si existe una carpeta y leer archivos
 *       del disco duro.
 *     * `path`: para construir rutas de carpetas de forma segura en Windows, Mac
 *       y Linux sin pelearte con barras `/` o `\`.
 *     * `zlib`: para comprimir datos con Gzip exactamente igual que un servidor
 *       HTTP real (como Vercel, Netlify o Nginx).
 * - `process.cwd()`: devuelve la ruta de la carpeta raíz desde donde se ejecutó
 *   el comando (`Current Working Directory`).
 * - Compresión Gzip y por qué medimos el peso en KB comprimidos (`bytes / 1024`)
 *   como métrica real de descarga web.
 * - Vitest (`describe`, `it`, `expect`, `.toBe`, `.toBeGreaterThan`, `.toBeLessThan`).
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Valida la salida generada por `npm run build` (configurado en `vite.config.js`,
 *   donde se define la división de chunks para React, Three.js, etc.).
 * - Se ejecuta junto con toda la suite de pruebas cuando corres `npm test`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Vitest y módulos nativos de Node.js
// ----------------------------------------------------------------------------

// Herramientas de Vitest para estructurar y verificar nuestras pruebas.
import { describe, it, expect } from 'vitest';

// `fs` (File System) nos deja interactuar con el sistema de archivos del equipo
// (comprobar si existen carpetas, listar archivos y leer su contenido en bytes).
import fs from 'fs';

// `path` nos ayuda a unir nombres de carpetas y archivos de forma multiplataforma.
import path from 'path';

// `zlib` trae algoritmos de compresión integrados en Node.js; usaremos `gzipSync`
// para calcular cuánto pesará cada archivo al viajar comprimido por internet.
import zlib from 'zlib';

// ----------------------------------------------------------------------------
// 2. SUITE DE PRUEBAS: Verificación de rendimiento del bundle compilado
// ----------------------------------------------------------------------------

// Agrupamos las validaciones de QA (Quality Assurance) sobre el peso del bundle.
describe('QA - Lightweight Bundle Performance Verification', () => {
  // Construimos la ruta absoluta hacia `<raíz-del-proyecto>/dist/assets`.
  // `process.cwd()` obtiene la carpeta actual del proyecto y `path.resolve(...)`
  // une `'dist'` y `'assets'` usando el separador correcto del sistema operativo.
  const distPath = path.resolve(process.cwd(), 'dist', 'assets');

  // --------------------------------------------------------------------------
  // PRUEBA 1: Verificar que el build generó la carpeta `dist/assets`
  // --------------------------------------------------------------------------
  it('dist/assets directory should exist after build', () => {
    // `fs.existsSync(distPath)` devuelve `true` si la carpeta existe en disco, o `false` si no.
    const exists = fs.existsSync(distPath);

    // Afirmamos que la carpeta debe existir (si falla, recuerda ejecutar `npm run build` primero).
    expect(exists).toBe(true);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Verificar que ningún chunk de JavaScript supere 500 KB en gzip
  // --------------------------------------------------------------------------
  it('all javascript asset chunks must be under 500 KB gzip', () => {
    // Cláusula de guarda (guard clause): si la carpeta `dist/assets` no existe,
    // salimos temprano para evitar que `readdirSync` lance una excepción de disco
    // (la prueba anterior ya reportará el fallo de forma clara).
    if (!fs.existsSync(distPath)) return;

    // Leemos todos los nombres de archivo dentro de `dist/assets` con `fs.readdirSync`
    // y usamos `.filter(...)` para quedarnos únicamente con los archivos `.js`
    // (ignorando CSS, fuentes o mapas).
    const files = fs.readdirSync(distPath).filter(f => f.endsWith('.js'));

    // Confirmamos que efectivamente se haya generado al menos un archivo `.js`.
    expect(files.length).toBeGreaterThan(0);

    // Recorremos cada archivo JavaScript generado en el build con un bucle `for...of`.
    for (const file of files) {
      // Unimos la ruta de la carpeta con el nombre del archivo para obtener su ruta completa.
      const filePath = path.join(distPath, file);

      // Leemos el archivo completo como un `Buffer` (arreglo de bytes crudos).
      const content = fs.readFileSync(filePath);

      // Comprimimos esos bytes en memoria usando Gzip de forma síncrona.
      const gzipped = zlib.gzipSync(content);

      // Convertimos el tamaño de bytes a Kilobytes (1 KB = 1024 bytes).
      const sizeKB = gzipped.length / 1024;

      // Compuerta de calidad (Quality Gate): cada chunk comprimido debe pesar
      // estrictamente menos de 500 KB para mantener una carga ágil en BiblioVR.
      // Quality Gate: Each chunk must be strictly under 500 KB gzip
      expect(sizeKB).toBeLessThan(500);
    }
  });
});
