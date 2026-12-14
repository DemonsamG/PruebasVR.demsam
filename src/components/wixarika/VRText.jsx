/**
 * ============================================================================
 * EPISODIO: TEXTO 3D LEGIBLE EN REALIDAD VIRTUAL CON CONTEXTO Y forwardRef (VRText.jsx)
 * ============================================================================
 *
 * ¡Hola y bienvenidos! Este archivo es pequeño en líneas de código, pero es
 * UNO DE LOS MÁS IMPORTANTES para la accesibilidad visual en BiblioVR.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En una pantalla normal de computadora, los textos de los paneles 3D pueden
 * usar distintos colores decorativos (dorados, azules, cafés oscuros). Sin
 * embargo, cuando te pones un visor de Realidad Virtual (como Meta Quest),
 * la resolución óptica a través de las lentes hace que los textos de bajo
 * contraste se cansen o se lean borrosos, especialmente para adultos mayores
 * visitantes de la biblioteca.
 *
 * Por eso creamos nuestro propio componente `<Text>`: funciona EXACTAMENTE
 * igual que el `<Text>` de `@react-three/drei`, pero consulta si la app está
 * corriendo dentro del visor VR. Si estamos en VR, fuerza automáticamente el
 * color a negro puro (`#000000`) para lograr el máximo contraste sobre los
 * paneles de cantera clara.
 *
 * CONCEPTOS CLAVE QUE APRENDES AQUÍ:
 * - `createContext` y `useContext` (React Context API): permiten compartir un
 *   dato global (`vrMode`) a todos los componentes descendientes sin tener que
 *   pasarlo como prop por 10 niveles intermedios (*prop drilling*).
 * - `forwardRef` (React): patrón profesional para componentes envoltorio
 *   (*wrappers*) que deja pasar la referencia `ref` directamente al objeto 3D
 *   subyacente de Three.js.
 * - Alias en imports (`Text as DreiText`): renombrar una importación para
 *   evitar choque de nombres con nuestro propio componente `Text`.
 * - Desestructuración con operador *rest* (`{ color, ...props }`) y propagación
 *   *spread* (`{...props}`): interceptamos solo la prop `color` y dejamos pasar
 *   intactas todas las demás props (`fontSize`, `maxWidth`, `position`, etc.).
 * - Nota vital de `troika-three-text` (el motor bajo DreiText): evita usar
 *   caracteres fuera de Latin-1 (por ejemplo viñetas "•" o emojis), ya que
 *   troika intentaría descargar otra fuente de internet y el texto no se vería
 *   en entornos sin conexión.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - `MuseumScene.jsx` envuelve la escena 3D dentro de `<VRModeContext.Provider value={isVR}>`.
 * - TODOS los paneles, botones, tarjetas y modales 3D del museo importan `Text`
 *   desde este archivo (`./VRText.jsx`) en lugar de importarlo directo de
 *   `@react-three/drei`.
 * ============================================================================
 */

// Importamos React y tres herramientas clave de su API:
// - `createContext`: crea un "canal de radio" para compartir estado global.
// - `forwardRef`: permite reenviar una `ref` desde el componente padre hacia
//   un componente hijo interno.
// - `useContext`: hook que "sintoniza" el canal creado con `createContext`.
import React, { createContext, forwardRef, useContext } from 'react';

// Importamos el componente `Text` de `@react-three/drei` (que internamente usa
// `troika-three-text` para dibujar tipografía SDF súper nítida en WebGL).
// Usamos `as DreiText` para darle un alias local y poder llamar `Text` a
// nuestro propio componente envoltorio sin conflicto de nombres.
import { Text as DreiText } from '@react-three/drei';

/**
 * Contexto de React que indica si la escena se está viendo dentro de un visor VR.
 * - Valor por defecto: `false` (modo navegador/escritorio, fuera del visor).
 * - Quien actualiza este valor a `true` es `MuseumScene` mediante un
 *   `<VRModeContext.Provider>` dentro del `<Canvas>` de React Three Fiber.
 */
export const VRModeContext = createContext(false);

/**
 * Constante con el color hexadecimal de todo el texto 3D cuando estamos en VR.
 * `#000000` es negro absoluto: ofrece el contraste más alto posible a través
 * de las lentes del visor sobre fondos claros de cantera.
 */
export const VR_TEXT_COLOR = '#000000';

/**
 * Componente `Text` 3D (basado en troika) para todos los paneles del museo.
 *
 * ¿Por qué está envuelto en `forwardRef(function VRText(...))`?
 * Porque en React Three Fiber muchos componentes padres necesitan acceder al
 * objeto 3D real de Three.js (via `ref`) para medir el texto, animarlo o
 * cambiar su material. `forwardRef` recibe dos argumentos:
 *   1. `{ color, ...props }`: extraemos la prop `color` y agrupamos TODAS las
 *      demás props (como `position`, `fontSize`, `anchorX`, `children`, etc.)
 *      dentro del objeto `props`.
 *   2. `ref`: la referencia enviada por quien usa `<Text ref={miRef} />`.
 *
 * Nota didáctica: darle nombre a la función interna (`function VRText`) hace
 * que aparezca con un nombre claro en las React DevTools al depurar.
 */
export const Text = forwardRef(function VRText({ color, ...props }, ref) {
  // Leemos el valor actual del contexto `VRModeContext`:
  // será `true` si el visitante está usando el visor VR, o `false` en pantalla normal.
  const vrMode = useContext(VRModeContext);

  // Renderizamos el `DreiText` original pasándole:
  // - `ref={ref}`: reenvía la referencia al mesh de texto 3D.
  // - `color={vrMode ? VR_TEXT_COLOR : color}`: operador ternario que elige
  //   negro absoluto si `vrMode` es verdadero, o respeta el `color` pedido si
  //   estamos en escritorio/móvil.
  // - `{...props}`: propaga todas las demás propiedades (incluyendo `children`,
  //   que es el texto visible) sin alterarlas.
  return <DreiText ref={ref} color={vrMode ? VR_TEXT_COLOR : color} {...props} />;
});

// Exportamos `Text` también como exportación por defecto para facilitar
// importaciones tanto con llaves (`import { Text }`) como directas (`import Text`).
export default Text;
