/**
 * ============================================================================
 * 🎬 EPISODIO: El "Archivo Barril" de Componentes (src/components/index.js)
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este episodio del recorrido por el código de
 * **BiblioVR (Museo Virtual Wixárika)**.
 *
 * 📌 ¿Qué hace este archivo y por qué existe?
 * En proyectos grandes de React y 3D terminamos teniendo decenas de archivos
 * dentro de una misma carpeta (`src/components/`). Si otro archivo necesitara
 * importar cinco componentes, tendría que escribir cinco líneas largas con la
 * ruta exacta de cada archivo.
 *
 * Este `index.js` aplica un patrón muy famoso en JavaScript moderno llamado
 * **"Barrel File" (archivo barril o punto de entrada)**: junta y re-exporta
 * en un solo lugar los componentes principales de escena 3D, cámara, Realidad
 * Virtual (WebXR) y la interfaz Wixárika. Así, cualquier módulo puede importar
 * varios componentes desde `'./components'` en una sola línea limpia.
 *
 * 🧠 Conceptos clave que aprendes aquí:
 * - **Módulos ES (ES Modules)**: cómo funciona la sintaxis `export * from '...'`
 *   para re-exportar todo lo que otro archivo exporta con nombre (`export function`,
 *   `export const`, etc.).
 * - **Arquitectura modular**: cómo separar la escena 3D, la cámara, la lógica
 *   VR/estéreo y la interfaz de usuario en piezas independientes pero fáciles
 *   de consumir juntas.
 *
 * 🔗 ¿Cómo se conecta con el resto del proyecto?
 * - Re-exporta los componentes de escena 3D y WebXR que viven en esta misma
 *   carpeta (`src/components/`).
 * - También re-exporta el sub-barril `src/components/wixarika/index.js`, que
 *   agrupa los componentes reutilizables de la interfaz cultural Wixárika.
 * - De esta manera, archivos consumidores (como vistas principales o pruebas)
 *   pueden importar componentes sin memorizar cada ruta interna.
 * ============================================================================
 */

// ============================================================================
// SECCIÓN 1: Componentes de Escena 3D, Cámara y Realidad Virtual (WebXR)
// ============================================================================
// Cada línea `export * from './Archivo.jsx'` toma TODAS las exportaciones con
// nombre de ese archivo y las vuelve a exponer desde este `index.js`.
// (Nota: `export *` re-exporta exports nombrados; no re-exporta `export default`).

// Componentes de Escena y WebXR

// Modelo 3D decorativo/referencia ("Bocho") disponible como pieza de escena.
export * from './BochoModel.jsx';

// Componente que hace que ciertos elementos sigan la posición u orientación de la cámara.
export * from './FollowCamera.jsx';

// Retícula o "mira" central para interacción con la mirada (gaze) en modo VR sin controles.
export * from './GazeReticle.jsx';

// Componente que carga y muestra el archivo GLB 3D del museo físico virtualizado.
export * from './MuseumModel.jsx';

// Escena principal del Museo Virtual Wixárika (iluminación, obras, recorridos e interacción).
export * from './MuseumScene.jsx';

// Escena 3D base/alternativa usada en el lienzo de React Three Fiber.
export * from './Scene.jsx';

// Gestor del renderizado estereoscópico (pantalla dividida ojo izquierdo / ojo derecho)
// pensado para visores de celular tipo Cardboard.
export * from './StereoVRManager.jsx';

// Capa 2D superpuesta sobre el lienzo 3D con controles y ayudas para el visitante.
export * from './UIOverlay.jsx';

// Componente que lee el giroscopio/orientación del teléfono para mover la cámara en VR móvil.
export * from './VRDeviceOrientation.jsx';

// Menú flotante en 3D dentro del espacio virtual para navegar con la mirada o el cursor.
export * from './VRMenu3D.jsx';

// Gestor de sesiones WebXR nativas (por ejemplo en visores VR dedicados como Meta Quest).
export * from './WebXRManager.jsx';

// ============================================================================
// SECCIÓN 2: Submódulo de Interfaz Cultural Wixárika
// ============================================================================
// Re-exporta todo el catálogo de componentes reutilizables de la carpeta
// `./wixarika/` (fichas culturales, texto 3D accesible `VRText`, botones y
// paneles diseñados para el Museo Virtual Wixárika).

// Componentes Reutilizables de Interfaz Wixárika (Módulo VR para Eddie y Luis Carlos)
export * from './wixarika/index.js';
