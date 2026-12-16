/**
 * ============================================================================
 * EPISODIO: CREANDO NUESTRO PROPIO "CSS GRID" EN METROS PARA PANELES 3D (panelGrid.js)
 * ============================================================================
 *
 * ¡Hola y bienvenidos! Si vienes del desarrollo web tradicional (HTML + CSS),
 * seguramente estás acostumbrado a usar `display: grid` o `flexbox` para
 * acomodar botones y textos sin que se encimen.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En Three.js y React Three Fiber NO existe CSS para mallas 3D: cada panel,
 * botón o texto vive en un espacio 3D medido en METROS, y las coordenadas
 * locales de un plano tienen su origen `(0, 0)` justo en el CENTRO (no en la
 * esquina superior izquierda como en HTML).
 *
 * Si calculáramos las posiciones `[x, y, z]` a mano con números mágicos en cada
 * panel, al cambiar el tamaño de un botón todo se desacomodaría o se encimaría.
 * Este archivo resuelve ese problema de raíz: implementa un mini motor de
 * cuadrícula (como CSS Grid con unidades `fr`) que reparte un ancho o alto en
 * metros y devuelve coordenadas exactas listas para pasar a `position={[x, y, z]}`.
 *
 * CONCEPTOS CLAVE QUE APRENDES AQUÍ:
 * - Coordenadas 3D centradas en el origen: en un panel de ancho `W` y alto `H`,
 *   el eje X va de `-W/2` (izquierda) a `+W/2` (derecha), y el eje Y va de
 *   `+H/2` (arriba) a `-H/2` (abajo).
 * - Expresiones regulares (RegExp) para validar y extraer números de textos
 *   como `'1fr'` o `'2.5fr'`.
 * - Programación funcional en JS con `.map()` y `.reduce()`.
 * - Desestructuración con valores por defecto en parámetros de funciones.
 * - Diseño de sistemas de layout consistentes (`panelLayout`): todos los paneles
 *   del museo comparten exactamente la misma barra superior (Menú | Título | X).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * Lo importan los paneles flotantes 3D del museo (`WixarikaWelcomeDashboard`,
 * `WixarikaVRBookPanel`, `WixarikaVRVideoPanel`, `WixarikaArtworkModal`,
 * `WixarikaVRTutorialPanel`, etc.) para colocar encabezados, columnas de tarjetas,
 * filas de texto y botones de navegación sin solapamientos.
 *
 * Resumen original:
 * - Los paneles no son responsivos: tienen un tamaño fijo en metros. Para que
 *   nada se encime, cada elemento se coloca en una celda calculada aquí en
 *   lugar de escribir coordenadas a mano.
 * - Una pista es un número (metros fijos) o un texto 'Nfr' (parte proporcional
 *   del espacio que sobra).
 * ============================================================================
 */

/**
 * Función auxiliar interna (no exportada) que interpreta ("parsea") una pista
 * individual de la cuadrícula.
 *
 * @param {number|string} track - Puede ser un número en metros (ej. `0.42`)
 *   o una cadena con sufijo `fr` (ej. `'1fr'`, `'1.5fr'`).
 * @returns {{ fixed: number, fr: number }} Objeto normalizado donde una de las
 *   dos propiedades lleva el valor y la otra vale `0`.
 */
