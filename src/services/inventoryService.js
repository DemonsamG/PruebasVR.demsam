/**
 * ============================================================================
 * 🎥 EPISODIO TUTORIAL: Servicio de Inventario Bibliográfico (inventoryService.js)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a un nuevo episodio de cómo está construido BiblioVR /
 * Museo Virtual Wixárika!
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * ----------------------------------------------------------------------------
 * Este archivo es el "cerebro del inventario de libros" de la Biblioteca Pública
 * Solón Argüello dentro de BiblioVR. Administra EXCLUSIVAMENTE los libros
 * correspondientes a las Culturas Vivas de Nayarit (Wixárika, Náayeri / Cora,
 * O'dam / Tepehuano y Mexicanero) que existen en la base de datos o se
 * recomiendan dentro de la sala de Realidad Virtual (VR).
 *
 * Además, resuelve un problema súper común en aplicaciones reales:
 * ¿Qué pasa si la biblioteca tiene internet y Supabase está configurado? ->
 *   Lee y guarda directamente en la nube (tabla `public.libros`).
 * ¿Qué pasa si se va el internet o estamos en modo local/demostración? ->
 *   Usa un respaldo automático en `localStorage` del navegador y un catálogo
 *   base incluido en el código para que el museo nunca aparezca vacío.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER EN ESTE ARCHIVO:
 * ----------------------------------------------------------------------------
 * 1. JavaScript moderno (ES6+): `import`/`export`, funciones flecha (`=>`),
 *    operador spread (`...`), encadenamiento opcional (`?.`), operador nullish
 *    coalescing (`??`), `Set`, `Array.prototype.map/filter/find/flatMap`.
 * 2. Programación asíncrona: `async` / `await` y manejo de errores con
 *    `try` / `catch` y `throw`.
 * 3. Supabase (PostgreSQL en la nube): consultas relacionales con `.select()`,
 *    inserciones (`.insert()`), actualizaciones (`.update()`), borrados
 *    (`.delete()`), funciones RPC (`.rpc()`), sesiones de autenticación y
 *    diagnóstico de permisos RLS (Row Level Security / Seguridad a nivel de fila).
 * 4. Tolerancia a migraciones: cómo evitar que la app truene si a la base de
 *    datos todavía le faltan columnas opcionales nuevas (`recomendado`, `sinopsis`).
 * 5. Persistencia local (`localStorage`) y patrón Observador / Suscripción
 *    (`subscribeInventory`) para avisar en tiempo real a los componentes React.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * ----------------------------------------------------------------------------
 * - Depende de:
 *   • `src/lib/supabaseClient.js` -> nos da el cliente `supabase` y la bandera
 *     `isSupabaseConfigured` para saber si hay credenciales de nube activas.
 *   • `src/services/culturalService.js` -> nos da `getCultures()` y
 *     `DEFAULT_CULTURAS` para validar que cada libro pertenezca a una cultura viva.
 * - Es usado por:
 *   • `src/views/BooksManagementView.jsx` -> panel administrativo donde el
 *     bibliotecario agrega, edita, elimina, ajusta stock y recomienda libros.
 *   • `src/views/DashboardView.jsx` -> muestra estadísticas del inventario.
 *   • `src/components/RecommendedBooksPanel.jsx` -> muestra los libros
 *     recomendados a los visitantes del museo.
 *   • `src/services/bookService.js` -> reutiliza utilidades como `isLegacySeed`
 *     y funciones de inventario.
 *   • Suites de pruebas unitarias (`culturalAndInventoryService.test.js`,
 *     `coverService.test.js`, `adminCuentasYLibros.test.jsx`, etc.).
 * ============================================================================
 */

// ============================================================================
// SECCIÓN 1: IMPORTACIONES (Conectando piezas de otros archivos)
// ============================================================================

// Traemos `supabase` (el objeto para hablar con nuestra base de datos en la nube)
// y `isSupabaseConfigured` (un booleano true/false que indica si las variables
// de entorno VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY están configuradas).
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

// Traemos `getCultures` (función asíncrona que obtiene el catálogo de culturas
// vivas) y `DEFAULT_CULTURAS` (arreglo de respaldo por si falla la red o está vacío).
import { getCultures, DEFAULT_CULTURAS } from './culturalService';

