/**
 * ============================================================================
 * EPISODIO TUTORIAL: Servicio de Apartado de Libros para Mostrador (BiblioVR)
 * Archivo: src/services/counterCheckoutService.js
 * Sprint 5 - Responsable: Luis Carlos Durán
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este módulo del Museo Virtual Wixárika (BiblioVR).
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Imagina que eres un visitante (por ejemplo, un estudiante o un adulto mayor)
 * recorriendo el Museo Virtual 3D/VR en la Biblioteca Pública Profesor Solón
 * Argüello (Tepic, Nayarit). Mientras exploras las salas, ves libros recomendados
 * sobre la cultura Wixárika y decides apartar dos o tres para pedirlos en físico
 * al salir.
 * Este archivo funciona como el "carrito de biblioteca" temporal de esa visita:
 *   1. Genera un número de folio único (ej. SOLON-VR-4821) para identificar tu turno.
 *   2. Guarda la lista de libros que apartaste mientras dura tu visita.
 *   3. Evita duplicados y normaliza los datos de cada libro.
 *   4. Avisa automáticamente a los paneles de la interfaz cuando agregas, quitas o
 *      limpias libros, para que la pantalla siempre muestre el conteo actualizado.
 *
 * ¿QUÉ CONCEPTOS CLAVE DE JAVASCRIPT Y REACT APRENDERÁS AQUÍ?
 *   - `window.sessionStorage`: almacenamiento temporal del navegador que guarda
 *     datos SOLO mientras la pestaña/sesión actual está abierta (ideal para una
 *     visita en quiosco o visor VR, porque al cerrar se borra).
 *   - Estado en memoria de respaldo (*fallback*): variables locales (`let`) que
 *     mantienen los datos funcionando incluso si `sessionStorage` no existe o falla
 *     (por ejemplo, en pruebas unitarias o navegadores en modo privado estricto).
 *   - Patrón Publicador-Suscriptor (Observer / Pub-Sub) con `new Set()`: permite
 *     que varios componentes de React se "suscriban" a cambios sin necesitar
 *     librerías pesadas de estado global.
 *   - Inmutabilidad (`[...current, normalized]` y `.filter(...)`): creamos arreglos
 *     nuevos en vez de mutar el anterior para que React detecte los cambios.
 *   - Serialización JSON (`JSON.stringify` y `JSON.parse`) y programación defensiva
 *     con `try / catch`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 *   - `src/components/RecommendedBooksPanel.jsx`: usa este servicio cuando el
 *     visitante pulsa apartar/quitar un libro recomendado durante el recorrido.
 *   - `src/components/CounterCheckoutModal.jsx` (montado en `src/App.jsx`): muestra
 *     la ficha final con el folio y los libros apartados para presentar en mostrador,
 *     y permite finalizar la visita limpiando la sesión.
 *   - `src/services/counterCheckoutService.test.js`: contiene las pruebas unitarias
 *     en Vitest que verifican todas las funciones de este archivo.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. CONSTANTES DE ALMACENAMIENTO (CLAVES DE SESSIONSTORAGE)
// ----------------------------------------------------------------------------
// En `sessionStorage` todo se guarda como pares "clave -> texto" (como un diccionario).
// Definir estas claves en constantes con MAYÚSCULAS evita errores de dedo al leer o escribir.
const STORAGE_KEY = 'bibliovr_libros_mostrador';
const FOLIO_KEY = 'bibliovr_folio_visita';

// ----------------------------------------------------------------------------
// 2. ESTADO EN MEMORIA Y LISTA DE SUSCRIPTORES (PATRÓN OBSERVER)
// ----------------------------------------------------------------------------
// `inMemoryBooks` guarda la lista actual de libros en la memoria RAM de JavaScript.
// Sirve como respaldo inmediato si `sessionStorage` no está disponible.
let inMemoryBooks = [];

// `inMemoryFolio` guarda el folio de la visita actual en memoria (empieza en `null`
// porque todavía no se ha generado ninguno).
let inMemoryFolio = null;

// `listeners` es un `Set` (conjunto sin duplicados) que guarda funciones callback.
// Cada componente de React interesado en saber cuándo cambia la lista de libros
// registra aquí su función mediante `subscribeRequestedBooks`.
const listeners = new Set();

// ----------------------------------------------------------------------------
// 3. FUNCIÓN INTERNA PARA NOTIFICAR CAMBIOS A LA INTERFAZ
// ----------------------------------------------------------------------------
// Esta función NO tiene `export`, por lo que es privada de este archivo.
// Recibe el arreglo actualizado `books` y se lo envía a todos los suscriptores.
function notifyListeners(books) {
  // Recorremos cada función suscrita (`fn`) dentro del Set `listeners`.
  listeners.forEach((fn) => {
    // Envolvemos cada llamada en `try / catch` para aislar errores:
    // si un componente falla al actualizarse, los demás siguen recibiendo la notificación.
    try {
      // Ejecutamos el callback pasándole la lista más reciente de libros apartados.
      fn(books);
    } catch (err) {
      // Mostramos una advertencia en consola para depuración sin romper la aplicación.
      console.warn('[counterCheckoutService] Error en listener:', err);
    }
  });
}

// ----------------------------------------------------------------------------
// 4. GENERACIÓN Y RECUPERACIÓN DEL FOLIO DE VISITA
// ----------------------------------------------------------------------------
/**
 * Genera o recupera un folio único para la sesión del visitante
 */
