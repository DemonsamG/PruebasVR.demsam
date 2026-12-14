/**
 * ============================================================================
 * EPISODIO: BIBLIOGRAFÍA APA 7 Y CITAS AUTOMÁTICAS EN EL MUSEO (referencesData.js)
 * ============================================================================
 *
 * ¡Hola y bienvenidos! Como BiblioVR es un museo cultural alojado en una
 * biblioteca, cada dato histórico, mitológico o gastronómico sobre el pueblo
 * Wixárika debe estar respaldado por fuentes académicas y documentales serias.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Es la "base de datos bibliográfica" del museo. Centraliza:
 *   1. Todas las fuentes oficiales en formato APA 7 (`SOURCES`) — tesis de la
 *      UNAM, libros del INPI, artículos científicos y videos documentales.
 *   2. Qué fuente y qué página exacta respaldan cada cuadro o platillo del
 *      museo (`ARTWORK_CITATIONS` y `ARTWORK_SOURCES`).
 *   3. Cómo se agrupan las fuentes por sección en el panel de Referencias
 *      (`REFERENCES_BY_CATEGORY`).
 *   4. Funciones utilitarias puras para armar citas limpias en español
 *      (`citeWithPages`, `joinCitations`, `artworkSourceLabel`, `linkDomain`).
 *
 * CONCEPTOS CLAVE QUE APRENDES AQUÍ:
 * - Objetos como diccionarios/mapas por clave (`SOURCES['chapela2021']`) para
 *   búsquedas instantáneas O(1) sin recorrer arreglos.
 * - Transformación de objetos con `Object.entries()` y `Object.fromEntries()`.
 * - Encadenamiento opcional (`SOURCES[id]?.cita`) para evitar errores si una
 *   clave no existe.
 * - Expresiones regulares (`.test()` y `.replace()`) para distinguir páginas
 *   en singular (`p.`), plural (`pp.`) y minutos de video (`0:29`).
 * - API estándar `new URL(url)` + `try / catch` para extraer el dominio de un
 *   enlace de forma segura.
 * - Regla crítica de texto 3D: usar SOLO caracteres Latin-1 (sin comillas
 *   tipográficas “” ni emojis), ya que `troika-three-text` intentaría descargar
 *   otra fuente de internet y el texto desaparecería sin conexión.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Las fichas de obras y platillos (`WixarikaArtworkModal`,
 *   `WixarikaGastronomyExhibition`) llaman `artworkSourceLabel(id)` para mostrar
 *   debajo de la foto exactamente de qué libro y página salió la información.
 * - El panel de Referencias (`WixarikaVRBookPanel` / dashboard) usa `SOURCES`,
 *   `REFERENCES_BY_CATEGORY` y `linkDomain` para listar las fuentes verificadas
 *   y mostrar un aviso claro del dominio antes de abrir un enlace externo.
 * - Los tests unitarios validan que cada obra tenga fuentes válidas y que todos
 *   los textos respeten Latin-1.
 *
 * Notas originales del equipo de documentación:
 * - Todas las fuentes se verificaron abriendo el enlace: cargan sin muro de
 *   pago y su contenido respalda lo que se afirma en las fichas. No se usan
 *   wikis ni libros solo impresos.
 * - `cita`: cita en el texto (autor y año). Bajo la foto de cada ficha se
 *   muestra con la página del PDF en que se basa el texto: "Chapela (2021, p. 10)".
 * - `apa`: referencia completa en APA 7.
 * - `url`: enlace que abre el botón "Ver fuente" (debe funcionar). Si la
 *   referencia lleva DOI y el DOI no resuelve, `url` apunta a la copia oficial
 *   que sí abre.
 * - `cover`: portada de la fuente (primera página del documento) o miniatura
 *   del video (en videos se usa `youtubeId` para derivar la miniatura).
 * ============================================================================
 */