// ============================================================================
// SECCIÓN 2: CATÁLOGO BASE POR DEFECTO (Libros semilla reales)
// ============================================================================
// Cuando la app arranca sin conexión o cuando la tabla `libros` en Supabase
// todavía está vacía, usamos este arreglo `DEFAULT_INVENTORY_BOOKS`.
// Lo exportamos con `export const` para que otros archivos o tests puedan leerlo.
//
// Estructura de cada objeto libro:
// - id: identificador único (en catálogo base es texto legible; en BD será UUID).
// - titulo / autor: datos bibliográficos principales que ve el visitante.
// - cultura_id / cultura: enlace a la cultura viva correspondiente (ej. Wixárika).
// - isbn / codigo: identificador editorial (ISBN) y clave interna de ubicación.
// - stock: cantidad de ejemplares físicos disponibles en biblioteca.
// - disponible: bandera rápida (true/false) para saber si se puede prestar.
// - recomendado: indica si aparece destacado en el menú de libros del museo VR.
// - anio / editorial / seccion: metadatos de publicación y ubicación física.
// - sinopsis: breve descripción que ayuda al visitante a decidir si le interesa.
// - portada_url: ruta pública (dentro de `public/`) hacia la imagen de portada.
export const DEFAULT_INVENTORY_BOOKS = [
  // Primer libro del catálogo base: recopilación bilingüe de tradición oral wixárika.
  {
    id: 'lib-wix-relatos-huicholes',
    titulo: 'Relatos Huicholes',
    autor: 'Lucila Mondragón, Jacqueline Tello y Argelia Valdez (Compiladoras)',
    cultura_id: 'e841c27e-1cd8-47ad-8794-eb5ca0f7d943',
    cultura: 'Wixárika',
    isbn: '968-29-8518-8',
    codigo: '968-29-8518-8',
    stock: 4,
    disponible: true,
    recomendado: true,
    anio: 1996,
    editorial: 'Consejo Nacional para la Cultura y las Artes (CONACULTA)',
    seccion: 'Sala de Culturas Vivas & VR (SEC-VR-01)',
    sinopsis: 'Recopilación bilingüe (wixárika - español) de la tradición oral y riqueza mítica del pueblo wixárika: el origen del sol y la luna, el fuego sagrado de Tatewari, el diluvio y la creación cósmica.',
    portada_url: '/portadas/portada_relatos_huicholes.jpg'
  },
  // Segundo libro del catálogo base: estudio antropológico contemporáneo sobre el pueblo wixárika.
  {
    id: 'lib-wix-cultura-desafios',
    titulo: 'La cultura wixárika ante los desafíos del mundo actual',
    autor: 'Sarah Corona Berkin & Rozenn Le Mûr (Coordinadoras)',
    cultura_id: 'e841c27e-1cd8-47ad-8794-eb5ca0f7d943',
    cultura: 'Wixárika',
    isbn: '978-607-8423-62-0',
    codigo: '978-607-8423-62-0',
    stock: 3,
    disponible: true,
    recomendado: true,
    anio: 2015,
    editorial: 'Consejo Nacional para la Cultura y las Artes (CONACULTA)',
    seccion: 'Sala de Culturas Vivas & VR (SEC-VR-01)',
    sinopsis: 'Análisis antropológico sobre la identidad, comunicación intercultural y negociación de la comunidad wixárika ante la modernidad, la educación y los retos contemporáneos.',
    portada_url: '/portadas/portada_cultura_wixarika_desafios.jpg'
  }
];

// ============================================================================
// SECCIÓN 3: FILTRO DE SEMILLAS ANTIGUAS (LEGACY SEEDS)
// ============================================================================
// En versiones tempranas del proyecto existieron libros ficticios ("dummy") de
// prueba tanto en `localStorage` como en scripts SQL viejos.
// Guardamos todos esos IDs antiguos en un `Set` de JavaScript.
// ¿Por qué `new Set([...])` en vez de un arreglo normal `Array`?
// Porque verificar `LEGACY_SEED_IDS.has(id)` es instantáneo —complejidad O(1)—
// sin importar cuántos elementos tenga, y además garantiza que no haya duplicados.
const LEGACY_SEED_IDS = new Set([
  // IDs de texto cortos usados en prototipos iniciales locales
  'lib-wix-01',
  'lib-cora-01',
  'lib-wix-02',
  'lib-tep-01',
  'lib-wix-03',
  'lib-mex-01',
  'lib-wix-04',
  'lib-cora-02',
  'lib-tep-02',
  // UUIDs de semillas viejas que pudieron haber quedado en alguna base de datos de pruebas
  '31941e66-2db5-451c-9cea-fa7abd84106c',
  '386514d5-051c-43a9-835c-447b1b81c96c',
  'd4f07e59-af42-4ed2-adb1-231188211b5f',
  'e3b6991f-a5aa-4dbb-81c0-1327f044e5d8',
  '026642bd-81a1-4fed-910f-ea9d925d8cec',
  '67938f42-d141-42f2-ac22-5cdc7f2b50c5',
  '7c2ce220-cf79-4c4f-9bbf-0177a45cf904',
  '86827ab4-a775-412c-8ca3-38b2598ce74a',
  'd8f3ab75-b6d5-46a3-b6c4-f87b2c91f07d',
  'c3364e0d-7245-4201-959d-740d9b0ef52d'
]);

// Función auxiliar exportada: recibe un objeto libro `b` y devuelve `true` si
// debemos ignorarlo/descartarlo porque es inválido o pertenece a los datos
// ficticios antiguos.
export function isLegacySeed(b) {
  // Si el elemento es null, undefined o vacío, lo descartamos de inmediato.
  if (!b) return true;
  // Si el libro tiene un `id` y ese `id` está en nuestra lista negra `LEGACY_SEED_IDS`, devolvemos true.
  if (b.id && LEGACY_SEED_IDS.has(b.id)) return true;
  // En cualquier otro caso, es un libro válido (real o del catálogo base actual).
  return false;
}

// ============================================================================
// SECCIÓN 4: ESTADO EN MEMORIA, LOCALSTORAGE Y PATRÓN OBSERVADOR (PUB-SUB)
// ============================================================================

// Nombre de la "llave" bajo la cual guardamos la copia del inventario dentro
// de `window.localStorage` (el almacenamiento persistente del navegador).
const STORAGE_KEY = 'bibliovr_libros_inventario';

// Bandera interna en memoria del módulo: recuerda si la última lectura a
// Supabase encontró al menos 1 libro real en la tabla `public.libros`.
// Empieza en `true` por precaución hasta que `getInventoryBooks()` confirme lo contrario.
// ¿La última lectura encontró libros reales en la base de datos?
let databaseHasBooks = true;

