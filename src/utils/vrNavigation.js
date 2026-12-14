/* ============================================================================
 * 🎬 EPISODIO: Brújula 3D y giro más corto en Three.js (Trigonometría fácil)
 * Archivo: src/utils/vrNavigation.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Bienvenidos a la brújula del Museo Virtual Wixárika!
 *
 * En BiblioVR, el visitante está parado en el centro exacto de la sala y gira
 * sobre su propio eje para explorar los distintos pabellones culturales que lo
 * rodean (como si estuviera en el centro de una rosa de los vientos).
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Este módulo cumple dos funciones fundamentales de navegación 3D:
 * 1. Define `STATION_WORLD_DIRECTIONS`: el mapa de hacia qué punto cardinal
 *    mira cada estación/pabellón del museo (`deidades`, `gastronomia`,
 *    `fiestas`, `home` / `bienvenida`).
 * 2. Implementa `computeShortestYawDelta(currentDir, desiredDir)`: calcula el
 *    ángulo horizontal exacto (y siempre por el camino MÁS CORTO, nunca dando
 *    una vuelta innecesaria de 300° cuando bastaban -60°) que necesita girar
 *    la cámara o el rig VR para quedar viendo frente a un pabellón.
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - Sistema de coordenadas de mano derecha en Three.js (`[x, y, z]`):
 *   * `+X` es Este (derecha), `-X` es Oeste (izquierda).
 *   * `+Y` es Arriba (eje vertical alrededor del cual giramos la cabeza).
 *   * `-Z` es Norte (hacia el fondo), `+Z` es Sur (hacia el frente).
 * - Normalización de vectores 2D con `Math.hypot(x, z)`: convertir cualquier
 *   vector a longitud 1 (vector unitario) para trabajar solo con su dirección.
 * - Producto punto (dot product -> coseno) y producto cruz en 2D (seno) +
 *   `Math.atan2(sin, cos)`: la fórmula de oro en videojuegos y VR para obtener
 *   el ángulo con signo más corto entre dos direcciones dentro de `[-π, π]`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - `STATION_WORLD_DIRECTIONS` se usa en `src/utils/viewerCenter.js` (para
 *   calcular los ángulos de cámara en Experiencia 2D) y en
 *   `src/components/MuseumScene.jsx` (para orientar al visitante al cambiar de
 *   estación).
 * - `computeShortestYawDelta` se usa en `src/components/MuseumScene.jsx` para
 *   rotar el rig de WebXR/VR hacia el pabellón elegido sin marear al usuario.
 * - Ambas exportaciones se verifican con pruebas unitarias en
 *   `src/components/wixarika/wixarika.test.jsx`.
 * ============================================================================
 */

// Direcciones horizontales cardinales de cada pabellón desde el centro del museo [0, 0, 0].
// Cada arreglo representa un vector unitario `[x, y, z]` en el plano del piso (`y = 0`):
export const STATION_WORLD_DIRECTIONS = {
  // Pabellón de Deidades: ubicado en el muro Norte (eje Z negativo).
  deidades: [0, 0, -1],     // Muro Norte (-Z)
  // Pabellón de Gastronomía: ubicado en el muro Este (eje X positivo).
  gastronomia: [1, 0, 0],   // Muro Este (+X)
  // Pabellón de Fiestas y Tradiciones: ubicado en el muro Oeste (eje X negativo).
  fiestas: [-1, 0, 0],      // Muro Oeste (-X)
  // Estación de Bienvenida / Menú Principal: ubicada hacia el Sur (eje Z positivo).
  home: [0, 0, 1],          // Bienvenida / Menú Principal (+Z)
  // Alias semántico en español que apunta a la misma dirección que `home`.
  bienvenida: [0, 0, 1]
};

/**
 * Calcula el giro horizontal mínimo (delta yaw en radianes, rango [-π, π]) alrededor del eje +Y
 * necesario para alinear la dirección horizontal actual de la mirada `currentDir` con `desiredDir`.
 *
 * Imagina que miras el museo desde arriba (en el plano XZ):
 * - Si el resultado es positivo, giras hacia la izquierda (sentido antihorario en +Y).
 * - Si el resultado es negativo, giras hacia la derecha (sentido horario en +Y).
 * - Si ya miras exactamente en esa dirección, devuelve `0`.
 */
export function computeShortestYawDelta(currentDir, desiredDir) {
  // Extraemos únicamente las componentes horizontales `(x, z)` de ambos vectores,
  // ignorando `y` (la inclinación arriba/abajo), porque solo queremos girar en horizontal (yaw).
  const cx = currentDir.x;
  const cz = currentDir.z;
  const dx = desiredDir.x;
  const dz = desiredDir.z;

  // Calculamos la longitud (magnitud euclidiana: √(x² + z²)) de cada vector horizontal
  // usando `Math.hypot`, que además evita problemas de desbordamiento numérico.
  const cLen = Math.hypot(cx, cz);
  const dLen = Math.hypot(dx, dz);

  // Caso borde: si alguno de los dos vectores casi no tiene componente horizontal
  // (por ejemplo, si el usuario está mirando directo al techo o al piso, donde x≈0 y z≈0),
  // no hay una dirección horizontal definida, así que devolvemos 0 radianes (sin giro).
  if (cLen < 1e-4 || dLen < 1e-4) return 0;

  // Normalizamos ambos vectores dividiendo por su longitud para obtener vectores
  // unitarios (longitud = 1). Esto hace que el producto punto y cruz nos den
  // directamente `cos(delta)` y `sin(delta)` exactos.
  const ncx = cx / cLen;
  const ncz = cz / cLen;
  const ndx = dx / dLen;
  const ndz = dz / dLen;

  // En coordenadas derechas de Three.js, RotateY(theta) transforma (x, z) -> (x cos + z sin, -x sin + z cos)
  // Despejando esa rotación entre el vector actual `(ncx, ncz)` y el deseado `(ndx, ndz)`:
  // - `sinDelta` es la componente Y del producto cruz 2D (nos da el seno y el signo del giro).
  const sinDelta = ncz * ndx - ncx * ndz;
  // - `cosDelta` es el producto punto 2D (nos dice qué tan alineados están los dos vectores).
  const cosDelta = ncx * ndx + ncz * ndz;

  // `Math.atan2(seno, coseno)` reconstruye el ángulo exacto en radianes dentro
  // del rango `[-π, π]` (-180° a +180°), garantizando SIEMPRE el camino más corto.
  return Math.atan2(sinDelta, cosDelta);
}