// ============================================================================
// 1. CATÁLOGO MAESTRO DE FUENTES VERIFICADAS (APA 7)
// ============================================================================
// Usamos un objeto diccionario cuyas claves (ej. `rodriguez2018`, `chapela2021`)
// son identificadores cortos estilo BibTeX. Así cada ficha del museo solo guarda
// el ID corto y no duplica el texto largo de la referencia APA.
export const SOURCES = {
  // Fuente 1: Tesis de maestría de la UNAM sobre deidades y cosmovisión huichola.
  rodriguez2018: {
    cita: 'Rodríguez Zariñán (2018)',
    apa:
      'Rodríguez Zariñán, N. N. (2018). De la Madre Águila Joven a la Madre Maíz. Acercamiento a la noción huichola de deidad a través de la noción huichola de persona [Tesis de maestría, Universidad Nacional Autónoma de México]. Repositorio de la DGB UNAM.',
    url: 'https://ru.dgb.unam.mx/bitstream/20.500.14330/TES01000782187/3/0782187.pdf',
    cover: '/referencias/rodriguez2018.jpg'
  },
  // Fuente 2: Tesis de doctorado de la UNAM sobre ritualidad y ceremonia del tambor.
  pacheco2016: {
    cita: 'Pacheco Bribiesca (2016)',
    apa:
      'Pacheco Bribiesca, R. C. (2016). La navegación del tambor y el vuelo de los niños: complejidad ritual huichol [Tesis de doctorado, Universidad Nacional Autónoma de México]. Repositorio de la DGB UNAM.',
    url: 'https://ru.dgb.unam.mx/bitstream/20.500.14330/TES01000742418/3/0742418.pdf',
    cover: '/referencias/pacheco2016.jpg'
  },
  // Fuente 3: Libro del INPI (acceso libre gubernamental) sobre la cultura Wixaritari.
  chapela2021: {
    cita: 'Chapela (2021)',
    apa: 'Chapela, L. M. (2021). Los Wixaritari. Instituto Nacional de los Pueblos Indígenas.',
    url: 'https://www.gob.mx/cms/uploads/attachment/file/650298/Libro-Los-Wikaritari-Luz-Maria-Chapela-INPI.pdf',
    cover: '/referencias/chapela2021.jpg'
  },
  // Fuente 4: Libro del INPI con relatos tradicionales del pueblo wixárika.
  huerta2023: {
    cita: 'Huerta Caballero (2023)',
    apa: 'Huerta Caballero, H. A. (2023). Relatos de los wixaritari. Instituto Nacional de los Pueblos Indígenas.',
    url: 'https://www.gob.mx/cms/uploads/attachment/file/798406/Libro-Relatos-de-los-wixaritari.pdf',
    cover: '/referencias/huerta2023.jpg'
  },
  // Fuente 5: Artículo científico sobre gastronomía y vínculos alimentarios wixárika.
  quinonez2019: {
    cita: 'Quiñonez Tapia et al. (2019)',
    apa:
      'Quiñonez Tapia, F., Vargas-Garduño, M. L. y Soltero Avelar, R. (2019). El wixárika con diabetes mellitus y sus vínculos con los alimentos. Revista Española de Nutrición Comunitaria, 25(1), 18-22. https://doi.org/10.14642/RENC.2019.25.1.5270',
    // El DOI redirige a una página que ya no existe: el botón abre la copia oficial de la revista
    url: 'https://www.renc.es/imagenes/auxiliar/files/NUTRICION_COMUNITARIA_1-2019_articulo_3.pdf',
    cover: '/referencias/quinonez2019.jpg'
  },
  // Fuente 6 (Video): Documental sobre la ceremonia wixárika del tambor en Nayarit.
  // Nota: los videos incluyen `youtubeId` en lugar de `cover` local.
  defensamx2022: {
    cita: 'Defensamx (2022)',
    apa: 'Defensamx. (2022, 1 de marzo). Nuestras Raíces "Nayarit: Ceremonia Wixarika del tambor" [Video]. YouTube.',
    url: 'https://youtu.be/inUzeIlj9P0',
    youtubeId: 'inUzeIlj9P0'
  },
  // Fuente 7 (Video): Reportaje sobre tradiciones ancestrales y el Ojo de Dios (Tsikuri).
  aztecanoticias2025: {
    cita: 'Azteca Noticias (2025)',
    apa:
      'Azteca Noticias. (2025, 2 de enero). Los Wixárika, un pueblo lleno de magia que conserva tradiciones ancestrales: ¿Qué es el ojo de Dios? [Video]. YouTube.',
    url: 'https://youtu.be/zR0z1gkvVHA',
    youtubeId: 'zR0z1gkvVHA'
  },
  // Fuente 8 (Video): Muestra audiovisual de música tradicional wixárika de Wirikuta.
  netojr2021: {
    cita: 'Neto Jr Chino Oficial (2021)',
    apa: 'Neto Jr Chino Oficial. (2021, 16 de marzo). Música tradicional wixárika | Wixárika | Wirikuta [Video]. YouTube.',
    url: 'https://youtu.be/DahwRdDXiTQ',
    youtubeId: 'DahwRdDXiTQ'
  }
};

