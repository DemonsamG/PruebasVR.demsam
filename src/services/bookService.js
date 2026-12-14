/*
 * ============================================================================
 * 🎬 EPISODIO: Catálogo de libros desde Supabase + modo offline — src/services/bookService.js
 * ============================================================================
 *
 * ¡Hola! En este episodio vamos a construir el puente que conecta la base de datos
 * real de la biblioteca (Supabase) con los paneles de libros flotantes que el
 * visitante ve dentro del Museo Virtual Wixárika (BiblioVR) en 3D y Realidad Virtual.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * El catálogo de libros del museo vive en la tabla `public.libros` de Supabase,
 * relacionada con `culturas` y `secciones`. Sin embargo:
 *   1. El formato de columnas de SQL (`titulo`, `autor`, `anio_publicacion`, `stock`)
 *      es distinto al formato visual que espera el componente 3D `WixarikaVRBookPanel`
 *      (`title`, `author`, `badge`, `variant`, `synopsis`, etc.).
 *   2. Si en la biblioteca falla el internet o el servidor no responde, el museo 3D
 *      NO puede quedarse vacío ni mostrar pantallas rotas: debe caer de manera
 *      transparente al catálogo local (fallback offline).
 *   3. Además, este archivo re-exporta las operaciones CRUD del inventario
 *      (`inventoryService.js`) para ofrecer un punto de entrada unificado para libros.
 *
 * 🧠 CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * - Variables de entorno en Vite (`import.meta.env.VITE_...`) con valores de respaldo.
 * - Patrón "Mapper / Adapter" (`mapSupabaseBookToVR`): traducir datos crudos de
 *   base de datos al modelo exacto que necesita la interfaz 3D.
 * - Operador módulo (`index % variants.length`): truco clásico para asignar estilos
 *   o colores cíclicamente sin importar cuántos libros haya.
 * - API REST de Supabase (PostgREST): hacer joins SQL directamente en la URL
 *   (`select=*,culturas(nombre),secciones(nombre,codigo)`) usando `fetch` nativo sin
 *   dependencias pesadas.
 * - `AbortSignal` (`signal`) y manejo de `AbortError`: cancelar peticiones de red
 *   cuando un componente React se desmonta para evitar fugas de memoria o avisos.
 * - Guardia de entorno de pruebas (Vitest / `NODE_ENV === 'test'`): impedir que los
 *   tests unitarios dependan de internet real.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DE BIBLIOVR?
 * - Importa `isLegacySeed` y re-exporta el CRUD de inventario desde `./inventoryService.js`.
 * - Se re-exporta parcialmente desde `src/services/index.js`.
 * - `WixarikaVRBookPanel` y la escena 3D llaman a `fetchRecommendedBooks(signal)` al
 *   montarse; si devuelve `null`, usan el catálogo local integrado.
 * ============================================================================
 */

/**
 * Servicio para consultar el catálogo de libros desde Supabase
 * con fallback offline transparente al catálogo local.
 */

// Importamos `isLegacySeed` desde `./inventoryService.js`.
// Esta función detecta registros "semilla" antiguos de prueba que ya no queremos
// mostrar mezclados con el inventario real cargado por los bibliotecarios.
import { isLegacySeed } from './inventoryService.js';

// ----------------------------------------------------------------------------
// 1. CONFIGURACIÓN DE CONEXIÓN A SUPABASE (API REST)
// ----------------------------------------------------------------------------

// Clave pública anónima (`anon key`) de Supabase por defecto.
// Nota didáctica: en Supabase la clave `anon` está diseñada para ir en el frontend;
// la seguridad real la protegen las políticas RLS (Row-Level Security) en PostgreSQL.
const DEFAULT_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0bXZ6a2xuZ2hmaWJ5dWlnaW5xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI0NTc5OTEsImV4cCI6MjEwODAzMzk5MX0.sOJuMTyTnl-K94yHqTkYhyYV1cui6NyP5B7GsOMcSE0';

// URL del proyecto Supabase: primero intenta leer la variable de entorno de Vite
// (`VITE_SUPABASE_URL` en `.env`) y, si no existe, usa la URL de producción por defecto.
const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://gtmvzklnghfibyuiginq.supabase.co';

// Clave pública de Supabase: lee `VITE_SUPABASE_ANON_KEY` o cae a `DEFAULT_ANON_KEY`.
const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || DEFAULT_ANON_KEY;

// ----------------------------------------------------------------------------
// 2. ADAPTADOR DE DATOS: FILA DE SUPABASE -> TARJETA 3D EN VR
// ----------------------------------------------------------------------------