// `listeners` es un `Set` de funciones callback (patrón Observador / Pub-Sub).
// Cada componente React que quiera enterarse automáticamente cuando cambie el
// inventario se registra aquí mediante `subscribeInventory(miFuncion)`.
const listeners = new Set();

// Recorre todos los suscriptores registrados y les avisa entregándoles la nueva
// lista de libros `books`.
function notifyListeners(books) {
  // `.forEach()` ejecuta el bloque por cada función `listener` guardada en el Set.
  listeners.forEach((listener) => {
    // Envolvemos cada llamada en `try/catch`: así, si un componente tiene un error
    // inesperado, NO rompe la notificación para el resto de componentes suscritos.
    try {
      listener(books);
    } catch (err) {
      // Mostramos una advertencia en la consola del desarrollador para poder depurarlo.
      console.warn('[inventoryService] Error en listener:', err);
    }
  });
}

// Limpia por completo la copia local del inventario en `localStorage` y notifica
// a todos los suscriptores enviando un arreglo vacío `[]`. Útil en pruebas o al reiniciar caché.
export function clearInventoryBooks() {
  // Comprobamos `typeof window !== 'undefined'` para evitar fallos si el código
  // corre en un entorno sin navegador (como Node.js puro o tests SSR).
  if (typeof window !== 'undefined' && window.localStorage) {
    // Borra únicamente nuestra llave `STORAGE_KEY` sin tocar otros datos del navegador.
    window.localStorage.removeItem(STORAGE_KEY);
  }
  // Avisamos a la interfaz que la lista local quedó vacía.
  notifyListeners([]);
}

// Lee el inventario guardado previamente en `localStorage`.
// Si no existe nada válido o ocurre un error de lectura/parseo, devuelve una
// copia fresca de `DEFAULT_INVENTORY_BOOKS`.
function loadLocalBooks() {
  try {
    // Verificamos que estamos en un entorno con `window.localStorage` disponible.
    if (typeof window !== 'undefined' && window.localStorage) {
      // `getItem` devuelve un texto en formato JSON (string) o `null` si no existe.
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        // `JSON.parse` transforma ese texto JSON de vuelta a un arreglo real de JavaScript.
        const parsed = JSON.parse(raw);
        // Validamos que efectivamente sea un arreglo y que tenga al menos un libro.
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Filtramos cualquier libro viejo de pruebas que pudiera seguir en caché.
          const filtered = parsed.filter((b) => !isLegacySeed(b));
          // Si sobrevivió al menos un libro válido, lo devolvemos.
          if (filtered.length > 0) return filtered;
        }
      }
    }
  } catch (err) {
    // Si el JSON estaba corrupto o el navegador bloqueó `localStorage` (ej. modo incógnito estricto),
    // atrapamos el error sin romper la app y caemos al catálogo por defecto.
    console.warn('[inventoryService] Error leyendo localStorage:', err);
  }
  // El operador spread `[...DEFAULT_INVENTORY_BOOKS]` crea un arreglo NUEVO (copia superficial)
  // para que nadie modifique accidentalmente el arreglo original constante.
  return [...DEFAULT_INVENTORY_BOOKS];
}

// Guarda el arreglo `books` en `localStorage` y dispara la notificación reactiva
// a todos los componentes suscritos.
function saveLocalBooks(books) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      // `JSON.stringify` convierte el arreglo de objetos JavaScript a texto JSON
      // porque `localStorage` solo sabe almacenar cadenas de texto.
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    }
  } catch (err) {
    // Puede fallar si el disco/cuota de almacenamiento del navegador está lleno.
    console.warn('[inventoryService] Error guardando localStorage:', err);
  }
  // Incluso si `localStorage` falló, avisamos a los listeners en memoria para que la UI se actualice.
  notifyListeners(books);
}

// ============================================================================
// SECCIÓN 5: LECTURA DEL INVENTARIO (Consulta a Supabase + Respaldo Local)
// ============================================================================

/**
 * Consulta los libros del inventario filtrando EXCLUSIVAMENTE
 * aquellos pertenecientes a las culturas vivas recomendadas o existentes en la BD.
 */