// ============================================================================
// 2. MAPA DE CITAS POR OBRA, FIESTA, PLATILLO Y PANEL DE BIENVENIDA
// ============================================================================
/**
 * Fuentes y páginas que respaldan el texto de cada ficha (cuadro o platillo), en orden de importancia.
 * Las páginas son las impresas en el documento (no las del visor de PDF). El detalle de qué fragmento
 * se parafraseó en cada ficha está en el documento "Fuentes y paráfrasis del Museo Virtual Wixárika".
 *
 * Estructura de cada entrada:
 *   `<idDeLaFicha>: [ [idDeFuente, 'numero(s)DePagina'], ... ]`
 * Por ejemplo, `[['rodriguez2018', '24'], ['chapela2021', '10']]` significa que
 * la ficha se apoya primero en la p. 24 de Rodríguez Zariñán (2018) y después
 * en la p. 10 de Chapela (2021).
 */
export const ARTWORK_CITATIONS = {
  // --- Sala de Deidades ---
  deidad_tatewari: [['rodriguez2018', '24'], ['chapela2021', '10']],
  deidad_tayau: [['chapela2021', '56, 64'], ['rodriguez2018', '45']],
  deidad_kauyumari: [['rodriguez2018', '83'], ['huerta2023', '1, 3']],
  deidad_takutsi: [['chapela2021', '51'], ['rodriguez2018', '45']],
  deidad_niwetsika: [['rodriguez2018', '45, 99-100']],
  deidad_haramara: [['chapela2021', '6'], ['rodriguez2018', '45']],
  // --- Sala de Fiestas Ceremoniales ---
  fiesta_namawita: [['pacheco2016', '16'], ['rodriguez2018', '99']],
  fiesta_tatei: [['pacheco2016', '16']],
  fiesta_hikuri: [['rodriguez2018', '121']],
  // --- Exhibición de Gastronomía Tradicional ---
  gastro_tortillas: [['quinonez2019', '19']],
  gastro_tamales: [['quinonez2019', '19']],
  gastro_atole: [['quinonez2019', '19'], ['chapela2021', '19'], ['rodriguez2018', '119']],
  gastro_maiz_tostado: [['quinonez2019', '19']],
  // --- Panel de Bienvenida ---
  // Texto: Chapela (pp. 29 y 46). Ilustración: Chapela (p. 10)
  bienvenida_ojo_de_dios: [['chapela2021', '10, 29, 46']]
};

/**
 * Versión simplificada de `ARTWORK_CITATIONS` que conserva SOLO los
 * identificadores de fuente de cada ficha (sin los números de página).
 *
 * ¿Cómo funciona este truco de JavaScript moderno?
 * 1. `Object.entries(ARTWORK_CITATIONS)` convierte el objeto en un arreglo de
 *    pares `[artworkId, list]`.
 * 2. `.map(([artworkId, list]) => ...)` transforma cada par quedándose solo con
 *    el primer elemento `[id]` de cada tupla dentro de `list`.
 * 3. `Object.fromEntries(...)` reconstruye el objeto final a partir de esos pares.
 * Así evitamos duplicar datos a mano: si cambias `ARTWORK_CITATIONS`,
 * `ARTWORK_SOURCES` se actualiza automáticamente.
 */