/**
 * Transforma un registro de Supabase (public.libros + joins opcionales)
 * al modelo de datos que renderiza WixarikaVRBookPanel.
 *
 * @param {Object} row - Fila cruda devuelta por Supabase (con objetos anidados `secciones` y `culturas`).
 * @param {number} [index=0] - Posición del libro en la lista (sirve para ID de respaldo y tema visual).
 */
export function mapSupabaseBookToVR(row, index = 0) {
  // Paletas visuales inspiradas en elementos simbólicos de la cultura wixárika:
  // sol (`solar`), hikuri (`hikuri`), agua (`water`), venado azul (`kauyumari`) y obsidiana (`obsidian`).
  const variants = ['solar', 'hikuri', 'water', 'kauyumari', 'obsidian'];
  // Operador módulo (`%`): recorre las 5 variantes en ciclo (0, 1, 2, 3, 4, 0, 1, ...)
  // para que cada tarjeta en el estante 3D tenga variedad visual automática.
  const variant = variants[index % variants.length];

  // Devolvemos el objeto normalizado que espera el panel 3D del museo:
  return {
    // ID único de base de datos, o uno generado por posición (`book-1`, `book-2`...) si faltara.
    id: row.id || `book-${index + 1}`,
    // Título del libro con texto de respaldo claro en español.
    title: row.titulo || 'Sin título',
    // Nombre del autor o autora.
    author: row.autor || 'Autor desconocido',
    // Categoría cultural con 3 niveles de prioridad:
    // 1) Nombre de la sección relacionada (`row.secciones?.nombre`),
    // 2) Nombre de la cultura precedido por "Cultura ..." (`row.culturas?.nombre`),
    // 3) Etiqueta genérica `'Cosmovisión y Sabiduría'`.
    category: row.secciones?.nombre || (row.culturas?.nombre ? `Cultura ${row.culturas.nombre}` : 'Cosmovisión y Sabiduría'),
    // Insignia corta en la esquina de la ficha: usa el código de sección si existe;
    // si no, muestra el estado de préstamo según el booleano `row.disponible`.
    badge: row.secciones?.codigo || (row.disponible ? 'DISPONIBLE EN SALA' : 'EN PRÉSTAMO'),
    // Signatura topográfica o ISBN para localizar el libro físicamente; si no hay ISBN,
    // arma un código con prefijo `'CUA-'` y el año de publicación.
    callNumber: row.isbn || `CUA-${row.anio_publicacion || '2024'}`,
    // Disponibilidad real combinando dos reglas:
    // - Que `disponible` no sea explícitamente `false`, Y
    // - Que `stock` sea `null` (sin control de existencias) o mayor a 0.
    available: row.disponible !== false && (row.stock === null || row.stock > 0),
    // Convertimos el año a cadena de texto (`String(...)`) para mostrarlo uniforme en la UI 3D.
    year: row.anio_publicacion ? String(row.anio_publicacion) : '2024',
    // Variante cromática calculada arriba con el operador módulo.
    variant: variant,
    // URL de la imagen de portada (subida con `coverService.js`) o `null` si no tiene.
    portadaUrl: row.portada_url || null,
    // URL opcional de versión digital (ej. PDF de consulta) o `null` si solo existe físico.
    archivoDigitalUrl: row.archivo_digital_url || null,
    // Sinopsis legible para el visitante usando operadores ternarios anidados:
    // 1) Si el libro ya tiene `sinopsis` redactada, la usamos directamente.
    // 2) Si no tiene sinopsis pero sí `editorial`, construimos una reseña automática con editorial y año.
    // 3) Como último recurso, mostramos una descripción institucional sobria y útil.
    synopsis: row.sinopsis
      ? row.sinopsis
      : row.editorial
      ? `${row.titulo}. Publicado por ${row.editorial}${row.anio_publicacion ? ` (${row.anio_publicacion})` : ''}. Acervo cultural en resguardo.`
      : `${row.titulo}. Ejemplar catalogado en el fondo patrimonial de la biblioteca.`
  };
}

// ----------------------------------------------------------------------------
// 3. CONSULTA DE LIBROS RECOMENDADOS VÍA REST API (CON FALLBACK OFFLINE)
// ----------------------------------------------------------------------------

/**
 * Consulta la lista de libros desde Supabase mediante REST API (compatible sin librerías pesadas).
 * Si la red o la BD falla, retorna null para que el panel use el catálogo local por defecto.
 *
 * @param {AbortSignal} [signal] - Señal opcional de un `AbortController` para cancelar la petición
 *                                 si el visitante cierra el panel o cambia de escena antes de que responda.
 */