// `export function` permite importar `getFolio` desde otros archivos del proyecto.
export function getFolio() {
  // Usamos `try / catch` porque acceder a `window.sessionStorage` puede lanzar
  // excepciones de seguridad en ciertos navegadores (por ejemplo, iframes bloqueados).
  try {
    // Verificamos primero que exista `window` (estamos en un navegador, no en Node puro)
    // y que `window.sessionStorage` esté habilitado.
    if (typeof window !== 'undefined' && window.sessionStorage) {
      // Intentamos leer si ya existe un folio guardado para esta pestaña/visita.
      let folio = window.sessionStorage.getItem(FOLIO_KEY);
      // Si no existe (`null` o cadena vacía), generamos uno nuevo.
      if (!folio) {
        // `Math.random()` da un número entre 0 y 0.9999...
        // Al multiplicarlo por 9000 y sumarle 1000, y aplicar `Math.floor`,
        // obtenemos siempre un número entero de 4 dígitos entre 1000 y 9999.
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        // Usamos un template string (comillas invertidas) para armar el folio legible.
        folio = `SOLON-VR-${randomNum}`;
        // Guardamos el nuevo folio en `sessionStorage` para que sobreviva recargas (F5).
        window.sessionStorage.setItem(FOLIO_KEY, folio);
      }
      // Sincronizamos nuestra copia en memoria y devolvemos el folio encontrado/creado.
      inMemoryFolio = folio;
      return folio;
    }
  } catch (err) {
    // Si algo falló con `sessionStorage`, avisamos en consola y seguimos con el plan B en memoria.
    console.warn('[counterCheckoutService] Error con sessionStorage folio:', err);
  }

  // Plan B (fallback en memoria): si no pudimos usar `sessionStorage` y aún no tenemos folio,
  // generamos exactamente el mismo formato de folio y lo guardamos en `inMemoryFolio`.
  if (!inMemoryFolio) {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    inMemoryFolio = `SOLON-VR-${randomNum}`;
  }
  // Devolvemos el folio guardado en memoria.
  return inMemoryFolio;
}

// ----------------------------------------------------------------------------
// 5. LECTURA DE LIBROS APARTADOS
// ----------------------------------------------------------------------------
/**
 * Obtiene la lista actual de libros apartados para el mostrador
 */
