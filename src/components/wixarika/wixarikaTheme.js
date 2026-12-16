/**
 * ============================================================================
 * EPISODIO: SISTEMA DE DISEÑO WIXÁRIKA + MATEMÁTICAS DE ERGONOMÍA VR Y WCAG (wixarikaTheme.js)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a uno de los archivos más ricos e interesantes de todo
 * BiblioVR (Museo Virtual Wixárika)!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Aquí NO solo guardamos colores bonitos: este archivo es el **Sistema de Diseño**
 * (*Design System*) completo de nuestra interfaz 3D, uniendo dos mundos:
 *   1. **Identidad cultural Wixárika**: cada familia de color nace de un elemento
 *      sagrado de la cosmovisión del pueblo Wixárika (Huichol) de Nayarit.
 *   2. **Ingeniería de accesibilidad y ergonomía VR**: incluye fórmulas matemáticas
 *      reales de trigonometría (norma ISO 9241-210 para tamaño angular en WebXR)
 *      y de luminancia/contraste (norma internacional WCAG 2.1 niveles AA y AAA)
 *      para verificar con números —no "a ojo"— que los botones y textos sean
 *      cómodos de leer para todos los visitantes de la biblioteca, incluidos
 *      adultos mayores.
 *
 * CONCEPTOS CLAVE QUE APRENDES AQUÍ:
 * - **Design Tokens**: centralizar colores y variantes en objetos JS para que
 *   toda la aplicación mantenga coherencia visual y sea fácil de actualizar.
 * - **Tamaño angular en Realidad Virtual**: en 3D no importa solo cuántos
 *   centímetros mide un botón, sino a qué DISTANCIA está de tus ojos. Un botón
 *   de 20 cm a 2 metros se ve igual que uno de 40 cm a 4 metros. Para medirlo
 *   se usan grados visuales con `Math.atan` y `Math.tan`.
 * - **Contraste WCAG 2.1**: cómo convertir un color hexadecimal (`#RRGGBB`) en
 *   canales RGB, eliminar la curva gamma sRGB para obtener luz lineal, calcular
 *   la luminancia relativa percibida por el ojo humano y sacar el ratio de
 *   contraste (ej. `14.5:1`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Todos los componentes 3D (`WixarikaVRButton`, `WixarikaVRCard`,
 *   `WixarikaVRFloatingPanel`, `WixarikaWelcomeDashboard`, `TsikuriDiamond`, etc.)
 *   importan `WIXARIKA_COLORS`, `VR_TYPOGRAPHY_PALETTE` y `WIXARIKA_VARIANTS`.
 * - La suite de pruebas automatizadas (Vitest) ejecuta `verifyAngularCompliance`
 *   y `verifyWcagCompliance` para garantizar que los componentes del museo
 *   cumplan objetivamente los estándares de legibilidad y contraste.
 *
 * Notas originales del sistema de diseño:
 * - Basado en la cosmovisión y arte sagrado del pueblo Wixárika (Huichol) de Nayarit:
 *   - Tatewari (Abuelo Fuego): Ámbar solar, oro brillante y fuego ceremonial
 *   - Tayau (Padre Sol): Luz dorada y amarillo intenso
 *   - Hikuri (Peyote sagrado): Verde esmeralda y menta ceremonial
 *   - Tatei Haramara (Madre Océano / Lluvia): Turquesa pacífico y azul sagrado
 *   - Kauyumari (Venado Azul mensajero): Violeta e índigo místico
 *   - Wirikuta (Tierra sagrada y noche de desierto): Obsidiana profunda de alto contraste
 * - Normativas de Accesibilidad y Ergonomía VR:
 *   - WCAG 2.1 Nivel AAA: Ratio de contraste >= 7:1 para textos y elementos críticos.
 *   - ISO 9241-210 & WebXR: Tamaño angular de objetivos de mirada >= 1.5° (óptimo 2.5° - 4.5°).
 *   - Legibilidad de texto: Altura angular >= 0.5° (30 arcmin) para cuerpo y >= 1.0° para encabezados.
 * ============================================================================
 */