function parseTrack(track) {
  // Si el usuario pasó un número directo (ej. 0.42 metros), es una pista fija:
  // ocupa exactamente esa medida y 0 fracciones del espacio sobrante.
  if (typeof track === 'number') return { fixed: track, fr: 0 };

  // Si no es número, esperamos un texto con el formato "<número>fr", por ejemplo "1fr" o "0.5fr".
  // Desglosando la expresión regular `/^(\d*\.?\d+)fr$/`:
  //   ^         -> inicio de la cadena
  //   (\d*\.?\d+) -> grupo de captura 1: dígitos opcionales, punto decimal opcional, y al menos un dígito
  //   fr        -> las letras literales "fr"
  //   $         -> fin de la cadena
  // `String(track).trim()` convierte a texto y quita espacios sobrantes al inicio/fin.
  const m = /^(\d*\.?\d+)fr$/.exec(String(track).trim());

  // Si la expresión regular no encontró coincidencia (`m` es `null`), lanzamos
  // un error descriptivo de inmediato para atrapar fallos durante desarrollo.
  if (!m) throw new Error(`Pista de cuadrícula no válida: ${track}`);

  // `m[1]` contiene el texto numérico capturado (ej. "1.5"); `Number(m[1])` lo
  // convierte en número real. Esta pista no tiene parte fija (`fixed: 0`).
  return { fixed: 0, fr: Number(m[1]) };
}

/**
 * Motor principal de reparto lineal: toma una longitud `total` (en metros) y
 * la divide entre las pistas indicadas en `tracks`.
 *
 * Devuelve un arreglo con un objeto por cada pista, midiendo desde el borde
 * inicial (`0`) hacia adentro:
 *   - `start`: dónde empieza la celda (en metros desde el borde inicial)
 *   - `end`: dónde termina la celda
 *   - `size`: tamaño final calculado de la celda (en metros)
 *   - `center`: punto medio de la celda (ideal para centrar mallas 3D)
 *
 * Nota sobre el tercer parámetro `{ gap = 0, padStart = 0, padEnd = 0 } = {}`:
 * Usamos desestructuración con valores por defecto Y además `= {}` al final.
 * Así, si alguien llama `splitTracks(3, ['1fr', '1fr'])` sin pasar opciones,
 * JavaScript no falla al intentar leer `gap` de `undefined`.
 */
export function splitTracks(total, tracks, { gap = 0, padStart = 0, padEnd = 0 } = {}) {
  // Paso 1: Convertimos cada pista cruda (`0.42` o `'1fr'`) a `{ fixed, fr }`.
  const parsed = tracks.map(parseTrack);

  // Paso 2: Sumamos cuántos metros fijos se pidieron en total usando `.reduce()`.
  // `s` es el acumulador (inicia en 0) y `t` es cada pista parseada.
  const fixedSum = parsed.reduce((s, t) => s + t.fixed, 0);

  // Paso 3: Sumamos cuántas unidades proporcionales `fr` hay en total
  // (por ejemplo, `['1fr', '2fr']` suma `3`).
  const frSum = parsed.reduce((s, t) => s + t.fr, 0);

  // Paso 4: Calculamos el espacio libre sobrante que podrán repartirse las pistas `fr`.
  // Al total le restamos:
  //   - `padStart` y `padEnd` (los márgenes interiores en ambos extremos)
  //   - `gap * Math.max(0, tracks.length - 1)` (el espacio entre pistas; si hay N pistas,
  //     hay N-1 huecos entre ellas, y `Math.max(0, ...)` evita negativos si `tracks` está vacío)
  //   - `fixedSum` (el espacio ya ocupado por las pistas fijas)
  const free = total - padStart - padEnd - gap * Math.max(0, tracks.length - 1) - fixedSum;

  // Paso 5: Calculamos cuántos metros vale exactamente `1fr`.
  // Si hay pistas `fr` (`frSum > 0`), dividimos el espacio libre (nunca menor a 0
  // gracias a `Math.max(0, free)`) entre `frSum`. Si no hay `fr`, vale 0.
  const frSize = frSum > 0 ? Math.max(0, free) / frSum : 0;

  // Paso 6: Creamos un cursor que inicia justo después del margen inicial (`padStart`)
  // y va avanzando conforme colocamos cada celda una tras otra.
  let cursor = padStart;

  // Paso 7: Recorremos las pistas parseadas y generamos la geometría de cada celda.
  return parsed.map((t) => {
    // Tamaño real de esta celda = su parte fija + su proporción de espacio libre.
    const size = t.fixed + t.fr * frSize;
    // Construimos el objeto descriptivo de la celda con inicio, fin, tamaño y centro.
    const cell = { start: cursor, end: cursor + size, size, center: cursor + size / 2 };
    // Avanzamos el cursor al punto donde empezará la siguiente celda (tamaño + hueco).
    cursor += size + gap;
    // Retornamos la celda calculada para incluirla en el arreglo resultante.
    return cell;
  });
}

