/* ============================================================================
 * 🎬 EPISODIO: Validar códigos ISBN, autocompletar libros con API y traducir errores
 * Archivo: src/utils/isbn.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio dejamos por un momento las gafas 3D y nos metemos de
 * lleno en la gestión real de una biblioteca: el registro de libros del
 * inventario de BiblioVR.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Cuando un bibliotecario o administrador da de alta un libro nuevo, escribir
 * a mano el título, autor, editorial, año y portada es lento y propenso a
 * errores de dedo. Este módulo aplica dos principios clásicos de diseño UX:
 * - Ley de Postel ("sé tolerante con lo que recibes"): acepta el ISBN con
 *   guiones, espacios, prefijo "ISBN:", minúsculas o pegado directo desde un
 *   escáner, y lo limpia automáticamente (`normalizeIsbn`, `validateIsbn`).
 * - Ley de Tesler (reducir la complejidad para el usuario): a partir del ISBN
 *   válido, consulta gratis la API pública de Open Library para rellenar los
 *   datos del libro en un clic (`lookupIsbn`).
 * - Además, incluye `friendlyErrorMessage`, que traduce códigos técnicos de
 *   PostgreSQL/Supabase (como `23505` o `42501`) a frases humanas y claras en
 *   español.
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - Expresiones regulares (RegExp) para limpiar y verificar formatos de texto.
 * - Algoritmos de dígito verificador (checksum) de ISBN-10 (módulo 11) e
 *   ISBN-13 (módulo 10) usando `.split('').reduce(...)`.
 * - Consumo de APIs REST con `fetch`, `async / await` e inyección de
 *   dependencias (`fetchImpl = globalThis.fetch`) para facilitar pruebas.
 * - Manejo elegante de errores técnicos de Supabase / PostgreSQL / red.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lo importa `src/views/BooksManagementView.jsx` en el formulario de alta y
 *   edición de libros del panel administrativo de la biblioteca.
 * ============================================================================
 */

/**
 * Utilidades de ISBN tolerantes al formato (Ley de Postel) y autocompletado
 * bibliográfico (Ley de Tesler) para el formulario de inventario.
 *
 * Acepta: "978-607-8423-62-0", "978 607 8423 62 0", "ISBN: 9786078423620",
 * "968-29-8518-8", "0-306-40615-x", etc.
 */

/** Quita prefijo "ISBN", espacios, guiones y puntos; normaliza la X final a mayúscula. */
export const normalizeIsbn = (value) => {
  // Si el campo viene vacío como `null` o `undefined`, devolvemos cadena vacía
  // para evitar convertirlos literalmente en los textos `"null"` o `"undefined"`.
  if (value === null || value === undefined) return '';

  // Encadenamos cuatro limpiezas paso a paso sobre el texto:
  return String(value)
    // 1. Quitamos espacios sobrantes al principio y al final.
    .trim()
    // 2. Quitamos prefijos opcionales como "ISBN", "ISBN:", "ISBN-10:" o "ISBN-13:"
    //    sin importar mayúsculas/minúsculas (bandera `i`).
    .replace(/^isbn(-1[03])?:?/i, '')
    // 3. Eliminamos espacios en blanco (`\s`), guiones ASCII (`-`), puntos (`.`)
    //    y guiones tipográficos Unicode (`‐` hasta `―`, típicos al copiar de PDFs o Word).
    .replace(/[\s\-.‐-―]/g, '')
    // 4. Pasamos todo a mayúsculas para que una `'x'` final en ISBN-10 quede como `'X'`.
    .toUpperCase();
};

/**
 * Comprueba la fórmula matemática del dígito verificador para un ISBN-10.
 * Regla oficial: 9 dígitos seguidos de un dígito o `'X'` (que vale 10).
 * Cada posición se multiplica por pesos decrecientes 10, 9, 8, ..., 1;
 * el ISBN es auténtico si la suma total es divisible exactamente entre 11.
 */