// ============================================================================
// 1. PALETA CROMÁTICA SAGRADA WIXÁRIKA
// ============================================================================
// Este objeto agrupa los "tokens" de color primitivos. Cada familia tiene
// distintos niveles de intensidad (`base`, `bright`, `light`, `glow`, `dark`)
// para usarlos en fondos, bordes, brillos emisivos (emissive) y estados hover.
export const WIXARIKA_COLORS = {
  // Tatewari - Abuelo Fuego / Fuego Sagrado: tonos ámbar y naranja cálido
  tatewari: {
    base: '#d97706',      // Ámbar intenso
    bright: '#f59e0b',    // Fuego ceremonial
    light: '#fbbf24',     // Resplandor cálido
    glow: '#f97316',      // Llama viva
    dark: '#78350f'       // Sombra brasa profunda
  },
  // Tayau - Padre Sol: amarillos dorados de altísima visibilidad sobre fondos oscuros
  tayau: {
    base: '#eab308',      // Oro solar base
    bright: '#fde047',    // Amarillo solar puro (14:1 vs obsidiana)
    light: '#fef08a',     // Luz solar suave
    accent: '#ca8a04'     // Acento ocre dorado
  },
  // Hikuri - Peyote Sagrado / Medicina: gama de verdes esmeralda y menta
  hikuri: {
    base: '#059669',      // Verde profundo
    bright: '#10b981',    // Esmeralda sagrada
    light: '#34d399',     // Menta luminosa (10:1 vs obsidiana)
    glow: '#6ee7b7',      // Brillo menta claro
    dark: '#064e3b'       // Verde noche ceremonial
  },
  // Haramara - Océano, Lluvia y Manantiales: azules y turquesas de agua
  haramara: {
    base: '#0284c7',      // Azul océano
    bright: '#38bdf8',    // Turquesa cielo (9:1 vs obsidiana)
    light: '#7dd3fc',     // Azul claro luminoso
    glow: '#06b6d4',      // Resplandor agua
    dark: '#0c4a6e'       // Azul marino abisal
  },
  // Kauyumari - Venado Azul / Guía Espiritual: índigos y violetas místicos
  kauyumari: {
    base: '#6366f1',      // Índigo ceremonial
    bright: '#818cf8',    // Violeta venado
    light: '#a5b4fc',     // Lavanda luminosa
    dark: '#312e81'       // Índigo profundo nocturno
  },
  // Coral Sagrado / Sangre Ritual: rojos usados para alertas, cierres y acentos vivos
  coral: {
    base: '#dc2626',      // Rojo ceremonial base
    bright: '#ef4444',    // Rojo brillante de alerta
    light: '#f87171',     // Rojo claro para brillo/hover
    glow: '#fb7185'       // Resplandor coral
  },
  // Wirikuta - Noche Sagrada del Desierto (Fondo de Alto Contraste para paneles oscuros)
  obsidian: {
    deep: '#040711',      // Negro abisal
    surface: '#070a14',   // Superficie principal de paneles (95% opaco)
    elevated: '#0f172a',  // Capa elevada de tarjetas
    border: '#1e293b',    // Borde sutil
    glass: 'rgba(7, 10, 20, 0.94)' // Fondo semitransparente para overlays HTML/HUD
  },
  // Neutrales de Alto Contraste (WCAG AAA) - Paleta estricta de 2 colores (#ffffff y #fde047)
  // Mantener solo 2 colores de texto sobre obsidiana reduce la fatiga visual en VR
  // y conserva alias semánticos (`solar`, `turquoise`, `hikuri`, `muted`) para no
  // romper componentes antiguos que pedían esos nombres.
  text: {
    primary: '#ffffff',   // Color 1: Blanco absoluto (18:1 vs superficie obsidiana)
    secondary: '#fde047', // Color 2: Oro sagrado cálido (14:1 vs superficie obsidiana)
    solar: '#fde047',     // Alias Color 2
    turquoise: '#ffffff', // Mapeado a Color 1
    hikuri: '#fde047',    // Mapeado a Color 2
    muted: '#fde047'      // Mapeado a Color 2
  }
};

