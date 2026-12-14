/* ============================================================================
 * 🎬 EPISODIO: Cámara 360° desde el centro del museo (Yaw, Pitch y OrbitControls)
 * Archivo: src/utils/viewerCenter.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio de matemáticas 3D aplicadas vamos a ver un truco
 * genial que usamos en BiblioVR para que la experiencia sea súper cómoda,
 * incluso para visitantes de biblioteca o adultos mayores que nunca han usado
 * un entorno 3D: el visitante NUNCA se choca con paredes ni se pierde caminando,
 * porque siempre está parado en el centro exacto del museo y solo gira su vista.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Centraliza todas las constantes y fórmulas trigonométricas que mantienen al
 * espectador en el centro `[0, 1.6, 0]` (a 1.60 metros de altura, la altura
 * promedio de los ojos) y permiten:
 * - Traducir ángulos de cámara (`yaw` = giro horizontal, `pitch` = inclinación
 *   vertical) a un punto objetivo `[x, y, z]` a 10 cm frente a la cámara para
 *   que `OrbitControls` rote en su lugar como si fuera una cámara en primera persona.
 * - Saber a qué ángulo exacto mirar para enfocar cada pabellón del museo.
 * - Extraer `(yaw, pitch)` desde cualquier vector de dirección 3D.
 * - Calcular el camino angular más corto entre dos ángulos `yaw` para animar
 *   giros suaves cuando el visitante elige una sala en el menú.
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - `Object.freeze([...])`: congelar un arreglo constante para evitar que algún
 *   componente lo modifique accidentalmente.
 * - Ángulos de Euler esféricos (`yaw` y `pitch`) en radianes y conversión de
 *   grados a radianes con `THREE.MathUtils.degToRad`.
 * - Trigonometría 3D (`Math.sin`, `Math.cos`, `Math.atan2`, `Math.asin`) para
 *   convertir entre ángulos `(yaw, pitch)` y coordenadas cartesianas `(x, y, z)`.
 * - `THREE.MathUtils.clamp`: acotar un número a `[-1, 1]` antes de pasarlo a
 *   `Math.asin` para evitar que errores de redondeo flotante devuelvan `NaN`.
 * - Operador nullish coalescing (`??`): usar un valor por defecto solo cuando
 *   el valor izquierdo es `null` o `undefined` (respetando el `0`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Importa `STATION_WORLD_DIRECTIONS` desde `src/utils/vrNavigation.js`.
 * - Lo consume `src/components/MuseumScene.jsx` (especialmente en los
 *   componentes de cámara y en `KeepViewerCentered`).
 * - Tiene su propia batería de pruebas matemáticas en
 *   `src/utils/viewerCenter.test.js`.
 * ============================================================================
 */

// Importamos todo Three.js bajo el espacio de nombres `THREE` para acceder a
// utilidades matemáticas como `THREE.MathUtils.degToRad` y `THREE.MathUtils.clamp`.
import * as THREE from 'three';

// Importamos el diccionario de direcciones cardinales de los pabellones del museo
// (`deidades`, `gastronomia`, `fiestas`, `home`, `bienvenida`).
import { STATION_WORLD_DIRECTIONS } from './vrNavigation.js';

/**
 * Posición fija del espectador: exactamente en el centro del museo, a la altura de los ojos.
 * Es la misma en la Experiencia 2D y en el modo visor VR; la vista solo gira, nunca se desplaza.
 *
 * Coordenadas `[x, y, z]` en metros:
 * - `x = 0`: centro horizontal Este-Oeste.
 * - `y = 1.6`: altura aproximada de los ojos de una persona de pie (1.60 m).
 * - `z = 0`: centro horizontal Norte-Sur.
 * `Object.freeze` impide mutaciones accidentales en tiempo de ejecución.
 */
export const VIEWER_CENTER = Object.freeze([0, 1.6, 0]);

/**
 * Distancia del objetivo de OrbitControls frente a la cámara (solo define hacia dónde se mira).
 *
 * ¿Por qué tan pequeño (0.1 metros = 10 cm)?
 * Porque `OrbitControls` normalmente orbita alrededor de un objeto lejano; al
 * poner su `target` muy cerquita frente a los ojos, girar con el mouse se siente
 * como girar la propia cabeza desde el centro de la habitación.
 */
export const LOOK_RADIUS = 0.1;

// Inclinación al mirar cada sala desde el centro (positivo = hacia arriba).
// Cada valor está en radianes calculados con `Math.atan2(alturaRelativa, distanciaHorizontal)`:
const STATION_PITCH = {
  // Menú principal: centro del panel (Y = 2.30 m) a 3.75 m del centro.
  // Diferencia vertical = `2.3 - 1.6 = 0.7 m` hacia arriba; `atan2(0.7, 3.75)` da
  // exactamente el ángulo de elevación para que el panel quede centrado en pantalla.
  home: Math.atan2(2.3 - VIEWER_CENTER[1], 3.75),
  // Alias en español para el mismo panel de Bienvenida.
  bienvenida: Math.atan2(2.3 - VIEWER_CENTER[1], 3.75)
};

