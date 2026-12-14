/*
 * ============================================================================
 * 🎬 EPISODIO: src/views/index.js — EL ARCHIVO "BARRIL" DE LA CARPETA DE VISTAS
 * ============================================================================
 * ¡Hola y bienvenido a este mini-episodio de arquitectura en JavaScript!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Aunque solo tiene dos líneas ejecutables, cumple un patrón muy famoso en
 * proyectos profesionales de React y JavaScript moderno llamado "Barrel File"
 * (archivo barril). Su trabajo es re-exportar vistas desde un único punto de
 * entrada (`src/views`) para que otros archivos puedan importar con rutas más
 * cortas y limpias, sin tener que conocer el nombre exacto de cada archivo
 * interno.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. ES Modules (Módulos de JavaScript moderno): cómo funciona la sintaxis
 *    `export ... from '...'` para re-exportar directamente sin tener que hacer
 *    primero un `import` y luego un `export`.
 * 2. Exportación nombrada (Named Export) vs. Exportación por defecto
 *    (Default Export): por qué a veces se ofrecen ambas formas para dar
 *    flexibilidad al archivo que importa.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Toma el componente `VRView` desde el archivo hermano `./VRView.jsx`
 *   (la vista principal que combina la escena 3D/WebXR con la interfaz 2D).
 * - Permite que cualquier archivo del proyecto escriba:
 *     `import { VRView } from './views';`   (usando la exportación nombrada)
 *   o bien:
 *     `import VRView from './views';`       (usando la exportación por defecto)
 *   ya que los bundlers como Vite resuelven automáticamente `./views` hacia
 *   `./views/index.js`.
 * ============================================================================
 */

// Re-exportación NOMBRADA (Named Re-export):
// Toma la función exportada como `VRView` dentro de `./VRView.jsx` y la expone
// directamente desde este archivo barril para poder importarla con llaves:
// `import { VRView } from './views';`
export { VRView } from './VRView.jsx';

// Re-exportación POR DEFECTO (Default Re-export):
// Toma la exportación `default` de `./VRView.jsx` y la expone también como
// exportación por defecto de este módulo, permitiendo importarla sin llaves:
// `import VRView from './views';`
export { default } from './VRView.jsx';
