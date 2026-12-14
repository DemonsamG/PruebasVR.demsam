/*
 * ============================================================================
 * 🎬 EPISODIO: Filtros y formato de recomendaciones — src/services/recommendationsService.js
 * ============================================================================
 *
 * ¡Hola! En este episodio vas a conocer un tipo de archivo muy querido por todo
 * programador: un módulo de "funciones puras".
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Dentro de BiblioVR / Museo Virtual Wixárika, cada pabellón o estación cultural
 * recomienda libros relacionados con la cosmovisión, arte y tradición wixárika.
 * Este archivo concentra toda la lógica para:
 *   1. Filtrar libros según el pabellón/estación en el que está el visitante.
 *   2. Buscar libros por palabra clave (título, autor, cultura o editorial).
 *   3. Validar que un objeto libro tenga los campos mínimos antes de mostrarlo.
 *   4. Generar etiquetas humanas de disponibilidad ("1 ejemplar disponible", etc.).
 *   5. Adaptar los datos a una versión minimalista para leer cómodamente en VR.
 *
 * 🧠 CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * - Funciones puras: reciben datos, devuelven un resultado nuevo y NUNCA modifican
 *   los arreglos originales ni dependen de variables globales. ¡Son facilísimas de probar!
 * - Valores por defecto en parámetros (`books = []`, `query = ''`): evitan fallos si
 *   alguien llama a la función omitiendo argumentos.
 * - Programación defensiva (`Array.isArray(...)`, `typeof ... === 'object'`): protege
 *   la interfaz cuando llegan datos incompletos o inesperados desde la red o caché.
 * - Métodos funcionales de arreglos: `.filter(...)` para quedarnos solo con los
 *   elementos que cumplen una condición.
 * - Normalización de datos (fallback entre campos en inglés y español): útil cuando
 *   coexisten registros de Supabase (`titulo`, `autor`) y modelos de la escena 3D (`title`, `author`).
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DE BIBLIOVR?
 * - Lo utilizan los paneles de recomendaciones bibliográficas en la escena 3D y la UI lateral.
 * - Trabaja sobre los libros obtenidos por `bookService.js` o el catálogo local.
 * - Cuenta con pruebas unitarias automatizadas para verificar cada regla de filtrado y texto.
 * ============================================================================
 */

/**
 * Servicio de Recomendaciones Bibliográficas para la Escena 3D
 * Sprint 3 - Responsable: Luis Carlos Durán Ocampo
 *
 * Administra la obtención, filtrado y validación de libros recomendados
 * vinculados a los pabellones y elementos culturales del recorrido virtual.
 */

// ----------------------------------------------------------------------------
// 1. FILTRAR LIBROS POR ESTACIÓN O PABELLÓN CULTURAL
// ----------------------------------------------------------------------------

/**
 * Filtra un conjunto de libros según el identificador de estación/pabellón cultural
 * @param {Array} books Lista de libros
 * @param {string|null} stationId ID de la estación cultural
 * @returns {Array} Libros filtrados
 */
export function filterBooksByStation(books = [], stationId = null) {
  // Defensa inicial: si `books` no es un arreglo real (por ejemplo `null`, `undefined`
  // o un objeto), devolvemos un arreglo vacío `[]` para evitar un error al llamar `.filter()`.
  if (!Array.isArray(books)) return [];
  // Si no se especificó estación (`null`, `''`, `undefined`) o se eligió `'all'` ("todos"),
  // no filtramos nada y devolvemos la lista completa tal cual llegó.
  if (!stationId || stationId === 'all') return books;

  // `.filter()` recorre cada libro `b` y crea un arreglo nuevo únicamente con los que
  // devuelven `true`. Comprobamos cuatro posibles nombres de propiedad (`||` = "o")
  // para mantener compatibilidad entre datos locales (`stationId`/`themeId`) y columnas
  // de la base de datos en español (`seccion_id`/`cultura_id`).
  return books.filter(
    (b) =>
      b.stationId === stationId ||
      b.themeId === stationId ||
      b.seccion_id === stationId ||
      b.cultura_id === stationId
  );
}

// ----------------------------------------------------------------------------
// 2. BUSCAR LIBROS POR TEXTO LIBRE
// ----------------------------------------------------------------------------

/**
 * Busca libros por término en título, autor o cultura
 * @param {Array} books
 * @param {string} query
 * @returns {Array}
 */