// Inclinación vertical por defecto para el resto de las salas: 3 grados hacia arriba
// (convertidos a radianes porque todas las funciones trigonométricas en JS usan radianes).
const DEFAULT_PITCH = THREE.MathUtils.degToRad(3);

/**
 * Vista inicial de la Experiencia 2D: hacia Bienvenida (+Z), apenas por encima del horizonte.
 * Con `yaw = 0`, `sin(0) = 0` y `cos(0) = 1`, por lo que apunta directo hacia `+Z`.
 */
export function initialLookTarget() {
  return lookTargetFromAngles(0, DEFAULT_PITCH);
}

/**
 * Calcula el punto 3D `[x, y, z]` al que debe mirar `OrbitControls` (su `target`)
 * a partir de una dirección angular `(yaw, pitch)` medida desde `VIEWER_CENTER`.
 *
 * @param {number} yaw - Giro horizontal en radianes (`0` mira a `+Z`, `π/2` a `+X`).
 * @param {number} pitch - Inclinación vertical en radianes (`> 0` arriba, `< 0` abajo).
 * @returns {number[]} Coordenadas `[x, y, z]` del punto objetivo a distancia `LOOK_RADIUS`.
 */
export function lookTargetFromAngles(yaw, pitch) {
  // `cos(pitch)` proyecta el radio sobre el plano horizontal (cuando miras muy
  // arriba o muy abajo, el desplazamiento horizontal se encoge, como en una esfera).
  const cp = Math.cos(pitch);

  // Convertimos coordenadas esféricas `(LOOK_RADIUS, yaw, pitch)` a cartesianas `[x, y, z]`
  // y les sumamos la posición del centro del visitante (`VIEWER_CENTER`):
  return [
    // Desplazamiento en X (Este-Oeste)
    VIEWER_CENTER[0] + Math.sin(yaw) * cp * LOOK_RADIUS,
    // Desplazamiento en Y (Arriba-Abajo)
    VIEWER_CENTER[1] + Math.sin(pitch) * LOOK_RADIUS,
    // Desplazamiento en Z (Norte-Sur)
    VIEWER_CENTER[2] + Math.cos(yaw) * cp * LOOK_RADIUS
  ];
}

/**
 * Devuelve los ángulos `{ yaw, pitch }` con los que se ve cada sala desde el
 * centro del museo, o `null` si el identificador `stationId` no existe.
 */
export function stationLookAngles(stationId) {
  // Buscamos el vector cardinal `[dx, dy, dz]` de la estación solicitada.
  const d = STATION_WORLD_DIRECTIONS[stationId];

  // Si pasaron un ID desconocido, devolvemos `null` en lugar de fallar.
  if (!d) return null;

  // Calculamos `yaw` con `Math.atan2(x, z)` para que coincida con la convención
  // de `lookTargetFromAngles`, y elegimos la inclinación específica de la estación
  // si existe en `STATION_PITCH`, o `DEFAULT_PITCH` si es `undefined` (operador `??`).
  return { yaw: Math.atan2(d[0], d[2]), pitch: STATION_PITCH[stationId] ?? DEFAULT_PITCH };
}

/**
 * Operación inversa a `lookTargetFromAngles`: dado un vector 3D de dirección
 * cualquiera `{ x, y, z }` (no necesariamente normalizado), extrae sus ángulos
 * `{ yaw, pitch }` en radianes.
 */
export function anglesFromDirection(dir) {
  // Calculamos la longitud 3D del vector. El `|| 1` evita dividir entre 0 si
  // llegara un vector nulo `{ x: 0, y: 0, z: 0 }`.
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;

  // - `yaw`: ángulo en el plano horizontal XZ (`atan2(x, z)`).
  // - `pitch`: ángulo vertical obtenido con arcoseno de `y / len`.
  //   Usamos `clamp(..., -1, 1)` porque por precisión flotante `dir.y / len`
  //   podría dar `1.0000000000000002`, lo que haría que `Math.asin` devolviera `NaN`.
  return { yaw: Math.atan2(dir.x, dir.z), pitch: Math.asin(THREE.MathUtils.clamp(dir.y / len, -1, 1)) };
}

/**
 * Calcula la diferencia angular más corta para ir desde el ángulo `from` hasta
 * el ángulo `to` (ambos en radianes), siempre dentro del rango `[-π, π]`.
 *
 * Ejemplo intuitivo: si estás en `350°` y quieres ir a `10°`, una resta simple
 * daría `-340°` (dar casi toda la vuelta), pero esta fórmula devuelve `+20°`!
 */
export function shortestAngle(from, to) {
  // Al pasar la diferencia `(to - from)` por `sin` y `cos` y reconstruir con `atan2`,
  // eliminamos automáticamente vueltas completas de `2π` y quedamos en `[-π, π]`.
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
