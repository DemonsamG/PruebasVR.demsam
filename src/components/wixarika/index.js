/**
 * ============================================================================
 * EPISODIO: EL "ARCHIVO BARRIL" DE LA INTERFAZ 3D WIXÁRIKA (index.js)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este archivo del proyecto Museo Virtual Wixárika (BiblioVR)!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En JavaScript moderno (ES Modules), a un archivo `index.js` que se dedica
 * únicamente a re-exportar lo que hay dentro de su carpeta se le conoce como
 * "archivo barril" (barrel file).
 *
 * Imagina que en otro lugar del proyecto necesitas importar el botón 3D, la
 * tarjeta 3D y los colores del tema. Sin este archivo tendrías que escribir
 * tres líneas de importación largas apuntando a cada archivo por separado.
 * Gracias a este `index.js`, cualquier parte del museo puede importar todo
 * desde un solo punto limpio:
 *   import { WixarikaVRButton, WIXARIKA_COLORS } from './components/wixarika';
 *
 * CONCEPTOS CLAVE QUE APRENDES AQUÍ:
 * - ES Modules (`export * from '...'`): re-exportación comodín de todas las
 *   exportaciones nombradas de otro módulo.
 * - Re-exportación selectiva (`export { A, B } from '...'`): exponer solo
 *   piezas específicas de un módulo sin arrastrar todo lo demás.
 * - Arquitectura modular en React + React Three Fiber: dividir una interfaz 3D
 *   compleja en piezas pequeñas, reutilizables y fáciles de mantener.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * La escena principal (`MuseumScene.jsx`) y otros contenedores del museo
 * consumen esta carpeta como una librería interna de componentes 3D con
 * estética Wixárika y ergonomía para visores de Realidad Virtual (WebXR).
 * ============================================================================
 */

// Re-exporta la paleta de colores sagrados, variantes de botones y utilidades
// matemáticas de ergonomía VR y contraste WCAG 2.1.
export * from './wixarikaTheme.js';

// Re-exporta el componente 3D del Ojo de Dios (Tsikuri), figura ceremonial en
// forma de rombo usada como adorno e indicador visual en la interfaz.
export * from './TsikuriDiamond.jsx';

// Re-exporta el botón interactivo 3D diseñado para apuntar con mirada (gaze),
// puntero de control VR o clic de ratón.
export * from './WixarikaVRButton.jsx';

// Re-exporta las tarjetas 3D con borde estilo chaquira para mostrar opciones,
// categorías o información resumida dentro de los paneles.
export * from './WixarikaVRCard.jsx';

// Re-exporta el contenedor base de panel flotante 3D (cantera/obsidiana) que
// se posiciona cómodamente frente al visitante del museo.
export * from './WixarikaVRFloatingPanel.jsx';

// Re-exporta el panel en formato libro/lectura 3D para contenidos extensos,
// créditos, referencias y guías del visitante.
export * from './WixarikaVRBookPanel.jsx';

// Re-exporta el renderizador de íconos vectoriales (estilo Lucide) convertidos
// a geometría 3D para que se vean nítidos en Realidad Virtual sin pixelarse.
export * from './LucideVRIcon.jsx';

// Re-exporta el tablero principal de bienvenida y navegación del Museo Virtual
// Wixárika que recibe al visitante al entrar.
export * from './WixarikaWelcomeDashboard.jsx';

// Re-exporta el panel selector de videos culturales y documentales Wixárika.
export * from './WixarikaVRVideoPanel.jsx';

// Re-exporta el reproductor de video dentro de la escena 3D/VR.
export * from './WixarikaVRVideoPlayer.jsx';

// Re-exporta el catálogo de datos de las obras, deidades, fiestas y platillos
// expuestos en las salas del museo.
export * from './wixarikaArtworksData.js';

// Re-exporta el botón circular/insignia de cierre ("X") colocado en la esquina
// superior derecha de los paneles flotantes 3D.
export * from './BadgeCloseButton.jsx';

// Re-exporta la ventana modal 3D que muestra la ficha completa de una obra
// (imagen, descripción, audio/lectura y citas bibliográficas).
export * from './WixarikaArtworkModal.jsx';

// Re-exporta la exhibición interactiva dedicada a la gastronomía tradicional
// Wixárika (tortillas, tamales, atole, maíz tostado).
export * from './WixarikaGastronomyExhibition.jsx';

// Re-exporta el panel tutorial 3D que enseña paso a paso (pensado también para
// adultos mayores en la biblioteca) cómo moverse e interactuar en el museo.
export * from './WixarikaVRTutorialPanel.jsx';

// Re-exportación SELECTIVA desde VRText.jsx:
// Aquí NO usamos `export *` porque no queremos exponer un genérico `Text` que
// pueda chocar con otros nombres; solo exportamos el contexto de React
// (`VRModeContext`) que indica si el usuario está en visor VR, y la constante
// del color negro forzado (`VR_TEXT_COLOR`) para máxima legibilidad.
export { VRModeContext, VR_TEXT_COLOR } from './VRText.jsx';