// `export async function` significa que esta función se puede importar desde otros
// archivos y que trabaja de forma asíncrona (devuelve una Promesa que se resuelve
// cuando terminan las consultas de red).
export async function getInventoryBooks() {
  // Paso 1: Obtenemos la lista oficial de culturas vivas (ej. Wixárika, Náayeri, O'dam, Mexicanero).
  // `await` pausa esta función (sin congelar la pantalla) hasta que `getCultures()` responda.
  const cultures = await getCultures();

  // Creamos un `Set` con todos los IDs de culturas válidas para búsquedas rápidas.
  const validCultureIds = new Set(cultures.map((c) => c.id));

  // Creamos un `Set` con los nombres y variantes en minúsculas de cada cultura.
  // `.flatMap(...)` devuelve un arreglo de 2 elementos por cultura ([nombre, variante])
  // y los "aplana" en una sola lista. El `?.` evita errores si `nombre` o `variante`
  // fueran undefined, y `.filter(Boolean)` elimina valores vacíos/null/undefined.
  const validCultureNames = new Set(
    cultures.flatMap((c) => [
      c.nombre?.toLowerCase(),
      c.variante?.toLowerCase()
    ]).filter(Boolean)
  );

  // Aquí acumularemos los libros crudos antes de aplicar el filtro final.
  let rawBooks = [];
  // Esta bandera nos dirá si realmente logramos leer desde Supabase (true) o no (false).
  let fromDatabase = false;

  // Paso 2: Si el proyecto tiene credenciales de Supabase configuradas, consultamos la nube.
  if (isSupabaseConfigured) {
    try {
      // Consulta SQL relacional usando el cliente de Supabase:
      // - `.from('libros')`: apunta a la tabla `public.libros`.
      // - `.select('*, culturas(id, nombre), secciones(id, nombre, codigo)')`:
      //   trae TODAS las columnas de `libros` (`*`) y hace JOIN automático con las
      //   tablas relacionadas `culturas` y `secciones` gracias a las llaves foráneas.
      // - `.order('created_at', { ascending: true })`: los ordena del más antiguo al más nuevo.
      // Desestructuramos `{ data, error }` del objeto respuesta de Supabase.
      const { data, error } = await supabase
        .from('libros')
        .select('*, culturas(id, nombre), secciones(id, nombre, codigo)')
        .order('created_at', { ascending: true });

      // Si no hubo error y Supabase devolvió un arreglo válido en `data`:
      if (!error && Array.isArray(data)) {
        // Marcamos que la respuesta sí vino directamente de la base de datos.
        fromDatabase = true;
        // Limpiamos y transformamos cada fila de la BD al formato uniforme que usa la app.
        rawBooks = data
          // Primero quitamos cualquier semilla antigua de pruebas que hubiera en la tabla.
          .filter((b) => !isLegacySeed(b))
          // Luego mapeamos cada fila `b` de PostgreSQL a nuestro objeto libro estandarizado.
          .map((b) => ({
            id: b.id,
            // Si falta el título en BD, usamos un texto seguro para no mostrar espacios en blanco.
            titulo: b.titulo || 'Sin título',
            autor: b.autor || 'Autor no especificado',
            // Preferimos el id de la relación `culturas`, si no, la columna directa `cultura_id`.
            cultura_id: b.culturas?.id || b.cultura_id || null,
            // Preferimos el nombre traído por el JOIN `culturas.nombre`, si no, un valor por defecto.
            cultura: b.culturas?.nombre || b.cultura || 'Wixárika (Huichol)',
            // El ISBN cae al código si no está registrado.
            isbn: b.isbn || b.codigo || '',
            // El código prioriza el código de la sección física, luego código/ISBN, o el código VR por defecto.
            codigo: b.secciones?.codigo || b.codigo || b.isbn || 'SEC-VR-01',
            // Verificamos con `typeof` que `stock` sea número (así `0` se respeta y no se cambia a 1).
            stock: typeof b.stock === 'number' ? b.stock : 1,
            // Un libro está disponible si NO fue marcado explícitamente como `false` Y además tiene stock > 0 (o stock null).
            disponible: b.disponible !== false && (b.stock === null || b.stock > 0),
            // Si la columna `recomendado` existe y no es null, la convertimos a booleano; si aún no existe en BD, asumimos true.
            recomendado: b.recomendado !== undefined && b.recomendado !== null ? Boolean(b.recomendado) : true,
            // Soportamos tanto `anio_publicacion` (nombre en BD) como `anio` (nombre corto).
            anio: b.anio_publicacion || b.anio || 2024,
            editorial: b.editorial || 'Fondo Cultural de Nayarit',
            // Nombre de la sala/sección física obtenida por JOIN o texto directo.
            seccion: b.secciones?.nombre || b.seccion || 'Sala de Culturas Vivas & VR',
            seccion_id: b.seccion_id || null,
            // Soportamos `sinopsis` o un posible campo alterno `descripcion`.
            sinopsis: b.sinopsis || b.descripcion || '',
            // URLs opcionales de portada y archivo digital (PDF/epub).
            portada_url: b.portada_url || null,
            archivo_digital_url: b.archivo_digital_url || null
          }));
      }
    } catch (err) {
      // Si se cortó el internet o Supabase lanzó una excepción, no rompemos la pantalla:
      // registramos un mensaje informativo y continuaremos con el respaldo local.
      console.info('[inventoryService] Usando catálogo local de Culturas Vivas:', err?.message);
    }
  }

  // Paso 3: Decidimos de dónde sacar los libros si la BD respondió vacía o si no hubo conexión.
  // Con la base de datos disponible, el panel muestra lo mismo que el museo: los libros guardados o,
  // si todavía no hay ninguno, el catálogo base. La copia local solo se usa sin conexión.
  if (fromDatabase) {
    // Actualizamos la bandera del módulo: ¿la tabla `libros` ya tiene registros reales?
    databaseHasBooks = rawBooks.length > 0;
    // Si la tabla está vacía, mostramos temporalmente los libros del catálogo base
    // para que el museo no aparezca sin contenido.
    if (!databaseHasBooks) rawBooks = [...DEFAULT_INVENTORY_BOOKS];
  } else if (rawBooks.length === 0) {
    // Si no hubo conexión a BD (o Supabase no está configurado), cargamos de `localStorage`.
    rawBooks = loadLocalBooks();
  }

  // Paso 4: Filtro de seguridad y pertenencia a Culturas Vivas.
  // Filtrar: libros de culturas vivas recomendadas o registrados en la base de datos (excluyendo semillas dummy anteriores)
  const filtered = rawBooks
    // Doble chequeo: nunca dejar pasar una semilla dummy antigua.
    .filter((b) => !isLegacySeed(b))
    // Verificamos si el libro corresponde a la BD o a una cultura viva reconocida.
    .filter((book) => {
      // Si estamos conectados con Supabase y el libro ya trae ID, lo aceptamos tal cual vino de BD.
      if (isSupabaseConfigured && book.id) return true;
      // Si el `cultura_id` coincide exactamente con uno de los IDs de culturas vivas, pasa.
      if (book.cultura_id && validCultureIds.has(book.cultura_id)) return true;
      // Si solo tiene el nombre de la cultura en texto, hacemos una comparación flexible
      // ignorando mayúsculas/minúsculas (ej. "Wixárika" coincide con "Wixárika (Huichol)").
      if (book.cultura) {
        const lower = book.cultura.toLowerCase();
        for (const validName of validCultureNames) {
          if (lower.includes(validName) || validName.includes(lower)) return true;
        }
      }
      // Si no cumplió ninguna regla, se excluye del inventario de Culturas Vivas.
      return false;
    });

  // Paso 5: Sincronizamos el resultado en `localStorage` (esto también notifica a los listeners)
  // y devolvemos la lista filtrada a quien llamó `getInventoryBooks()`.
  saveLocalBooks(filtered);
  return filtered;
}

