/* ============================================================================
 * 🎬 EPISODIO: El "archivo barril" (barrel file) de los hooks personalizados
 * Archivo: src/hooks/index.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este archivo súper corto pero muy útil en proyectos
 * modernos de JavaScript y React!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * En JavaScript moderno, a un archivo `index.js` que solo re-exporta cosas de
 * otros archivos de su misma carpeta se le llama "barrel file" (archivo barril).
 * Su misión es servir como ventanilla única para la carpeta `src/hooks/`: en
 * lugar de escribir múltiples líneas de `import` apuntando a cada archivo por
 * separado, cualquier componente puede importar todo desde `'../hooks'`.
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - Módulos ES (ES Modules): sintaxis `export { nombre } from './archivo.js'`.
 * - Patrón "barrel file": cómo organizar carpetas en React para mantener las
 *   rutas de importación cortas, limpias y fáciles de refactorizar.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Re-exporta `useWebXR` (definido en `src/hooks/useWebXR.js`), encargado de
 *   consultar si el navegador soporta realidad virtual WebXR.
 * - Re-exporta `useVRControls` (definido en `src/hooks/useVRControls.js`),
 *   encargado de centralizar el estado de los controles de la vista VR
 *   (`src/views/VRView.jsx`).
 * ============================================================================
 */

// Re-exportación nombrada (named re-export) de `useWebXR`:
// Toma la función `useWebXR` desde `./useWebXR.js` y la expone directamente
// como parte de las exportaciones públicas de la carpeta `src/hooks/`.
export { useWebXR } from './useWebXR.js';

// Re-exportación nombrada de `useVRControls`:
// Toma la función `useVRControls` desde `./useVRControls.js` y la deja lista
// para importarse junto con otros hooks desde un único punto de entrada.
export { useVRControls } from './useVRControls.js';