// ============================================================================
// PALETA TIPOGRÁFICA ESTRICTA DE 2 COLORES PARA VR
// ============================================================================
// Versión directa y explícita de los 2 colores permitidos para tipografía sobre
// superficies oscuras en Realidad Virtual.
export const VR_TYPOGRAPHY_PALETTE = {
  primary: '#ffffff',   // Color 1: Blanco Puro (Títulos, términos clave, botones principales)
  secondary: '#fde047'  // Color 2: Oro Sagrado (Subtítulos, viñetas, metadatos y cotas)
};

// ============================================================================
// 2. VARIANTES TEMÁTICAS PARA COMPONENTES
// ============================================================================
// Mientras `WIXARIKA_COLORS` guarda colores sueltos, `WIXARIKA_VARIANTS` define
// "recetas" completas listas para aplicar a un botón o tarjeta 3D pasando solo
// una prop como `variant="solar"` o `variant="cantera"`.
//
// Cada variante especifica todos los estados interactivos:
//   - `bgIdle` / `bgHover` / `bgActive`: color de fondo en reposo, al apuntar y al pulsar.
//   - `borderColor` / `borderGlow`: color del marco normal y cuando brilla al seleccionarse.
//   - `textColor` / `accentColor`: color del texto e ícono principal.
//   - `fuseColor`: color del anillo de carga por mirada (gaze fuse / dwell click en VR).
//   - `chaquiraBeads`: arreglo de 4 colores inspirados en las cuentas de chaquira wixárika
//     para decorar esquinas y marcos ceremoniales.
export const WIXARIKA_VARIANTS = {
  // Variante cálida de fuego y ámbar (ideal para acciones principales y destacados)
  solar: {
    id: 'solar',
    name: 'Tatewari (Fuego Sagrado)',
    bgIdle: '#0b101d',
    bgHover: '#1c1917',
    bgActive: '#78350f',
    borderColor: '#f59e0b',
    borderGlow: '#fbbf24',
    textColor: '#fef08a',
    accentColor: '#f59e0b',
    fuseColor: '#fbbf24',
    chaquiraBeads: ['#f59e0b', '#ef4444', '#fde047', '#ffffff']
  },
  // Variante azul oceánica (ideal para navegación informativa y guías)
  water: {
    id: 'water',
    name: 'Tatei Haramara (Océano Sagrado)',
    bgIdle: '#071322',
    bgHover: '#0c223a',
    bgActive: '#0369a1',
    borderColor: '#38bdf8',
    borderGlow: '#7dd3fc',
    textColor: '#ffffff',
    accentColor: '#38bdf8',
    fuseColor: '#06b6d4',
    chaquiraBeads: ['#0284c7', '#38bdf8', '#fde047', '#ffffff']
  },
  // Variante verde esmeralda (ideal para confirmaciones, sabiduría y naturaleza)
  hikuri: {
    id: 'hikuri',
    name: 'Hikuri (Sabiduría y Medicina)',
    bgIdle: '#061614',
    bgHover: '#062c23',
    bgActive: '#047857',
    borderColor: '#10b981',
    borderGlow: '#34d399',
    textColor: '#ffffff',
    accentColor: '#34d399',
    fuseColor: '#10b981',
    chaquiraBeads: ['#059669', '#34d399', '#f59e0b', '#ffffff']
  },
  // Variante violeta/índigo (ideal para contenido espiritual, multimedia o narrativo)
  kauyumari: {
    id: 'kauyumari',
    name: 'Kauyumari (Venado Azul)',
    bgIdle: '#0b0f24',
    bgHover: '#171c3d',
    bgActive: '#4338ca',
    borderColor: '#818cf8',
    borderGlow: '#a5b4fc',
    textColor: '#ffffff',
    accentColor: '#818cf8',
    fuseColor: '#6366f1',
    chaquiraBeads: ['#6366f1', '#38bdf8', '#fde047', '#ffffff']
  },
  // Variante oscura neutra de alto contraste (ideal para paneles contenedores)
  obsidian: {
    id: 'obsidian',
    name: 'Wirikuta (Obsidiana Sagrada)',
    bgIdle: '#070a14',
    bgHover: '#131b2e',
    bgActive: '#1e293b',
    borderColor: '#f59e0b',
    borderGlow: '#38bdf8',
    textColor: '#ffffff',
    accentColor: '#fde047',
    fuseColor: '#f59e0b',
    chaquiraBeads: ['#f59e0b', '#38bdf8', '#ffffff', '#ef4444']
  },
  // Variante roja para acciones de cierre, cancelación o advertencia
  danger: {
    id: 'danger',
    name: 'Alerta Ceremonial',
    bgIdle: '#1a0a0d',
    bgHover: '#331017',
    bgActive: '#991b1b',
    borderColor: '#ef4444',
    borderGlow: '#f87171',
    textColor: '#ffffff',
    accentColor: '#ef4444',
    fuseColor: '#f87171',
    chaquiraBeads: ['#ef4444', '#f59e0b', '#ffffff', '#b91c1c']
  },
  // Variante luminosa del museo (diseñada para destacar sobre los paneles de cantera clara)
  cantera: {
    id: 'cantera',
    name: 'Cantera Ceremonial (Tonalidad Clara Museo)',
    // Naranja de botón de la interfaz (mismo que "Menú principal") para que se lea como botón
    bgIdle: '#E5A00D',
    bgHover: '#f5b82e',
    bgActive: '#d18f06',
    borderColor: '#9a5b05',
    borderGlow: '#b45309',
    textColor: '#0B1A30',
    accentColor: '#0B1A30',
    fuseColor: '#0B1A30',
    chaquiraBeads: ['#c69214', '#b45309', '#0284c7', '#ffffff']
  }
};