// ============================================================================
// SECCIÓN 6: ESCRITURA EN SUPABASE, MIGRACIONES OPCIONALES Y PERMISOS (RLS)
// ============================================================================
// ---------------------------------------------------------------------------
// Escritura en Supabase
// ---------------------------------------------------------------------------
// La tabla public.libros genera su propio id (UUID). Las columnas `recomendado` y `sinopsis` se
// agregan con la migración supabase/migrations/20261202_libros_recomendado_sinopsis.sql; mientras no
// se aplique, se guardan los demás campos y esos dos se omiten (sin perder el libro).

// Expresión regular (RegEx) que valida el formato estándar de un UUID v4 / genérico:
// 8 hex - 4 hex - 4 hex - 4 hex - 12 hex (la bandera `i` permite mayúsculas o minúsculas).
// Ejemplo válido: "e841c27e-1cd8-47ad-8794-eb5ca0f7d943".
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Helper exportado: devuelve `true` si el `id` tiene formato UUID (es decir, ya fue
// generado por PostgreSQL en Supabase), o `false` si es un ID local como `'lib-wix-relatos-huicholes'`.
export const isDatabaseId = (id) => UUID_RE.test(String(id || ''));

// Lista de columnas nuevas que podrían no existir todavía en bases de datos sin migrar.
const OPTIONAL_COLUMNS = ['recomendado', 'sinopsis'];
// Caché en memoria: si detectamos una vez que la BD no tiene esas columnas, lo recordamos
// para no provocar el mismo error en cada escritura posterior.
let optionalColumnsMissing = false;

// Revisa si un error devuelto por Supabase/PostgREST indica "columna inexistente":
// - 'PGRST204': código de PostgREST cuando una columna no está en el schema cache.
// - '42703': código estándar de PostgreSQL para `undefined_column`.
// - `/column/i`: respaldo por texto si el mensaje menciona la palabra "column".
function isMissingColumnError(error) {
  return Boolean(error) && (error.code === 'PGRST204' || error.code === '42703' || /column/i.test(error.message || ''));
}

/** Convierte un libro del inventario a las columnas de public.libros. */
// Esta función "traduce" un objeto libro de la interfaz frontend a las columnas
// exactas que espera la tabla SQL `public.libros` en PostgreSQL.
export function toDatabaseRow(book) {
  const row = {
    titulo: book.titulo,
    autor: book.autor,
    // Solo mandamos `cultura_id` si es un UUID real; enviar texto libre rompería la columna UUID de SQL.
    cultura_id: isDatabaseId(book.cultura_id) ? book.cultura_id : null,
    // Si el ISBN viene vacío, enviamos `null` para no violar restricciones UNIQUE con cadenas `""`.
    isbn: book.isbn || null,
    stock: book.stock,
    disponible: book.disponible,
    // En la BD la columna se llama `anio_publicacion` y es entera; `parseInt(..., 10)` convierte a base 10.
    anio_publicacion: Number.parseInt(book.anio, 10) || null,
    editorial: book.editorial || null,
    // Si `recomendado` es undefined o true, se guarda `true`; solo es `false` si explícitamente es `false`.
    recomendado: book.recomendado !== false,
    sinopsis: book.sinopsis || null
  };
  // Siempre se manda: así "Quitar" la portada también se guarda
  // (al enviar `null` explícitamente, PostgreSQL borra el valor anterior en lugar de ignorar la columna).
  row.portada_url = book.portada_url || null;
  // Solo incluimos `archivo_digital_url` si realmente hay una URL de archivo digital.
  if (book.archivo_digital_url) row.archivo_digital_url = book.archivo_digital_url;
  return row;
}

// Crea manualmente un objeto `Error` simulando el error de permisos de PostgreSQL (`42501`).
// ¿Por qué hace falta esto? Porque en PostgreSQL cuando las políticas RLS (Row Level Security)
// impiden modificar una fila, UPDATE/DELETE simplemente devuelven 0 filas afectadas sin error.
// Las reglas de la base de datos (RLS) no marcan error: simplemente no cambian ninguna fila
function permissionError() {
  const err = new Error('permission denied: row-level security');
  // '42501' es el código oficial de PostgreSQL para `insufficient_privilege`.
  err.code = '42501';
  return err;
}

/**
 * Cuando la base de datos bloquea un cambio, averigua qué rol le reconoce a la sesión actual para
 * explicarlo al administrador (el panel puede decir "Administrador" aunque el perfil no exista).
 */
// En lugar de mostrar un críptico "Error 42501", esta función hace trabajo de detective:
// consulta la sesión, la tabla `profiles` y la función RPC `es_personal_biblioteca` para
// pegar en `err.userMessage` una explicación clara en español para el bibliotecario.
export async function explainPermissionError(err) {
  // Si no es un error de permisos/RLS, lo devolvemos sin tocarlo (ej. error de ISBN duplicado 23505).
  if (!err || (err.code !== '42501' && !/row-level security|permission/i.test(err.message || ''))) return err;
  try {
    // 1) Preguntamos a Supabase Auth quién está autenticado en este navegador.
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData?.session?.user?.id;
    // Si no hay usuario en sesión, el token caducó o cerró sesión en otra pestaña.
    if (!userId) {
      err.userMessage = 'Tu sesión expiró. Cierra sesión y vuelve a entrar.';
      return err;
    }
    // 2) Buscamos su fila en la tabla `profiles` para leer su columna `role`.
    // `.maybeSingle()` devuelve un objeto o `null` (sin lanzar error si no existe fila).
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();
    // 3) Llamamos a la función SQL (RPC) `es_personal_biblioteca()` que usan las políticas RLS.
    const { data: isStaff } = await supabase.rpc('es_personal_biblioteca');
    // 4) Según lo que descubrimos, redactamos el diagnóstico exacto para el administrador:
    if (profileError || !profile) {
      err.userMessage =
        'La base de datos no encontró tu perfil en la tabla profiles, por eso no te reconoce como administrador.';
    } else if (isStaff === false) {
      // `profile.role ?? 'vacío'` usa el operador nullish coalescing: si `role` es null/undefined muestra 'vacío'.
      err.userMessage = `La base de datos tiene tu rol como "${profile.role ?? 'vacío'}"; para guardar libros debe ser exactamente "admin" o "bibliotecario".`;
    } else {
      err.userMessage = `Tu rol es "${profile.role}", pero una regla de la tabla libros bloqueó el cambio. Revisa las reglas (RLS) de libros.`;
    }
  } catch {
    // Si incluso el diagnóstico falla (por ejemplo sin red), lo ignoramos silenciosamente.
    // Sin más detalle: se usa el mensaje general
  }
  return err;
}

// Devuelve una copia de la fila `row` eliminando las columnas opcionales (`recomendado`, `sinopsis`).
// Usamos `{ ...row }` para clonar el objeto y no mutar el original.
function withoutOptional(row) {
  const copy = { ...row };
  OPTIONAL_COLUMNS.forEach((c) => delete copy[c]);
  return copy;
}

/**
 * Ejecuta una escritura con `build(row)` y revisa el resultado: si faltan las columnas opcionales,
 * reintenta sin ellas; si las reglas de la base de datos no dejan escribir (0 filas), lanza error.
 */
// `writeRow` es una función de orden superior: recibe los datos `row` y una función `build`
// que sabe construir la operación de Supabase (ya sea INSERT o UPDATE). Así evitamos
// duplicar toda la lógica de reintentos y validación de permisos entre insertar y actualizar.
async function writeRow(row, build) {
  // Si ya sabíamos que faltan columnas opcionales, las quitamos desde el primer intento.
  const first = optionalColumnsMissing ? withoutOptional(row) : row;
  // Ejecutamos la operación contra Supabase esperando `{ data, error }`.
  let { data, error } = await build(first);
  // Si falló por columna inexistente y era la primera vez que nos pasaba:
  if (error && !optionalColumnsMissing && isMissingColumnError(error)) {
    // Recordamos que esta BD no tiene las columnas opcionales...
    optionalColumnsMissing = true;
    // ...y reintentamos automáticamente la misma operación sin ellas.
    // Nota de sintaxis JS: los paréntesis externos `({ ... } = ...)` son obligatorios al
    // reasignar variables existentes con desestructuración de objetos.
    ({ data, error } = await build(withoutOptional(row)));
  }
  // Si sigue habiendo un error real, lo enriquecemos con explicación de permisos y lo lanzamos.
  if (error) throw await explainPermissionError(error); // conserva el código (23505, 42501...)
  // Si no hubo error pero Supabase devolvió 0 filas, significa que RLS bloqueó la escritura.
  if (!Array.isArray(data) || data.length === 0) throw await explainPermissionError(permissionError());
  // Todo salió bien: devolvemos la primera fila confirmada por PostgreSQL (contiene el `id`).
  return data[0];
}

// Atajo para INSERTAR una fila nueva en `public.libros` y pedirle a Postgres que nos devuelva su `id`.
const insertRow = (row) => writeRow(row, (r) => supabase.from('libros').insert(r).select('id'));

/**
 * La primera vez que el administrador guarda algo y la base de datos aún no tiene libros, se suben
 * también los libros del catálogo base: así no desaparecen del museo al llegar el primer libro real.
 */
// El parámetro opcional `exceptId` permite saltar un libro concreto (por ejemplo, cuando
// el administrador está editando o eliminando uno de los libros del catálogo base).
async function ensureBaseCatalogInDatabase(exceptId) {
  // Si la base de datos ya tiene libros reales, no hacemos nada.
  if (databaseHasBooks) return;
  // Recorremos cada libro del catálogo base y lo subimos secuencialmente con `for...of` y `await`.
  for (const base of DEFAULT_INVENTORY_BOOKS) {
    if (base.id !== exceptId) await insertRow(toDatabaseRow(base));
  }
  // Marcamos la bandera como `true` para no volver a sembrar el catálogo base nunca más.
  databaseHasBooks = true;
}

// Atajo para ACTUALIZAR una fila existente en `public.libros` filtrando por `.eq('id', id)`.
const updateRow = (id, row) => writeRow(row, (r) => supabase.from('libros').update(r).eq('id', id).select('id'));

// ============================================================================
// SECCIÓN 7: NORMALIZACIÓN DE DATOS (Limpieza antes de guardar)
// ============================================================================

// `normalizeBook` limpia y estandariza los datos que llegan desde un formulario
// (pueden traer espacios extras, números como texto `'5'`, o campos vacíos).
// El parámetro `base = {}` permite combinar cambios parciales sobre un libro ya existente.
function normalizeBook(bookData, cultures, base = {}) {
  // Buscamos a qué cultura viva corresponde el libro: primero por `cultura_id`,
  // luego por nombre ignorando mayúsculas; si no coincide, usamos la primera cultura disponible.
  const matchedCulture =
    cultures.find((c) => c.id === bookData.cultura_id || c.nombre?.toLowerCase() === bookData.cultura?.toLowerCase()) ||
    cultures[0] ||
    DEFAULT_CULTURAS[0];
  // Convertimos el stock a entero y garantizamos con `Math.max(0, ...)` que nunca sea negativo.
  const stockNumber = Math.max(0, parseInt(bookData.stock ?? base.stock, 10) || 0);
  // Devolvemos un objeto nuevo limpio mezclando `base` con todos los campos normalizados.
  return {
    ...base,
    // `.trim()` quita espacios accidentales al inicio y final de lo que tecleó el usuario.
    titulo: bookData.titulo?.trim() || base.titulo || 'Sin título',
    autor: bookData.autor?.trim() || base.autor || 'Autor no especificado',
    cultura_id: matchedCulture.id,
    cultura: matchedCulture.nombre,
    // Con `??` permitimos que el usuario deje el ISBN en cadena vacía `""` si quiere borrarlo.
    isbn: bookData.isbn?.trim() ?? base.isbn ?? '',
    codigo: bookData.codigo?.trim() || bookData.isbn?.trim() || base.codigo || 'SEC-VR-01',
    stock: stockNumber,
    // Disponible solo es `true` si hay al menos 1 ejemplar y no se desactivó explícitamente.
    disponible: stockNumber > 0 && (bookData.disponible ?? base.disponible) !== false,
    // Respeta si se pasó un booleano explícito; si no, hereda `base.recomendado` (por defecto `true`).
    recomendado: bookData.recomendado !== undefined ? Boolean(bookData.recomendado) : base.recomendado !== false,
    // Convierte el año a número entero; si viene vacío o inválido, usa el año actual del sistema.
    anio: parseInt(bookData.anio ?? base.anio, 10) || new Date().getFullYear(),
    editorial: bookData.editorial?.trim() || base.editorial || 'Fondo Editorial Indígena de Nayarit',
    seccion: bookData.seccion?.trim() || base.seccion || 'Sala de Culturas Vivas & VR (SEC-VR-01)',
    sinopsis: bookData.sinopsis?.trim() ?? base.sinopsis ?? '',
    // Si el formulario envió `portada_url` (incluso `null` o `""` para quitarla), se aplica; si no, se conserva la anterior.
    portada_url: bookData.portada_url !== undefined ? bookData.portada_url || null : base.portada_url || null,
    archivo_digital_url: bookData.archivo_digital_url || base.archivo_digital_url || null
  };
}

// ============================================================================
// SECCIÓN 8: OPERACIONES CRUD DEL INVENTARIO (Crear, Editar, Eliminar)
// ============================================================================

/**
 * Agrega un nuevo libro al inventario. Con Supabase se guarda en public.libros (de ahí lo lee el
 * menú "Libros recomendados" del museo); si falla, se lanza el error para avisar al administrador.
 */
export async function addBookToInventory(bookData) {
  // Obtenemos culturas vigentes y normalizamos los datos del formulario.
  const cultures = await getCultures();
  const book = normalizeBook(bookData, cultures);

  // Camino A: Con Supabase conectado (modo producción / biblioteca en línea).
  if (isSupabaseConfigured) {
    // Si la tabla estaba vacía, subimos primero el catálogo base para no perderlo.
    await ensureBaseCatalogInDatabase();
    // Insertamos el libro nuevo y recibimos `{ id: "<uuid-generado>" }`.
    const created = await insertRow(toDatabaseRow(book));
    // Armamos el objeto final con el UUID oficial asignado por PostgreSQL.
    const saved = { ...book, id: created.id };
    // Recargamos el inventario completo desde BD para sincronizar caché local y listeners.
    await getInventoryBooks();
    return saved;
  }

  // Camino B: Modo local / sin Supabase. Generamos un ID único usando la marca de tiempo (`Date.now()`).
  const saved = { ...book, id: bookData.id || `lib-${Date.now()}` };
  // Colocamos el libro recién creado al principio de la lista y guardamos en `localStorage`.
  saveLocalBooks([saved, ...loadLocalBooks()]);
  return saved;
}

/**
 * Actualiza la información o inventario de un libro. Un libro del catálogo base (que aún no está en
 * la base de datos) se guarda como registro nuevo para que el museo también lo vea.
 */
export async function updateBookInInventory(id, updatedFields) {
  // Buscamos el libro actual en la copia local para combinar sus campos anteriores con los nuevos.
  const current = loadLocalBooks();
  const existing = current.find((b) => b.id === id);
  // Si no existe ningún libro con ese `id`, devolvemos `null` para indicar que no se encontró.
  if (!existing) return null;

  // Normalizamos el resultado de fusionar `{ ...existing, ...updatedFields }`.
  const cultures = await getCultures();
  const updatedBook = { ...normalizeBook({ ...existing, ...updatedFields }, cultures, existing), id };

  // Camino A: Con Supabase configurado.
  if (isSupabaseConfigured) {
    if (isDatabaseId(id)) {
      // Caso 1: Ya es un libro guardado en PostgreSQL (tiene UUID) -> hacemos UPDATE directo.
      await updateRow(id, toDatabaseRow(updatedBook));
    } else {
      // Caso 2: Es un libro del catálogo base (ID textual, aún no estaba en BD) ->
      // subimos los otros libros base (omitiendo este `id`) e insertamos esta versión editada.
      await ensureBaseCatalogInDatabase(id);
      const created = await insertRow(toDatabaseRow(updatedBook));
      // Actualizamos su ID al nuevo UUID real que generó Supabase.
      updatedBook.id = created.id;
    }
    // Refrescamos todo el inventario desde la BD para mantener la UI 100% sincronizada.
    await getInventoryBooks();
    return updatedBook;
  }

  // Camino B: Modo local -> usamos `.map()` para reemplazar únicamente el libro que coincide con `id`.
  saveLocalBooks(current.map((b) => (b.id === id ? updatedBook : b)));
  return updatedBook;
}

/**
 * Quita / Elimina un libro del inventario
 */
export async function removeBookFromInventory(id) {
  // Caso 1: Supabase activo y el libro tiene UUID real -> ejecutamos DELETE en `public.libros`.
  if (isSupabaseConfigured && isDatabaseId(id)) {
    const { data, error } = await supabase.from('libros').delete().eq('id', id).select('id');
    // Si hubo error de red/SQL, lo enriquecemos y lo lanzamos.
    if (error) throw await explainPermissionError(error);
    // Si RLS impidió borrar (0 filas borradas), lanzamos error de permisos explicado.
    if (!Array.isArray(data) || data.length === 0) throw await explainPermissionError(permissionError());
    // Refrescamos el inventario para que desaparezca en todos los paneles y en la sala VR.
    await getInventoryBooks();
    return true;
  }

  // Caso 2: Supabase activo, la tabla aún está vacía y el admin elimina un libro del catálogo base.
  if (isSupabaseConfigured && !databaseHasBooks) {
    // Quitar un libro del catálogo base: se suben los demás para que el museo deje de mostrar ese
    await ensureBaseCatalogInDatabase(id);
    await getInventoryBooks();
    return true;
  }

  // Caso 3: Modo local -> filtramos fuera el libro con ese `id` y guardamos la lista restante.
  saveLocalBooks(loadLocalBooks().filter((b) => b.id !== id));
  return true;
}

// ============================================================================
// SECCIÓN 9: ATAJOS RÁPIDOS DE ADMINISTRACIÓN (Stock y Recomendación)
// ============================================================================

/**
 * Ajusta rápidamente el stock (ejemplares en inventario) sumando o restando unidades
 */
// Por ejemplo: `adjustStock(id, +1)` al recibir un ejemplar o `adjustStock(id, -1)` al prestarlo.
export async function adjustStock(id, delta) {
  const current = loadLocalBooks();
  const book = current.find((b) => b.id === id);
  if (!book) return null;

  // Sumamos `delta` al stock actual y con `Math.max(0, ...)` impedimos existencias negativas.
  const newStock = Math.max(0, (book.stock || 0) + delta);
  // Delegamos el guardado a `updateBookInInventory`, actualizando también `disponible` automáticamente.
  return updateBookInInventory(id, {
    stock: newStock,
    disponible: newStock > 0
  });
}

/**
 * Conmuta el estado de recomendación en la sala VR
 */
// Cambia `recomendado` de `true` a `false` (o viceversa) con un solo clic en el botón del panel.
export async function toggleRecommendation(id) {
  const current = loadLocalBooks();
  const book = current.find((b) => b.id === id);
  if (!book) return null;

  // `!book.recomendado` invierte el booleano actual y reutiliza `updateBookInInventory` para persistirlo.
  return updateBookInInventory(id, {
    recomendado: !book.recomendado
  });
}

// ============================================================================
// SECCIÓN 10: SUSCRIPCIÓN REACTIVA PARA COMPONENTES REACT
// ============================================================================

/**
 * Suscripción reactiva para componentes que listen cambios en el inventario
 */
// Cómo se usa en un componente React (dentro de `useEffect`):
//   useEffect(() => {
//     const unsubscribe = subscribeInventory((books) => setBooks(books));
//     return unsubscribe; // React limpia la suscripción al desmontar el componente
//   }, []);
export function subscribeInventory(listener) {
  // Registramos la función callback dentro del `Set` de oyentes.
  listeners.add(listener);
  // Devolvemos una función de limpieza ("unsubscribe") para evitar fugas de memoria.
  return () => {
    listeners.delete(listener);
  };
}
