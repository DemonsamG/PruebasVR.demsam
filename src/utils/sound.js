/* ============================================================================
 * 🎬 EPISODIO: Re-exportar un servicio desde `utils/` (Patrón Fachada / Alias)
 * Archivo: src/utils/sound.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Qué tal! A veces en un proyecto real te vas a encontrar con un archivo de
 * UNA SOLA LÍNEA como este, y vale muchísimo la pena entender por qué existe
 * en lugar de pensar que "sobra".
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Actúa como puente (alias de compatibilidad) hacia `src/services/audioService.js`,
 * que es donde vive realmente la lógica de efectos de sonido sintetizados con
 * la Web Audio API (`SoundFX`).
 * Cuando la arquitectura del proyecto se reorganizó y el audio pasó a la carpeta
 * `src/services/`, mantener este pequeño archivo en `src/utils/sound.js` permitió
 * que todos los componentes que ya importaban `../utils/sound.js` siguieran
 * funcionando sin romperse y con una ruta corta y semántica.
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - Re-exportación combinada en ES Modules: `export { Nombre, default } from '...'`
 *   permite reenviar en una sola instrucción tanto una exportación nombrada
 *   (`SoundFX`) como la exportación por defecto (`default`) de otro archivo.
 * - Compatibilidad hacia atrás al refactorizar carpetas en un proyecto real.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Fuente real del código: `src/services/audioService.js`.
 * - Consumidores directos: `src/components/UIOverlay.jsx` (sonidos al pulsar
 *   botones de la interfaz 2D) y `src/components/VRMenu3D.jsx` (sonidos al
 *   interactuar con el menú 3D dentro del museo).
 * ============================================================================
 */

// Re-exportamos tanto `SoundFX` (importable como `import { SoundFX } from '../utils/sound.js'`)
// como `default` (importable como `import SoundFX from '../utils/sound.js'`)
// directamente desde el servicio de audio real en `../services/audioService.js`.
export { SoundFX, default } from '../services/audioService.js';