export function getRequestedBooks() {
  try {
    // Comprobamos que el entorno tenga `window.sessionStorage` disponible.
    if (typeof window !== 'undefined' && window.sessionStorage) {
      // Leemos el texto JSON crudo (`raw`) almacenado bajo `STORAGE_KEY`.
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      // Solo intentamos convertirlo si realmente había algo guardado.
      if (raw) {
        // `JSON.parse` convierte la cadena de texto de vuelta a un arreglo/objeto de JavaScript.
        const parsed = JSON.parse(raw);
        // Validación defensiva: confirmamos que el dato parseado sea efectivamente un Array
        // (por si alguien corrompió el almacenamiento manualmente).
        if (Array.isArray(parsed)) {
          // Actualizamos la copia en memoria y retornamos la lista leída.
          inMemoryBooks = parsed;
          return parsed;
        }
      }
    }
  } catch (err) {
    // Si `JSON.parse` o `sessionStorage` fallan, registramos la advertencia sin tirar la app.
    console.warn('[counterCheckoutService] Error leyendo libros apartados:', err);
  }
  // Si no había datos en `sessionStorage` o ocurrió un error, devolvemos el respaldo en memoria.
  return inMemoryBooks;
}

// ----------------------------------------------------------------------------
// 6. GUARDADO INTERNO Y NOTIFICACIÓN
// ----------------------------------------------------------------------------
/**
 * Guarda la lista en almacenamiento y notifica a los componentes reactivos
 */
// Función privada centralizada para escribir siempre en memoria, en `sessionStorage`
// y disparar las notificaciones en un solo lugar (evita olvidar notificar a la UI).
function saveRequestedBooks(books) {
  // Primero actualizamos la variable en memoria.
  inMemoryBooks = books;
  try {
    // Si `sessionStorage` está disponible, convertimos el arreglo a texto JSON con
    // `JSON.stringify` (porque `sessionStorage` solo almacena strings) y lo guardamos.
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    }
  } catch (err) {
    // Puede fallar si la cuota de almacenamiento está llena o bloqueada.
    console.warn('[counterCheckoutService] Error guardando libros apartados:', err);
  }
  // Por último, avisamos a todos los componentes suscritos que la lista cambió.
  notifyListeners(books);
}

// ----------------------------------------------------------------------------
// 7. APARTAR UN LIBRO (CON NORMALIZACIÓN Y PREVENCIÓN DE DUPLICADOS)
// ----------------------------------------------------------------------------
/**
 * Aparta un libro para pedir en el mostrador (previene duplicados)
 */
export function addRequestedBook(book) {
  // Cláusula de guarda (*guard clause*): si no pasaron un objeto válido o no tiene `id`,
  // no hacemos nada y devolvemos la lista tal como está.
  if (!book || !book.id) return getRequestedBooks();

  // Obtenemos la lista actual de libros apartados.
  const current = getRequestedBooks();
  // `.some(...)` devuelve `true` si al menos un elemento cumple la condición.
  // Aquí verificamos si ya existe un libro con el mismo `id`.
  const exists = current.some((b) => b.id === book.id);
  // Si ya estaba apartado, evitamos duplicarlo y regresamos la lista sin cambios.
  if (exists) return current;

  // Normalizamos el objeto del libro antes de guardarlo.
  // ¿Por qué hacemos esto? Porque distintos orígenes de datos en la app pueden traer
  // campos en español (`titulo`, `autor`) o en inglés (`title`, `author`), o incluso omitir algunos.
  // Con el operador `||` (OR lógico) elegimos el primer valor disponible o un texto por defecto.
  const normalized = {
    // Identificador único del libro.
    id: book.id,
    // Título del libro (acepta español, inglés o valor genérico).
    titulo: book.titulo || book.title || 'Sin título',
    // Autor del libro.
    autor: book.autor || book.author || 'Autor no especificado',
    // Cultura o categoría temática asociada.
    cultura: book.cultura || book.category || 'Cultura Viva de Nayarit',
    // Código ISBN o clasificación física para ubicarlo rápido en la biblioteca.
    isbn: book.isbn || book.codigo || book.callNumber || book.code || 'SEC-VR-01',
    // Campo `codigo` espejado con las mismas alternativas para compatibilidad con la ficha impresa/modal.
    codigo: book.codigo || book.isbn || book.callNumber || book.code || 'SEC-VR-01',
    // Sección o sala física donde se encuentra el ejemplar.
    seccion: book.seccion || book.category || 'Sala de Culturas Vivas & VR (SEC-VR-01)',
    // Editorial responsable de la publicación.
    editorial: book.editorial || 'Fondo Editorial Indígena de Nayarit',
    // Año de publicación (acepta `anio` o `year`).
    anio: book.anio || book.year || '2024',
    // Operador ternario: si `stock` es estrictamente un número (`typeof ... === 'number'`),
    // respetamos incluso el 0; si no viene como número, asumimos 1 ejemplar.
    stock: typeof book.stock === 'number' ? book.stock : 1,
    // Marca de tiempo exacta en formato internacional ISO 8601 (ej. "2026-05-01T18:30:00.000Z").
    fechaApartado: new Date().toISOString()
  };

  // Creamos un NUEVO arreglo copiando los libros existentes (`...current`, operador spread)
  // y añadiendo el libro normalizado al final (enfoque inmutable).
  const updated = [...current, normalized];
  // Guardamos la nueva lista y notificamos a los suscriptores.
  saveRequestedBooks(updated);
  // Devolvemos el arreglo actualizado para que quien llamó la función pueda usarlo de inmediato.
  return updated;
}

