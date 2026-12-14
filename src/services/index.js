/*
 * ============================================================================
 * 🎬 EPISODIO: Índice central de servicios (Barrel File) — src/services/index.js
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este recorrido paso a paso por el código del
 * Museo Virtual Wixárika (BiblioVR).
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Este archivo actúa como una "recepción" o "índice central" (en arquitectura
 * de JavaScript a esto se le conoce como patrón "Barrel File" o archivo barril).
 * En lugar de que los componentes de React tengan que recordar la ruta exacta
 * de cada servicio individual (por ejemplo './services/audioService.js',
 * './services/webxrService.js', etc.), pueden importar todo desde una sola
 * puerta de entrada: `import { SoundFX, WebXRService } from './services'`.
 *
 * 🧠 CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * - Módulos ES (ECMAScript Modules / ESM): sintaxis moderna de JavaScript para
 *   dividir una aplicación grande en archivos pequeños y reutilizables.
 * - Re-exportación nombrada (`export { algo } from './archivo.js'`): toma
 *   funciones, constantes o clases exportadas en otro archivo y las vuelve a
 *   exportar directamente sin tener que importarlas a una variable intermedia.
 * - Arquitectura por capas: separar la lógica de hardware/datos ("services")
 *   de la interfaz visual ("components") hace el proyecto mucho más fácil de
 *   mantener y probar.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DE BIBLIOVR?
 * Reúne y expone los servicios principales que usan la escena 3D del museo,
 * el reproductor de video cultural, el visor VR y el catálogo de libros:
 * - `audioService.js`: efectos de sonido del recorrido y la interfaz.
 * - `webxrService.js`: detección de visores VR, giroscopio y pantalla completa.
 * - `gazeFuseService.js`: temporizador de "mirada fija" (gaze) para VR sin controles.
 * - `bookService.js`: consulta y transformación de libros recomendados desde Supabase.
 * - `videoService.js`: calidades de video, formato de tiempos y soporte de streaming HTTP.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. SERVICIO DE AUDIO Y EFECTOS DE SONIDO
// ----------------------------------------------------------------------------
// Re-exportamos `SoundFX` desde `./audioService.js`.
// Con esta línea, cualquier componente que haga `import { SoundFX } from '../services'`
// obtendrá el controlador de sonidos para botones, selecciones y ambiente del museo.
export { SoundFX } from './audioService.js';

// ----------------------------------------------------------------------------
// 2. SERVICIO DE REALIDAD VIRTUAL (WebXR) Y SENSORES DEL DISPOSITIVO
// ----------------------------------------------------------------------------
// Re-exportamos `WebXRService` desde `./webxrService.js`.
// Permite comprobar si el navegador soporta visores VR inmersivos, pedir permiso
// al giroscopio en iPhones/iPads y activar o salir de pantalla completa.
export { WebXRService } from './webxrService.js';

// ----------------------------------------------------------------------------
// 3. SERVICIO DE INTERACCIÓN POR MIRADA FIJA (GAZE FUSE)
// ----------------------------------------------------------------------------
// Re-exportamos dos elementos desde `./gazeFuseService.js`:
// - `GazeFuseController`: controla el llenado progresivo del puntero cuando el
//   visitante mantiene la mirada fija sobre una obra o botón en VR.
// - `GAZE_FUSE_DEFAULT_DURATION`: constante con el tiempo estándar (en segundos o ms)
//   que debe mantenerse la mirada antes de disparar un "clic" automático.
export { GazeFuseController, GAZE_FUSE_DEFAULT_DURATION } from './gazeFuseService.js';

// ----------------------------------------------------------------------------
// 4. SERVICIO DE CATÁLOGO DE LIBROS RECOMENDADOS
// ----------------------------------------------------------------------------
// Re-exportamos dos funciones clave desde `./bookService.js`:
// - `fetchRecommendedBooks`: descarga la lista de libros recomendados desde Supabase.
// - `mapSupabaseBookToVR`: convierte cada registro de la base de datos al formato
//   visual que entienden los paneles de lectura dentro de la escena 3D.
export { fetchRecommendedBooks, mapSupabaseBookToVR } from './bookService.js';

// ----------------------------------------------------------------------------
// 5. SERVICIO DE VIDEO CULTURAL Y STREAMING
// ----------------------------------------------------------------------------
// Cuando un archivo exporta muchas piezas, podemos listarlas entre llaves en
// varias líneas para que sea súper fácil de leer. Todas vienen de `./videoService.js`:
export {
  // Lista de calidades de video disponibles (por ejemplo, baja, media, alta).
  VIDEO_QUALITIES,
  // Metadatos descriptivos de cada calidad (etiquetas, resolución, etc.).
  VIDEO_QUALITY_META,
  // Fuentes/URLs predeterminadas de los videos proyectados en el museo.
  DEFAULT_VIDEO_SOURCES,
  // Imagen de portada (póster) que se muestra antes de reproducir el video.
  DEFAULT_VIDEO_POSTER,
  // Utilidad que convierte segundos en formato legible "MM:SS".
  formatVideoTime,
  // Elige automáticamente la mejor calidad inicial según el dispositivo o red.
  getDefaultVideoQuality,
  // Resuelve la URL final de video que se entregará al elemento `<video>`.
  resolveVideoSource,
  // Extrae el tamaño total en bytes de la cabecera HTTP `Content-Range`.
  parseContentRangeTotal,
  // Formatea una cantidad de bytes a megabytes (MB) legible para humanos.
  formatBytesMB,
  // Comprueba si el servidor permite descargas parciales (HTTP Range) para adelantar video.
  probeHttpRangeSupport
} from './videoService.js';