// ============================================================================
// 3. MATEMÁTICAS DE TAMAÑO ANGULAR Y ERGONOMÍA VR (ISO 9241-210)
// ============================================================================
// ¿Por qué usamos trigonometría en una app de React?
// Imagina un triángulo isósceles formado por tu ojo (vértice) y los extremos
// superior e inferior de un botón 3D. Si lo partimos por la mitad horizontal,
// obtenemos un triángulo rectángulo con:
//   - cateto opuesto = size / 2
//   - cateto adyacente = distance
// Entonces `tan(theta / 2) = (size / 2) / distance`, de donde despejamos
// tanto el ángulo `theta` como el tamaño `size`.

/**
 * Calcula el tamaño angular en grados de un objeto observado a una distancia dada.
 * Fórmula: theta = 2 * arctan(size / (2 * distance)) * (180 / PI)
 *
 * @param {number} sizeMeters - Tamaño del objeto en metros (ancho o alto)
 * @param {number} distanceMeters - Distancia del observador en metros
 * @returns {number} Ángulo subtendido en grados
 */
export function calculateAngularSize(sizeMeters, distanceMeters) {
  // Validación defensiva: si falta algún dato o es <= 0, evitamos división entre cero
  // o ángulos negativos devolviendo `0`.
  if (!distanceMeters || distanceMeters <= 0 || !sizeMeters || sizeMeters <= 0) return 0;
  // `Math.atan(...)` devuelve radianes; multiplicamos por `2` (porque el triángulo
  // rectángulo era la mitad del objeto) y por `180 / Math.PI` para convertir a grados.
  return 2 * Math.atan(sizeMeters / (2 * distanceMeters)) * (180 / Math.PI);
}

/**
 * Función inversa: calcula el tamaño requerido en METROS para alcanzar un
 * tamaño angular deseado (en grados) a cierta distancia del observador.
 * Fórmula: size = 2 * distance * tan((theta_deg * PI) / 360)
 *
 * Muy útil al diseñar un panel nuevo: "si este panel va a estar a 2.5 metros y
 * quiero que el título mida 1.1°, ¿cuánto debe valer `fontSize` en metros?".
 *
 * @param {number} angularDegrees - Ángulo deseado en grados
 * @param {number} distanceMeters - Distancia del observador en metros
 * @returns {number} Tamaño en metros
 */