// ----------------------------------------------------------------------------
// 8. QUITAR UN LIBRO DE LA LISTA
// ----------------------------------------------------------------------------
/**
 * Quita un libro de la lista de apartados para mostrador
 */
export function removeRequestedBook(bookId) {
  // Leemos la lista actual.
  const current = getRequestedBooks();
  // `.filter(...)` construye un nuevo arreglo conservando todos los libros cuyo `id`
  // sea DIFERENTE (`!==`) al `bookId` que queremos eliminar.
  const updated = current.filter((b) => b.id !== bookId);
  // Persistimos el cambio y notificamos a la UI.
  saveRequestedBooks(updated);
  // Retornamos la lista resultante.
  return updated;
}

// ----------------------------------------------------------------------------
// 9. CONSULTAR SI UN LIBRO YA FUE APARTADO
// ----------------------------------------------------------------------------
/**
 * Verifica si un libro ya está apartado
 */
export function isBookRequested(bookId) {
  // Obtenemos la lista actual y devolvemos `true` o `false` según si el `bookId` está presente.
  // Esto sirve en los botones de la UI para pintar "Apartado" vs "Apartar libro".
  const current = getRequestedBooks();
  return current.some((b) => b.id === bookId);
}

// ----------------------------------------------------------------------------
// 10. LIMPIAR SESIÓN AL FINALIZAR LA VISITA
// ----------------------------------------------------------------------------
/**
 * Limpia todos los libros apartados y genera un nuevo folio (fin de visita)
 */
export function clearRequestedBooks() {
  // Vaciamos el estado en memoria y borramos el folio actual para que el próximo
  // visitante reciba un folio completamente nuevo al llamar `getFolio()`.
  inMemoryBooks = [];
  inMemoryFolio = null;
  try {
    // Eliminamos ambas claves del `sessionStorage` si está disponible.
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      window.sessionStorage.removeItem(FOLIO_KEY);
    }
  } catch (err) {
    // Si falla el borrado en almacenamiento, solo advertimos; la memoria ya quedó limpia.
    console.warn('[counterCheckoutService] Error limpiando sesión:', err);
  }
  // Avisamos a todos los componentes suscritos que la lista ahora está vacía (`[]`).
  notifyListeners([]);
}

// ----------------------------------------------------------------------------
// 11. SUSCRIPCIÓN REACTIVA PARA COMPONENTES
// ----------------------------------------------------------------------------
/**
 * Suscripción reactiva para componentes que listen cambios en los libros del mostrador
 */
// Un componente de React normalmente llama esto dentro de un `useEffect`:
//   useEffect(() => subscribeRequestedBooks(setBooks), []);
// Al devolver la función de limpieza `() => listeners.delete(callback)`, React
// cancela automáticamente la suscripción cuando el componente se desmonta (evita fugas de memoria).
export function subscribeRequestedBooks(callback) {
  // Registramos el callback en el conjunto de suscriptores.
  listeners.add(callback);
  // Retornamos la función de desuscripción (*unsubscribe*).
  return () => {
    listeners.delete(callback);
  };
}