/**
 * Calcula FILAS de arriba hacia abajo dentro de un panel de altura `height`
 * centrado en `y = 0` (sistema de coordenadas estándar de Three.js donde +Y es arriba).
 *
 * ¿Cómo convierte las coordenadas?
 * En Three.js el borde superior de un plano está en `+height / 2` y el borde
 * inferior está en `-height / 2`. Por eso restamos `c.start`, `c.end` y `c.center`
 * a `height / 2` para ir bajando desde arriba hacia abajo.
 *
 * Devuelve por cada fila: `{ top, bottom, y (centro vertical), height }`.
 */
export function gridRows(height, tracks, opts) {
  // Delegamos el cálculo lineal a `splitTracks` y mapeamos cada celda `c` al eje Y 3D.
  return splitTracks(height, tracks, opts).map((c) => ({
    // Borde superior de la fila en coordenadas locales Y del panel.
    top: height / 2 - c.start,
    // Borde inferior de la fila en coordenadas locales Y del panel.
    bottom: height / 2 - c.end,
    // Centro vertical de la fila (donde normalmente posicionas un botón o texto centrado).
    y: height / 2 - c.center,
    // Alto útil de la fila en metros.
    height: c.size
  }));
}

/**
 * Calcula COLUMNAS de izquierda a derecha dentro de un panel de ancho `width`
 * centrado en `x = 0` (sistema de coordenadas estándar de Three.js donde +X es derecha).
 *
 * ¿Cómo convierte las coordenadas?
 * En Three.js el borde izquierdo de un plano está en `-width / 2` y el derecho
 * en `+width / 2`. Por eso sumamos `c.start`, `c.end` y `c.center` a `-width / 2`
 * para avanzar de izquierda a derecha.
 *
 * Devuelve por cada columna: `{ left, right, x (centro horizontal), width }`.
 */
export function gridCols(width, tracks, opts) {
  // Delegamos el cálculo lineal a `splitTracks` y mapeamos cada celda `c` al eje X 3D.
  return splitTracks(width, tracks, opts).map((c) => ({
    // Borde izquierdo de la columna en coordenadas locales X del panel.
    left: -width / 2 + c.start,
    // Borde derecho de la columna en coordenadas locales X del panel.
    right: -width / 2 + c.end,
    // Centro horizontal de la columna (listo para `position={[col.x, row.y, z]}`).
    x: -width / 2 + c.center,
    // Ancho útil de la columna en metros.
    width: c.size
  }));
}

// ============================================================================
// CONSTANTES DE DISEÑO PARA LA BARRA SUPERIOR ESTÁNDAR DE LOS PANELES 3D
// Todas las medidas están expresadas en METROS dentro del mundo VR.
// ============================================================================

/** Margen interior estándar (0.10 m = 10 cm) entre el borde del panel y su contenido. */
export const PANEL_PAD = 0.10;

/** Altura fija (0.42 m = 42 cm) de la barra superior donde viven Menú, título y botón X. */
export const PANEL_HEADER_HEIGHT = 0.42;

/** Separación vertical (0.08 m = 8 cm) entre la barra superior y el cuerpo del panel. */
export const PANEL_HEADER_GAP = 0.08;

/** Tamaño `[ancho, alto]` en metros del botón "Menú" en la esquina superior izquierda. */
export const MENU_BUTTON_SIZE = [0.92, 0.30];

/** Tamaño (diámetro/lado en metros) del botón de cierre "X" en la esquina superior derecha. */
export const CLOSE_BUTTON_SIZE = 0.42;