export function metersFromAngularSize(angularDegrees, distanceMeters) {
  // Validación defensiva contra valores nulos, cero o negativos.
  if (!distanceMeters || distanceMeters <= 0 || !angularDegrees || angularDegrees <= 0) return 0;
  // Convertimos la mitad del ángulo (`angularDegrees / 2`) a radianes:
  // `(angularDegrees / 2) * (Math.PI / 180)` es equivalente a `(angularDegrees * Math.PI) / 360`.
  const radians = (angularDegrees * Math.PI) / 360;
  // Despejamos el tamaño completo: `2 * distance * tan(theta / 2)`.
  return 2 * distanceMeters * Math.tan(radians);
}

/**
 * Umbrales ergonómicos oficiales en grados para VR (basados en guías de Meta/WebXR e ISO 9241-210):
 * - Si un botón subtiende menos de 1.5°, cuesta apuntarlo sin temblor con la cabeza o el rayo.
 * - Si un texto subtiende menos de 0.5° (30 minutos de arco), los píxeles del visor dificultan leerlo.
 */
export const VR_ANGULAR_THRESHOLDS = {
  // Objetivos de mirada (botones, hotspots): mínimo 1.5°, recomendado >= 2.0°
  MIN_GAZE_TARGET_DEG: 1.5,
  RECOMMENDED_GAZE_TARGET_DEG: 2.2,
  OPTIMAL_GAZE_TARGET_DEG: 3.5,

  // Textos y etiquetas:
  MIN_BODY_TEXT_DEG: 0.5,        // 30 minutos de arco (umbral mínimo de legibilidad)
  RECOMMENDED_BODY_TEXT_DEG: 0.7, // 42 minutos de arco
  HEADER_TEXT_DEG: 1.1,          // Títulos y encabezados
  MONUMENTAL_TITLE_DEG: 2.0      // Letreros monumentales
};

/**
 * Verifica si un elemento 3D cumple con los estándares ergonómicos en VR.
 *
 * @param {number} sizeMeters - Dimensión menor del elemento (alto de botón o tamaño de fuente)
 * @param {number} distanceMeters - Distancia entre el visitante y el elemento en metros
 * @param {'button'|'body'|'header'|'monumental'} [type='button'] - Categoría ergonómica del elemento
 * @returns {{ passes: boolean, angularDeg: number, minRequiredDeg: number }}
 */
export function verifyAngularCompliance(sizeMeters, distanceMeters, type = 'button') {
  // Calculamos primero cuántos grados ocupa realmente este elemento en el campo de visión.
  const angularDeg = calculateAngularSize(sizeMeters, distanceMeters);
  // Por defecto asumimos el umbral de un botón interactivo (`1.5°`).
  let minRequiredDeg = VR_ANGULAR_THRESHOLDS.MIN_GAZE_TARGET_DEG;

  // Ajustamos el umbral mínimo según el tipo de elemento que estamos auditando.
  if (type === 'body') minRequiredDeg = VR_ANGULAR_THRESHOLDS.MIN_BODY_TEXT_DEG;
  if (type === 'header') minRequiredDeg = VR_ANGULAR_THRESHOLDS.HEADER_TEXT_DEG;
  if (type === 'monumental') minRequiredDeg = VR_ANGULAR_THRESHOLDS.MONUMENTAL_TITLE_DEG;

  // Devolvemos un reporte claro: si aprobó (`passes`), el ángulo redondeado a
  // 2 decimales (`Number(angularDeg.toFixed(2))`) y el mínimo exigido.
  return {
    passes: angularDeg >= minRequiredDeg,
    angularDeg: Number(angularDeg.toFixed(2)),
    minRequiredDeg
  };
}