const isValidIsbn10 = (isbn) => {
  // Verificamos formato exacto: 9 dígitos (`\d{9}`) + 1 dígito o 'X' (`[\dX]`).
  if (!/^\d{9}[\dX]$/.test(isbn)) return false;

  // Separamos cada carácter en un arreglo y acumulamos la suma ponderada con `.reduce`:
  const sum = isbn
    .split('')
    // Si el carácter es `'X'` vale 10; si no, lo convertimos a número con `Number(ch)`.
    // El peso de la posición `i` (de 0 a 9) es `(10 - i)` (de 10 down to 1).
    .reduce((acc, ch, i) => acc + (ch === 'X' ? 10 : Number(ch)) * (10 - i), 0);

  // El operador módulo `%` nos da el residuo: si es 0, el dígito verificador coincide.
  return sum % 11 === 0;
};

/**
 * Comprueba la fórmula matemática del dígito verificador para un ISBN-13 (estándar EAN-13).
 * Regla oficial: 13 dígitos numéricos. Se alternan pesos de `1` (posiciones pares: 0, 2, 4...)
 * y `3` (posiciones impares: 1, 3, 5...); es válido si la suma es múltiplo de 10.
 */
const isValidIsbn13 = (isbn) => {
  // Verificamos que contenga exactamente 13 dígitos numéricos del 0 al 9.
  if (!/^\d{13}$/.test(isbn)) return false;

  // Calculamos la suma ponderada alternando multiplicadores 1 y 3:
  const sum = isbn
    .split('')
    .reduce((acc, ch, i) => acc + Number(ch) * (i % 2 === 0 ? 1 : 3), 0);

  // Si el residuo al dividir entre 10 es 0, el código ISBN-13 es matemáticamente válido.
  return sum % 10 === 0;
};

/**
 * Valida un ISBN en cualquier formato y devuelve un resultado estructurado listo
 * para mostrar feedback claro debajo del input del formulario.
 * @returns {{ valid: boolean, normalized: string, message: string }}
 */
export const validateIsbn = (value) => {
  // Primero limpiamos el texto ingresado por el usuario.
  const normalized = normalizeIsbn(value);

  // Caso 1: El campo está vacío. En el inventario el ISBN es opcional,
  // así que lo aceptamos como válido sin mensaje de error.
  if (!normalized) {
    return { valid: true, normalized, message: '' }; // Campo opcional
  }

  // Caso 2: Contiene letras u otros símbolos que no pertenecen a un ISBN.
  if (!/^[\dX]+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      message: 'El ISBN solo puede contener números (y una X final en ISBN-10).'
    };
  }

  // Caso 3: Tiene caracteres válidos, pero le faltan o le sobran dígitos
  // (un ISBN oficial solo puede medir 10 o 13 caracteres).
  if (normalized.length !== 10 && normalized.length !== 13) {
    return {
      valid: false,
      normalized,
      message: `El ISBN debe tener 10 o 13 dígitos (escribiste ${normalized.length}).`
    };
  }

  // Caso 4: Tiene 10 o 13 dígitos; ejecutamos el algoritmo verificador correspondiente.
  const ok = normalized.length === 10 ? isValidIsbn10(normalized) : isValidIsbn13(normalized);
  return {
    valid: ok,
    normalized,
    // Si falla el checksum, explicamos con lenguaje claro que revise si bailó un número.
    message: ok ? '' : 'El dígito verificador no coincide: revisa que el ISBN esté bien escrito.'
  };
};

/**
 * Busca datos bibliográficos por ISBN en Open Library (API pública, sin llave).
 * Devuelve solo los campos encontrados; null si no hay resultados o falla la red.
 *
 * Recibe `fetchImpl = globalThis.fetch` para que en pruebas unitarias podamos
 * simular respuestas sin depender de internet.
 */