export function searchRecommendedBooks(books = [], query = '') {
  // Si `books` no es un arreglo válido, devolvemos una lista vacía segura.
  if (!Array.isArray(books)) return [];
  // Si no hay término de búsqueda o no es una cadena de texto, devolvemos todos los libros.
  if (!query || typeof query !== 'string') return books;

  // Normalizamos la búsqueda:
  // - `.trim()` elimina espacios sobrantes al principio y al final.
  // - `.toLowerCase()` pasa todo a minúsculas para que "Wixárika" encuentre "wixárika".
  const normalized = query.trim().toLowerCase();
  // Si el usuario solo tecleó espacios en blanco, `normalized` queda vacío y devolvemos todo.
  if (!normalized) return books;

  // Filtramos los libros que contengan el texto buscado en cualquiera de sus 4 campos clave.
  // Antes de llamar `.toLowerCase()`, verificamos que el campo exista (`b.titulo && ...`)
  // para evitar el clásico error "Cannot read properties of undefined".
  return books.filter(
    (b) =>
      (b.titulo && b.titulo.toLowerCase().includes(normalized)) ||
      (b.autor && b.autor.toLowerCase().includes(normalized)) ||
      (b.cultura && b.cultura.toLowerCase().includes(normalized)) ||
      (b.editorial && b.editorial.toLowerCase().includes(normalized))
  );
}

// ----------------------------------------------------------------------------
// 3. VALIDAR ESTRUCTURA MÍNIMA DE UN LIBRO
// ----------------------------------------------------------------------------

/**
 * Valida que un objeto libro cumpla la estructura mínima para el panel lateral
 * @param {Object} book
 * @returns {boolean}
 */
export function isValidBookRecommendation(book) {
  // En JavaScript `typeof null` devuelve `'object'`, por eso verificamos primero `!book`
  // y después `typeof book !== 'object'`. Si falla cualquiera, no es un libro válido.
  if (!book || typeof book !== 'object') return false;
  // Un libro mínimo debe tener un identificador (`book.id`) Y un título (ya sea en español
  // `book.titulo` o en inglés `book.title`).
  // `Boolean(...)` convierte el resultado "truthy/falsy" en un booleano estricto (`true`/`false`).
  return Boolean(book.id && (book.titulo || book.title));
}

// ----------------------------------------------------------------------------
// 4. ETIQUETA LEGIBLE DE DISPONIBILIDAD EN SALA
// ----------------------------------------------------------------------------

/**
 * Genera el texto de disponibilidad para la sala de lectura
 * @param {Object} book
 * @returns {string}
 */
export function getAvailabilityLabel(book) {
  // Si no se recibió ningún libro, devolvemos un mensaje neutro y claro.
  if (!book) return 'No disponible';
  // Extraemos `stock` solo si realmente es un número (`typeof book.stock === 'number'`);
  // si viene `null`, `undefined` o texto, asumimos `0` por seguridad.
  const stock = typeof book.stock === 'number' ? book.stock : 0;
  // Caso 1: cero (o negativo por error de captura) -> agotado en la sala física.
  if (stock <= 0) return 'Agotado en sala';
  // Caso 2: exactamente un ejemplar -> cuidamos el singular en español ("1 ejemplar").
  if (stock === 1) return '1 ejemplar disponible';
  // Caso 3: dos o más ejemplares -> usamos template literal (comillas invertidas) para
  // interpolar el número en plural ("3 ejemplares disponibles").
  return `${stock} ejemplares disponibles`;
}

// ----------------------------------------------------------------------------
// 5. FORMATO MINIMALISTA PARA TARJETAS DENTRO DE REALIDAD VIRTUAL
// ----------------------------------------------------------------------------

/**
 * Formatea un libro para la vista minimalista de VR (solo título, autor y código de libro)
 * En un visor VR (y especialmente para adultos mayores) menos texto es mejor: mostramos
 * únicamente lo indispensable para identificar el libro en los estantes de la biblioteca.
 *
 * @param {Object} book
 * @returns {{ id: string, title: string, author: string, code: string }}
 */
export function formatBookMinimal(book) {
  // Si `book` no es un objeto válido, devolvemos un objeto con valores seguros de respaldo
  // para que el componente 3D jamás falle al intentar pintar texto en pantalla.
  if (!book || typeof book !== 'object') {
    return { id: 'unknown', title: 'Sin título', author: 'Autor no especificado', code: 'S/C' };
  }
  // Construimos un objeto limpio y predecible usando cadenas de respaldo (`||`):
  // intenta primero el campo en inglés, luego en español y, al final, un valor por defecto.
  return {
    // Identificador único del libro para claves (`key`) en listas de React.
    id: book.id || 'book-unknown',
    // Título visible en la ficha 3D.
    title: book.title || book.titulo || 'Sin título',
    // Nombre del autor o autora.
    author: book.author || book.autor || 'Autor no especificado',
    // Código topográfico o ISBN para ubicar el ejemplar en la biblioteca física.
    // Prueba en orden: `code`, `callNumber`, `codigo`, `isbn` y por último `'SEC-VR-01'`.
    code: book.code || book.callNumber || book.codigo || book.isbn || 'SEC-VR-01'
  };
}