// ============================================================================
// 4. CÁLCULO DE CONTRASTE WCAG 2.1 (AA / AAA)
// ============================================================================
// El estándar W3C WCAG 2.1 define con una fórmula exacta qué tan fácil es
// distinguir un texto sobre un fondo, teniendo en cuenta que el ojo humano
// percibe mucho más luminoso el verde (~71.5%) que el rojo (~21.3%) o el azul (~7.2%).

/**
 * Calcula la luminancia relativa de un color hexadecimal según WCAG 2.1.
 *
 * @param {string} hexColor - Color hexadecimal de 6 dígitos (ej. '#f59e0b')
 * @returns {number} Luminancia relativa entre `0` (negro puro) y `1` (blanco puro)
 */
export function getRelativeLuminance(hexColor) {
  // Quitamos el símbolo `#` inicial para quedarnos solo con los 6 dígitos hexadecimales `RRGGBB`.
  const hex = hexColor.replace('#', '');
  // Extraemos cada par de dígitos, lo convertimos de base 16 a entero (0..255) con `parseInt(..., 16)`
  // y lo dividimos entre `255` para normalizarlo al rango `[0, 1]`.
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;

  // Los colores web están codificados en espacio sRGB (no lineal, con curva gamma).
  // `toLinear` invierte la curva gamma de sRGB para obtener intensidad lumínica lineal real,
  // siguiendo la fórmula oficial de la especificación WCAG 2.1.
  const toLinear = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

  // Aplicamos la linealización a cada uno de los tres canales de color.
  const R = toLinear(r);
  const G = toLinear(g);
  const B = toLinear(b);

  // Combinamos los canales ponderados según la sensibilidad fotópica del ojo humano (Rec. 709):
  // 21.26% rojo + 71.52% verde + 7.22% azul.
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/**
 * Calcula el ratio de contraste entre dos colores según WCAG 2.1.
 * Fórmula: (L1 + 0.05) / (L2 + 0.05), donde L1 es la luminancia del color más
 * brillante y L2 la del más oscuro. El resultado siempre va de `1` (iguales) a
 * `21` (blanco puro sobre negro puro).
 *
 * @param {string} color1 - Primer color hexadecimal
 * @param {string} color2 - Segundo color hexadecimal
 * @returns {number} Ratio de contraste redondeado a 2 decimales (ej. `14.5` para 14.5:1)
 */
export function getWcagContrastRatio(color1, color2) {
  // Calculamos la luminancia relativa de ambos colores.
  const lum1 = getRelativeLuminance(color1);
  const lum2 = getRelativeLuminance(color2);

  // Identificamos cuál es el más luminoso (`brightest`) y cuál el más oscuro (`darkest`),
  // así el orden en que nos pasen los argumentos no importa.
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);

  // Aplicamos la fórmula WCAG (sumando el offset 0.05 de luz ambiental en pantalla)
  // y redondeamos el resultado a 2 cifras decimales.
  return Number(((brightest + 0.05) / (darkest + 0.05)).toFixed(2));
}

/**
 * Verifica si un par de colores (texto sobre fondo) cumple con los niveles
 * oficiales de accesibilidad WCAG 2.1:
 *   - Nivel AA  (mínimo legal/estándar para texto normal): ratio >= 4.5:1
 *   - Nivel AAA (contraste reforzado, ideal para adultos mayores y lentes VR): ratio >= 7.0:1
 *
 * @param {string} foreground - Color hexadecimal del texto o elemento
 * @param {string} background - Color hexadecimal de fondo
 * @returns {{ ratio: number, passesAA: boolean, passesAAA: boolean }}
 */
export function verifyWcagCompliance(foreground, background) {
  // Obtenemos el ratio numérico entre primer plano y fondo.
  const ratio = getWcagContrastRatio(foreground, background);
  // Retornamos el ratio junto con dos banderas booleanas fáciles de evaluar en tests.
  return {
    ratio,
    passesAA: ratio >= 4.5,
    passesAAA: ratio >= 7.0
  };
}