export async function fetchRecommendedBooks(signal) {
  // Guardia para entorno de pruebas automatizadas (Vitest / Jest):
  // En tests unitarios devolvemos `null` inmediatamente para no hacer peticiones reales a internet,
  // manteniendo las pruebas rápidas, deterministas y funcionando sin conexión.
  if (
    (typeof process !== 'undefined' && (process.env?.NODE_ENV === 'test' || process.env?.VITEST)) ||
    import.meta.env?.MODE === 'test' ||
    import.meta.env?.TEST
  ) {
    return null;
  }
  try {
    // Construimos la URL de PostgREST (el motor REST automático de Supabase):
    // - `/rest/v1/libros`: tabla principal `public.libros`.
    // - `select=*,culturas(nombre),secciones(nombre,codigo)`: trae todas las columnas del libro
    //   MÁS un JOIN embebido para traer el nombre de su cultura y el nombre/código de su sección.
    // - `order=created_at.asc`: ordena del más antiguo al más reciente para mantener un orden estable.
    const endpoint = `${SUPABASE_URL}/rest/v1/libros?select=*,culturas(nombre),secciones(nombre,codigo)&order=created_at.asc`;
    
    // Lanzamos la petición HTTP GET con `fetch` nativo del navegador.
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        // Supabase requiere la clave pública tanto en `apikey` como en `Authorization: Bearer ...`.
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      // Pasamos `signal` para que React pueda abortar la petición si el componente se desmonta.
      signal
    });

    // Si el servidor respondió con un error HTTP (ej. 401, 404, 500), registramos aviso
    // y devolvemos `null` para activar el catálogo local sin romper el recorrido VR.
    if (!response.ok) {
      console.warn(`[Supabase Books] Status HTTP ${response.status}`);
      return null;
    }

    // Parseamos el cuerpo JSON de la respuesta a un arreglo de objetos JavaScript.
    const data = await response.json();
    // Si la respuesta no es un arreglo o la tabla viene vacía, devolvemos `null` (usa catálogo local).
    if (!Array.isArray(data) || data.length === 0) {
      return null;
    }

    // Libros del inventario del panel (sin las semillas antiguas) marcados como recomendados.
    // Si la columna `recomendado` aún no existe, se muestran todos.
    // Fíjate en `row.recomendado !== false`: si `recomendado` es `true` o `undefined`/`null`, pasa;
    // solo se ocultan los que explícitamente fueron marcados como `false`.
    const nonLegacyData = data.filter((row) => !isLegacySeed(row) && row.recomendado !== false);
    // Si después de filtrar no quedó ningún libro válido, volvemos a activar el respaldo local.
    if (nonLegacyData.length === 0) {
      return null;
    }

    // Transformamos cada fila filtrada al formato del panel 3D usando nuestro mapper.
    return nonLegacyData.map((row, idx) => mapSupabaseBookToVR(row, idx));
  } catch (error) {
    // Si el error fue `AbortError`, fue una cancelación normal (por ejemplo al desmontar React),
    // así que NO ensuciamos la consola con falsas alarmas; cualquier otro fallo sí se advierte.
    if (error.name !== 'AbortError') {
      console.warn('[Supabase Books] Error consultando libros:', error.message);
    }
    // Pase lo que pase en la red, siempre regresamos `null` para que el museo siga funcionando offline.
    return null;
  }
}

// ----------------------------------------------------------------------------
// 4. RE-EXPORTACIÓN DEL INVENTARIO CRUD (FACHADA UNIFICADA DE LIBROS)
// ----------------------------------------------------------------------------

// Re-exportamos las utilidades de gestión de inventario desde `./inventoryService.js`
// para que el panel administrativo pueda importar todo lo relacionado con libros desde aquí:
export {
  // Obtiene la lista completa de libros del inventario.
  getInventoryBooks,
  // Agrega un libro nuevo al inventario.
  addBookToInventory,
  // Edita los datos de un libro existente.
  updateBookInInventory,
  // Elimina un libro del inventario.
  removeBookFromInventory,
  // Incrementa o reduce el número de ejemplares disponibles (`stock`).
  adjustStock,
  // Activa o desactiva si un libro aparece como recomendado en la escena VR.
  toggleRecommendation,
  // Permite suscribirse a cambios del inventario en tiempo real.
  subscribeInventory,
  // Catálogo local predeterminado usado como respaldo cuando no hay conexión.
  DEFAULT_INVENTORY_BOOKS
} from './inventoryService.js';