export const lookupIsbn = async (value, fetchImpl = globalThis.fetch) => {
  // Antes de hacer cualquier petición de red, validamos y normalizamos el ISBN.
  const { valid, normalized } = validateIsbn(value);

  // Si el ISBN es inválido, está vacío, o el entorno no tiene función `fetch`, abortamos.
  if (!valid || !normalized || typeof fetchImpl !== 'function') return null;

  try {
    // Construimos la URL de consulta a la API pública de libros de Open Library.
    // `jscmd=data` le pide que regrese metadatos completos (título, autores, editorial, portada).
    const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${normalized}&format=json&jscmd=data`;

    // Realizamos la petición HTTP GET y esperamos la respuesta.
    const res = await fetchImpl(url);

    // Si el servidor respondió con un código de error HTTP (404, 500, etc.), devolvemos `null`.
    if (!res.ok) return null;

    // Parseamos el cuerpo de la respuesta de JSON a objeto JavaScript.
    const json = await res.json();

    // Open Library devuelve un diccionario indexado por `"ISBN:<codigo>"`.
    const book = json[`ISBN:${normalized}`];

    // Si Open Library no tiene registrado ese libro, el diccionario vendrá vacío (`book === undefined`).
    if (!book) return null;

    // La fecha de publicación puede venir en formatos variados ("2015", "March 1998", "c2004");
    // buscamos el primer bloque de 4 dígitos seguidos (`\d{4}`) para extraer el año.
    const yearMatch = String(book.publish_date || '').match(/\d{4}/);

    // Mapeamos la respuesta de Open Library al formato de campos en español de BiblioVR:
    return {
      // Título del libro (o cadena vacía si no viene).
      titulo: book.title || '',
      // Lista de autores convertida en un texto separado por comas (filtrando valores vacíos).
      autor: (book.authors || []).map((a) => a.name).filter(Boolean).join(', '),
      // Lista de editoriales convertida en texto separado por comas.
      editorial: (book.publishers || []).map((p) => p.name).filter(Boolean).join(', '),
      // Año numérico de publicación (o `null` si no encontramos un año de 4 dígitos).
      anio: yearMatch ? Number(yearMatch[0]) : null,
      // Preferimos la portada de tamaño mediano y, si no existe, la grande.
      portada: book.cover?.medium || book.cover?.large || ''
    };
  } catch {
    // Si se cayó internet, hubo un timeout o falló el parseo JSON, fallamos en silencio
    // devolviendo `null` para que el bibliotecario pueda llenar los datos a mano sin bloqueo.
    return null;
  }
};

/** Traduce errores técnicos (Supabase / red) a mensajes claros en español. */
export const friendlyErrorMessage = (err) => {
  // Mensaje ya explicado por el servicio (p. ej. qué rol reconoce la base de datos).
  // Si nuestro propio servicio ya preparó un `userMessage`, lo respetamos tal cual.
  if (err?.userMessage) return err.userMessage;

  // Combinamos código y mensaje técnico en minúsculas para buscar patrones conocidos
  // independientemente de cómo venga estructurado el objeto de error.
  const raw = `${err?.code || ''} ${err?.message || err || ''}`.toLowerCase();

  // Código PostgreSQL `23505` = violación de restricción UNIQUE (dato duplicado).
  if (raw.includes('23505') || raw.includes('duplicate')) {
    return 'Ya existe un libro con ese ISBN o código.';
  }

  // Código PostgreSQL `42501` = privilegios insuficientes o bloqueo de Row-Level Security (RLS).
  if (raw.includes('42501') || raw.includes('permission') || raw.includes('row-level security')) {
    return 'Tu cuenta no tiene permiso para esta acción. Inicia sesión como administrador.';
  }

  // Errores típicos de desconexión, caída de Wi-Fi o tiempo de espera agotado.
  if (raw.includes('failed to fetch') || raw.includes('network') || raw.includes('timeout')) {
    return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
  }

  // Código PostgreSQL `23502` = violación de restricción NOT NULL (campo obligatorio vacío).
  if (raw.includes('23502') || raw.includes('null value')) {
    return 'Falta llenar un campo obligatorio.';
  }

  // Mensaje genérico seguro para cualquier otro error inesperado, evitando mostrar
  // trazas técnicas confusas al personal de la biblioteca.
  return 'No se pudo completar la operación. Inténtalo de nuevo en unos segundos.';
};