export const ARTWORK_SOURCES = Object.fromEntries(
  Object.entries(ARTWORK_CITATIONS).map(([artworkId, list]) => [artworkId, list.map(([id]) => id)])
);

// ============================================================================
// 3. AGRUPACIÓN DE FUENTES POR CATEGORÍA (PARA EL PANEL "REFERENCIAS")
// ============================================================================
/** Fuentes que aparecen en la sección Referencias, organizadas por pestaña/categoría. */
export const REFERENCES_BY_CATEGORY = {
  // Referencias bibliográficas de la sala de Deidades
  deidades: ['rodriguez2018', 'chapela2021', 'huerta2023'],
  // Referencias bibliográficas de la sala de Fiestas Ceremoniales
  fiestas: ['pacheco2016', 'rodriguez2018'],
  // Referencias bibliográficas de la exhibición de Gastronomía
  gastronomia: ['quinonez2019', 'chapela2021', 'rodriguez2018'],
  // Fuentes audiovisuales de la sección de Videos
  videos: ['defensamx2022', 'aztecanoticias2025', 'netojr2021']
};

// ============================================================================
// 4. FUNCIONES AUXILIARES PARA FORMATEAR CITAS Y ENLACES
// ============================================================================

/**
 * Construye una cita en el texto siguiendo APA 7 con página o marca de tiempo:
 *   - Una página: `"Chapela (2021, p. 10)"`
 *   - Varias páginas o rango: `"Chapela (2021, pp. 56, 64)"`
 *   - Video con minuto: `"Azteca Noticias (2025, 0:29)"`
 *
 * @param {string} id - Clave de la fuente en `SOURCES` (ej. `'chapela2021'`).
 * @param {string} [pages=''] - Página(s) o timestamp opcionales.
 * @returns {string} Cita formateada o cadena vacía si el ID no existe.
 */
export function citeWithPages(id, pages = '') {
  // Usamos encadenamiento opcional `?.`: si `SOURCES[id]` es `undefined`,
  // no lanza error sino que devuelve `undefined`.
  const cita = SOURCES[id]?.cita;
  // Cláusula de guarda: si la fuente no existe, regresamos cadena vacía.
  if (!cita) return '';
  // Si no se pasaron páginas ni minutos, devolvemos la cita base tal cual (ej. "Chapela (2021)").
  if (!pages) return cita;
  // Detectamos si `pages` tiene formato de marca de tiempo de video (`minuto:segundos`,
  // como `"0:29"` o `"12:05"`). La RegExp `/^\d+:\d{2}$/` verifica uno o más dígitos,
  // dos puntos literales y exactamente dos dígitos al final.
  // `.replace(/\)$/, ...)` inserta el minuto justo antes del paréntesis de cierre `)`.
  if (/^\d+:\d{2}$/.test(pages)) return cita.replace(/\)$/, `, ${pages})`);
  // Si contiene guion `-` (rango como `"99-100"`) o coma `,` (lista como `"56, 64"`),
  // en APA 7 se usa el plural `pp.`; en caso contrario, el singular `p.`.
  const plural = /[-,]/.test(pages);
  // Insertamos `, p. X)` o `, pp. X-Y)` reemplazando el paréntesis final `)`.
  return cita.replace(/\)$/, `, ${plural ? 'pp.' : 'p.'} ${pages})`);
}