/**
 * Calcula el esqueleto común de cualquier panel 3D del museo:
 *   +------------------------------------------+
 *   |  [ Menú ]       Título            [ X ]  |  <- fila `header`
 *   |  --------------------------------------  |  <- línea dorada en `dividerY`
 *   |                                          |
 *   |              Cuerpo (`body`)             |  <- fila `body` ('1fr')
 *   +------------------------------------------+
 *
 * Como el botón Menú, el título y el botón X comparten la misma fila (`header.y`),
 * garantizamos que siempre queden perfectamente alineados a la misma altura.
 *
 * @param {number} width - Ancho total del panel en metros.
 * @param {number} height - Alto total del panel en metros.
 * @returns {object} Coordenadas listas para usar en JSX 3D (`header`, `body`,
 *   `menu`, `close`, `title`, `titleCenteredWidth`, `dividerY`).
 */
export function panelLayout(width, height) {
  // Dividimos la altura del panel en 2 filas:
  //   1. `header`: altura fija `PANEL_HEADER_HEIGHT`
  //   2. `body`: `'1fr'`, es decir, todo el alto restante del panel
  // Usamos desestructuración de arreglo `[header, body]` para nombrar ambas filas.
  const [header, body] = gridRows(height, [PANEL_HEADER_HEIGHT, '1fr'], {
    gap: PANEL_HEADER_GAP,
    padStart: PANEL_PAD,
    // Damos 4 cm extra de respiro en el borde inferior (`PANEL_PAD + 0.04`).
    padEnd: PANEL_PAD + 0.04
  });

  // Dividimos el ancho de la cabecera en 3 columnas:
  //   1. `menuCol`: ancho exacto del botón Menú (`MENU_BUTTON_SIZE[0]`)
  //   2. `titleCol`: `'1fr'`, todo el espacio central libre para el título
  //   3. `closeCol`: ancho del botón X más 4 cm de respiro visual (`CLOSE_BUTTON_SIZE + 0.04`)
  const [menuCol, titleCol, closeCol] = gridCols(width, [MENU_BUTTON_SIZE[0], '1fr', CLOSE_BUTTON_SIZE + 0.04], {
    gap: 0.16,
    padStart: PANEL_PAD + 0.04,
    padEnd: PANEL_PAD + 0.04
  });

  // Retornamos un objeto limpio con todas las zonas y puntos clave ya calculados.
  return {
    // Geometría completa de la fila superior (`top`, `bottom`, `y`, `height`).
    header,
    // Geometría completa del área de contenido (`top`, `bottom`, `y`, `height`).
    body,
    // Coordenada `[x, y]` exacta para el botón "Menú".
    menu: { x: menuCol.x, y: header.y },
    // Coordenada `[x, y]` exacta para el botón de cerrar "X".
    close: { x: closeCol.x, y: header.y },
    // Coordenada y ancho máximo disponible dentro de la columna central del título.
    title: { x: titleCol.x, y: header.y, width: titleCol.width },
    // Ancho para un título centrado en x = 0 sin tocar el botón Menú ni la X.
    // ¿Por qué `2 * Math.min(-titleCol.left, titleCol.right)`?
    // Porque el botón Menú (0.92 m) es más ancho que el botón X (0.42 m), así que
    // `titleCol` no es simétrica respecto a `x = 0`. Tomamos la distancia menor
    // desde `x = 0` hacia cualquiera de sus dos bordes y la duplicamos para obtener
    // el mayor ancho simétrico seguro centrado en `x = 0`.
    titleCenteredWidth: 2 * Math.min(-titleCol.left, titleCol.right),
    // Posición Y de la línea dorada decorativa: justo a la mitad del hueco
    // (`PANEL_HEADER_GAP / 2`) debajo de la barra superior (`header.bottom`).
    dividerY: header.bottom - PANEL_HEADER_GAP / 2
  };
}