/**
 * Une varias citas en español natural con comas y "y" antes de la última
 * (sin punto y coma para que sea más fácil de leer para los visitantes):
 *   - 0 citas -> `""`
 *   - 1 cita  -> `"A (2018)"`
 *   - 2 citas -> `"A (2018) y B (2021)"`
 *   - 3 citas -> `"A (2018), B (2021) y C (2019)"`
 *
 * @param {Array<string|[string, string]>} [ids=[]] - Lista que acepta tanto IDs
 *   sueltos (`'chapela2021'`) como tuplas con página (`['chapela2021', '10']`).
 * @returns {string} Cadena con todas las citas unidas limpiamente.
 */
export function joinCitations(ids = []) {
  // Convertimos cada elemento en su texto de cita:
  // - Si es arreglo (`Array.isArray(item)`), llamamos `citeWithPages(id, paginas)`.
  // - Si es string simple, leemos directo `SOURCES[item]?.cita`.
  // Luego `.filter(Boolean)` elimina cualquier valor vacío (`''` o `undefined`).
  const citas = ids
    .map((item) => (Array.isArray(item) ? citeWithPages(item[0], item[1]) : SOURCES[item]?.cita))
    .filter(Boolean);
  // Si quedó 0 o 1 cita, devolvemos la única que haya (o cadena vacía `''` si no hubo ninguna).
  if (citas.length <= 1) return citas[0] || '';
  // Si hay 2 o más: unimos todas menos la última con `", "` usando `slice(0, -1)`
  // y pegamos la última (`citas[citas.length - 1]`) precedida por `" y "`.
  return `${citas.slice(0, -1).join(', ')} y ${citas[citas.length - 1]}`;
}

/**
 * Genera la etiqueta completa que aparece debajo de la fotografía de cada ficha,
 * ajustando automáticamente singular/plural:
 *   - 1 fuente:  `"Fuente: Chapela (2021, p. 10)"`
 *   - 2+ fuentes: `"Fuentes: Chapela (2021, p. 6) y Rodríguez Zariñán (2018, p. 45)"`
 *
 * @param {string} artworkId - Identificador de la obra/ficha (ej. `'deidad_haramara'`).
 * @returns {string} Etiqueta lista para mostrar en el componente `<Text>` 3D.
 */
export function artworkSourceLabel(artworkId) {
  // Buscamos la lista de citas de esta obra; si no tiene, usamos arreglo vacío `[]`.
  const list = ARTWORK_CITATIONS[artworkId] || [];
  // Si la lista está vacía (`list.length === 0`), no mostramos nada.
  if (!list.length) return '';
  // Elegimos "Fuentes" (plural) o "Fuente" (singular) y delegamos el formato a `joinCitations`.
  return `${list.length > 1 ? 'Fuentes' : 'Fuente'}: ${joinCitations(list)}`;
}

/**
 * Extrae el dominio legible de una URL para el aviso de salida segura cuando el
 * visitante pulsa "Ver fuente" (así sabe exactamente a qué sitio web va a ir).
 *
 * Ejemplo:
 *   `'https://www.gob.mx/cms/...'` -> `'gob.mx'`
 *   `'https://youtu.be/abc123'`    -> `'youtube.com'`
 *
 * @param {string} url - Dirección web completa.
 * @returns {string} Nombre de dominio limpio, o la URL original si no es válida.
 */
export function linkDomain(url) {
  // Envolvemos en `try / catch` porque `new URL(url)` lanza una excepción si la
  // cadena recibida no tiene formato válido de URL.
  try {
    // `new URL(url).hostname` extrae solo el servidor (ej. `"www.gob.mx"`).
    // `.replace(/^www\./, '')` quita el prefijo `"www."` del inicio para dejarlo más limpio.
    const host = new URL(url).hostname.replace(/^www\./, '');
    // Los enlaces cortos de YouTube usan el dominio `youtu.be`, que puede sonar
    // desconocido para visitantes mayores; lo traducimos al familiar `'youtube.com'`.
    return host === 'youtu.be' ? 'youtube.com' : host;
  } catch {
    // Si por alguna razón `url` no se pudo parsear, devolvemos el texto original sin crashear.
    return url;
  }
}
