/**
 * ============================================================================
 * EPISODIO TUTORIAL: Servicio de Culturas Vivas de Nayarit (CRUD + Offline-First)
 * Archivo: src/services/culturalService.js
 * ============================================================================
 *
 * ¡Hola! En este archivo vas a aprender cómo BiblioVR (Museo Virtual Wixárika)
 * administra el catálogo de las Culturas Vivas de Nayarit que enriquecen tanto
 * el acervo de la biblioteca como la experiencia del Museo VR.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * El Museo Virtual no solo habla de una cultura aislada: forma parte del acervo
 * de los pueblos originarios de Nayarit (Wixárika, Náayeri, O'dam y Meshikan).
 * Este servicio ofrece las 4 operaciones clásicas de un **CRUD**
 * (Crear, Leer, Actualizar y Eliminar):
 *   - `getCultures()`    -> Consulta el catálogo completo de culturas.
 *   - `addCulture()`     -> Agrega una nueva cultura viva.
 *   - `updateCulture()`  -> Edita la información de una cultura existente.
 *   - `deleteCulture()`  -> Quita una cultura del catálogo.
 *   - `subscribeCultures()` -> Permite que las vistas de React reaccionen en vivo.
 *
 * Además, está diseñado con una estrategia **híbrida / Offline-First**:
 * si el proyecto tiene configurado Supabase (base de datos PostgreSQL en la nube),
 * intenta sincronizar allá; y si no hay conexión o credenciales, sigue funcionando
 * sin interrupciones usando `localStorage` y un catálogo semilla (`DEFAULT_CULTURAS`).
 *
 * ¿QUÉ CONCEPTOS CLAVE DE JAVASCRIPT Y SUPABASE APRENDERÁS AQUÍ?
 *   - `async / await`: cómo escribir llamadas asíncronas a una base de datos de
 *     forma limpia y fácil de leer, esperando la respuesta sin congelar la pantalla.
 *   - Cliente de Supabase (`.from('culturas').select/insert/update/delete`):
 *     cómo consultar y modificar tablas en la nube con sintaxis parecida a SQL.
 *   - Persistencia local con `window.localStorage` + `JSON.stringify` / `JSON.parse`:
 *     a diferencia de `sessionStorage`, `localStorage` conserva los datos aunque
 *     cierres y vuelvas a abrir el navegador.
 *   - Mapeo de datos entre convenciones: traducir columnas de base de datos en
 *     `snake_case` (como `lengua_originaria` o `activa_vr`) a propiedades de
 *     JavaScript en `camelCase` (como `lengua` o `activaVR`).
 *   - Operadores modernos de JS: encadenamiento opcional (`?.`), coalescencia nula
 *     (`??`), operador spread (`...`) y métodos funcionales (`.map`, `.filter`, `.some`).
 *   - Patrón Observer (Publicador-Suscriptor) con `new Set()`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 *   - Importa `supabase` e `isSupabaseConfigured` desde `src/lib/supabaseClient.js`.
 *   - `src/services/inventoryService.js` importa `getCultures` y `DEFAULT_CULTURAS`
 *     para vincular el inventario de libros con las culturas de Nayarit.
 *   - `src/views/BooksManagementView.jsx` importa `getCultures` y `subscribeCultures`
 *     para mostrar y mantener sincronizadas las culturas en la vista administrativa.
 *   - `src/views/BooksManagementView.test.jsx` simula (*mockea*) este servicio en
 *     las pruebas unitarias de Vitest.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES
// ----------------------------------------------------------------------------
// Traemos el cliente oficial de Supabase (`supabase`) y una bandera booleana
// (`isSupabaseConfigured`) que nos indica si existen las variables de entorno
// necesarias para conectarnos a la nube.
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

// ----------------------------------------------------------------------------
// 2. CATÁLOGO SEMILLA (DATOS BASE DE LAS CULTURAS VIVAS DE NAYARIT)
// ----------------------------------------------------------------------------
// `export const DEFAULT_CULTURAS` es un arreglo de objetos que garantiza que la
// aplicación SIEMPRE tenga contenido cultural verídico de los 4 pueblos originarios
// principales de Nayarit, incluso sin internet o con una base de datos recién creada.
//
// Estructura de cada objeto de cultura:
//   - `id`: identificador único usado como clave en listas de React y en base de datos.
//   - `nombre`: autodenominación del pueblo originario.
//   - `variante`: nombre común o exónimo con el que también se le conoce.
//   - `region`: zona geográfica principal en Nayarit y regiones vecinas.
//   - `lengua`: lengua originaria y su familia lingüística.
//   - `descripcion`: resumen cultural que se muestra en fichas y paneles.
//   - `tradiciones`: festividades, símbolos y expresiones culturales representativas.
//   - `activaVR`: booleano que indica si está habilitada/destacada en el Museo VR.
//   - `color`: color hexadecimal de acento para etiquetas e interfaz visual.
export const DEFAULT_CULTURAS = [
  // Cultura 1: Pueblo Wixárika (eje central de la galería principal del Museo VR).
  {
    id: 'cultura-wixarika',
    nombre: 'Wixárika',
    variante: 'Huichol',
    region: 'Sierra Madre Occidental (El Nayar, La Yesca, Mezquitic)',
    lengua: 'Wixárika (Familia Yuto-nahua)',
    descripcion: 'Pueblo originario con una profunda cosmovisión sagrada centrada en el equilibrio cósmico, la ruta sagrada hacia Wirikuta y la comunicación con los ancestros a través de las deidades sagradas (Tatewari, Tayau, Kauyumari).',
    tradiciones: 'Tatewari (Abuelo Fuego), Hikuri (Peyote Sagrado), Tatei Neixa (Fiesta del Elote), Fiesta del Tambor (Tepu), Arte con Chaquira y Tsikuri',
    activaVR: true,
    color: '#E5A00D'
  },
  // Cultura 2: Pueblo Náayeri (Cora), vecino serrano en la Sierra del Nayar.
  {
    id: 'cultura-cora',
    nombre: 'Náayeri',
    variante: 'Cora',
    region: 'Sierra del Nayar (Mesa del Nayar, Jesús María, Santa Teresa)',
    lengua: 'Náayeri (Familia Yuto-nahua)',
    descripcion: 'Comunidad originaria con una fuerte organización comunitaria y ceremonial. Guardianes ancestrales de la sierra, con una cosmovisión ligada a los ciclos agrícolas del maíz, las estrellas y los cerros sagrados.',
    tradiciones: 'La Judea de Semana Santa Cora (Pintados y Borrados), Danza del Mitote, Ceremonia del Maíz Tostado, Santos Guerreros',
    activaVR: true,
    color: '#4A0E0E'
  },
  // Cultura 3: Pueblo O'dam (Tepehuano del Sur), presente en el norte de Nayarit y Durango.
  {
    id: 'cultura-tepehuano',
    nombre: "O'dam",
    variante: 'Tepehuano del Sur',
    region: 'Huajicori y límites montañosos de Nayarit con Durango',
    lengua: "O'dam / Tepehuano del Sur (Familia Yuto-nahua)",
    descripcion: 'Pueblo serrano portador del ciclo ceremonial del Xuravet (el lucero del alba) y los mitotes agrarios dedicados a la lluvia, la siembra y la salud comunitaria.',
    tradiciones: 'El Mitote Sagrado (Xígam), El Lucero del Alba (Xuravet), Arcos florales de pino, Canto del Chanteador',
    activaVR: true,
    color: '#0B1A30'
  },
  // Cultura 4: Pueblo Meshikan / Mexicanero, hablantes de náhuatl en la sierra de Nayarit.
  {
    id: 'cultura-mexicanero',
    nombre: 'Meshikan / Mexicanero',
    variante: 'Náhuatl de la Sierra',
    region: 'Cuenca del Río San Pedro y estribaciones serranas del norte de Nayarit',
    lengua: 'Náhuatl Mexicanero (Familia Yuto-nahua)',
    descripcion: 'Hablantes de la variante occidental del náhuatl en Nayarit. Conservan ricos relatos sobre el origen del sol, las campanas sagradas de la sierra y la danza tradicional del xuravet.',
    tradiciones: 'Danza del Mitote Nahua, Peregrinaciones a ojos de agua sagrados, Narrativa oral del Sol y la Luna, Tejido tradicional de fajas',
    activaVR: true,
    color: '#059669'
  }
];

// ----------------------------------------------------------------------------
// 3. CONSTANTES LOCALES Y PATRÓN OBSERVER (NOTIFICACIÓN A VISTAS REACT)
// ----------------------------------------------------------------------------
// Clave única bajo la cual guardaremos el catálogo de culturas en `window.localStorage`.
const STORAGE_KEY = 'bibliovr_culturas_vivas';

// Conjunto (`Set`) de funciones callback suscritas a cambios en el catálogo.
// Usar `Set` evita registrar dos veces la misma función por accidente y hace muy rápida la eliminación.
const listeners = new Set();

// Función privada que recorre todos los suscriptores y les entrega la lista actualizada.
function notifyListeners(culturas) {
  listeners.forEach((listener) => {
    // Aislamos cada callback en `try / catch` para que un error en una vista
    // no impida que el resto de los componentes reciban la actualización.
    try {
      listener(culturas);
    } catch (err) {
      console.warn('[culturalService] Error en listener:', err);
    }
  });
}

// ----------------------------------------------------------------------------
// 4. FUNCIONES AUXILIARES DE ALMACENAMIENTO LOCAL (LOCALSTORAGE)
// ----------------------------------------------------------------------------
/**
 * Carga las culturas desde localStorage con fallback a DEFAULT_CULTURAS
 */
// Esta función interna lee la copia local del navegador. Si no existe o falla,
// siempre devuelve una copia fresca de `DEFAULT_CULTURAS`.
function loadLocalCultures() {
  try {
    // Verificamos que exista `window` (navegador) y soporte para `localStorage`.
    if (typeof window !== 'undefined' && window.localStorage) {
      // Leemos el string JSON guardado previamente.
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        // Convertimos el texto JSON en un arreglo de objetos JavaScript.
        const parsed = JSON.parse(raw);
        // Validamos que realmente sea un arreglo y que no esté vacío antes de devolverlo.
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    }
  } catch (err) {
    // Si `localStorage` está bloqueado o el JSON está corrupto, avisamos y seguimos con el plan B.
    console.warn('[culturalService] Error leyendo localStorage:', err);
  }
  // Plan B: devolvemos una copia superficial (`[...DEFAULT_CULTURAS]`) para que nadie
  // modifique por accidente el arreglo constante original `DEFAULT_CULTURAS`.
  return [...DEFAULT_CULTURAS];
}

/**
 * Guarda las culturas en localStorage y notifica a los suscriptores
 */
// Centraliza el guardado local y la notificación reactiva en una sola operación.
function saveLocalCultures(culturas) {
  try {
    // Si estamos en navegador con `localStorage`, serializamos el arreglo a JSON y lo guardamos.
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(culturas));
    }
  } catch (err) {
    // Captura posibles errores de cuota llena o modo privado restrictivo.
    console.warn('[culturalService] Error guardando localStorage:', err);
  }
  // Independientemente de si `localStorage` pudo escribir, notificamos a las vistas suscritas.
  notifyListeners(culturas);
}

// ----------------------------------------------------------------------------
// 5. OPERACIÓN READ (LEER): OBTENER TODAS LAS CULTURAS VIVAS
// ----------------------------------------------------------------------------
/**
 * Obtiene el listado completo de culturas vivas
 * Intenta sincronizar con Supabase si está disponible; de lo contrario usa almacenamiento local.
 */
// `async function` indica que esta función siempre devuelve una Promesa (`Promise`),
// lo que nos permite usar `await` dentro de ella para esperar respuestas de red.
export async function getCultures() {
  // Primero comprobamos si Supabase está configurado en este entorno.
  if (isSupabaseConfigured) {
    try {
      // Consultamos la tabla `culturas` en Supabase:
      //   - `.from('culturas')` selecciona la tabla.
      //   - `.select('*')` pide todas las columnas.
      //   - `.order('nombre', { ascending: true })` ordena alfabéticamente de A a Z.
      // Desestructuramos `{ data, error }` que es el formato estándar de respuesta de Supabase.
      const { data, error } = await supabase
        .from('culturas')
        .select('*')
        .order('nombre', { ascending: true });

      // Solo procesamos los datos remotos si no hubo error y recibimos un arreglo con al menos 1 fila.
      if (!error && Array.isArray(data) && data.length > 0) {
        // `.map(...)` transforma cada fila (`row`) de la base de datos al formato uniforme
        // que esperan los componentes de React en el frontend.
        const mapped = data.map((row) => ({
          id: row.id,
          nombre: row.nombre,
          // Para `variante` intentamos varias columnas posibles (`variante`, `nombre_comun`),
          // y si el nombre viene como "Wixárika (Huichol)", extraemos el texto dentro del paréntesis.
          variante: row.variante || row.nombre_comun || (row.nombre.includes('(') ? row.nombre.split('(')[1].replace(')', '').trim() : ''),
          region: row.region || 'Sierra de Nayarit',
          // Acepta tanto `lengua` como el nombre de columna SQL `lengua_originaria`.
          lengua: row.lengua || row.lengua_originaria || '',
          descripcion: row.descripcion || '',
          // Acepta tanto `tradiciones` como `elementos_sagrados`.
          tradiciones: row.tradiciones || row.elementos_sagrados || '',
          // Operador `??` (nullish coalescing): a diferencia de `||`, solo salta al siguiente
          // valor cuando el anterior es `null` o `undefined` (así respetamos `false` si una cultura
          // está desactivada en VR).
          activaVR: row.activa_vr ?? row.recomendada_vr ?? true,
          color: row.color || '#E5A00D'
        }));

        // Combinar con las culturas base de Nayarit para asegurar presencia de Wixárika, Náayeri, O'dam y Meshikan
        // Copiamos las culturas traídas de Supabase a un nuevo arreglo `combined`.
        const combined = [...mapped];
        // Recorremos cada cultura semilla (`def`) de `DEFAULT_CULTURAS` con un bucle `for...of`.
        for (const def of DEFAULT_CULTURAS) {
          // Verificamos si esa cultura ya vino desde Supabase comparando por `id` o por coincidencia
          // parcial de nombre sin distinguir mayúsculas/minúsculas (`.toLowerCase().includes(...)`).
          const exists = combined.some(
            (c) => c.id === def.id ||
                   c.nombre.toLowerCase().includes(def.nombre.toLowerCase()) ||
                   def.nombre.toLowerCase().includes(c.nombre.toLowerCase())
          );
          // Si faltaba en la base remota, la añadimos al resultado combinado.
          if (!exists) {
            combined.push(def);
          }
        }

        // Guardamos esta copia fresca en `localStorage` (actúa como caché local) y notificamos.
        saveLocalCultures(combined);
        // Devolvemos la lista combinada lista para pintarse en pantalla.
        return combined;
      }
    } catch (err) {
      // Si falla la red o Supabase lanza excepción, registramos un mensaje informativo
      // (usando `err?.message` para evitar error si `err` fuera nulo) y caemos suavemente al modo local.
      console.info('[culturalService] Usando almacenamiento local/semilla para culturas:', err?.message);
    }
  }

  // Fallback offline: cargamos y devolvemos las culturas guardadas localmente (o `DEFAULT_CULTURAS`).
  const local = loadLocalCultures();
  return local;
}

// ----------------------------------------------------------------------------
// 6. OPERACIÓN CREATE (CREAR): AGREGAR UNA NUEVA CULTURA
// ----------------------------------------------------------------------------
/**
 * Agrega una nueva cultura viva al catálogo
 */
export async function addCulture(cultureData) {
  // Construimos el objeto normalizado de la nueva cultura limpiando espacios sobrantes
  // con `.trim()` y usando `?.` (encadenamiento opcional) por si algún campo no fue enviado.
  const newCulture = {
    // Si no viene un `id`, fabricamos uno único usando la marca de tiempo actual (`Date.now()`).
    id: cultureData.id || `cultura-${Date.now()}`,
    nombre: cultureData.nombre?.trim() || 'Nueva Cultura',
    variante: cultureData.variante?.trim() || '',
    region: cultureData.region?.trim() || 'Nayarit',
    lengua: cultureData.lengua?.trim() || '',
    descripcion: cultureData.descripcion?.trim() || '',
    tradiciones: cultureData.tradiciones?.trim() || '',
    // `Boolean(...)` fuerza el valor a ser estrictamente `true` o `false`.
    activaVR: Boolean(cultureData.activaVR),
    color: cultureData.color || '#E5A00D'
  };

  // Si Supabase está configurado, intentamos insertar el nuevo registro en la tabla remota `culturas`.
  if (isSupabaseConfigured) {
    try {
      // Enviamos solo las columnas que existen en el esquema de la tabla en Supabase
      // (nota cómo `lengua` se mapea a `lengua_originaria`).
      await supabase.from('culturas').insert({
        id: newCulture.id,
        nombre: newCulture.nombre,
        region: newCulture.region,
        lengua_originaria: newCulture.lengua,
        descripcion: newCulture.descripcion
      });
    } catch (err) {
      // Si falla la inserción remota (por ejemplo sin internet), no bloqueamos al administrador:
      // continuamos guardando localmente.
      console.info('[culturalService] Registro en Supabase diferido a local:', err?.message);
    }
  }

  // Leemos el catálogo local actual e insertamos la nueva cultura al PRINCIPIO de la lista
  // (`[newCulture, ...current]`) para que aparezca de inmediato arriba en el panel.
  const current = loadLocalCultures();
  const updated = [newCulture, ...current];
  // Guardamos en `localStorage` y notificamos a todos los componentes suscritos.
  saveLocalCultures(updated);
  // Retornamos el objeto recién creado.
  return newCulture;
}

// ----------------------------------------------------------------------------
// 7. OPERACIÓN UPDATE (ACTUALIZAR): EDITAR UNA CULTURA EXISTENTE
// ----------------------------------------------------------------------------
/**
 * Actualiza la información de una cultura existente
 */
export async function updateCulture(id, updatedFields) {
  // Si Supabase está disponible, armamos una carga útil (`payload`) únicamente con los
  // campos que realmente se enviaron para actualizar (actualización parcial / PATCH).
  if (isSupabaseConfigured) {
    try {
      const payload = {};
      // Comprobamos `!== undefined` (en lugar de `if (updatedFields.nombre)`) para permitir
      // guardar incluso una cadena vacía `""` si el usuario borró deliberadamente un texto.
      if (updatedFields.nombre !== undefined) payload.nombre = updatedFields.nombre;
      if (updatedFields.region !== undefined) payload.region = updatedFields.region;
      // Traducimos el campo `lengua` del frontend a la columna `lengua_originaria` de Supabase.
      if (updatedFields.lengua !== undefined) payload.lengua_originaria = updatedFields.lengua;
      if (updatedFields.descripcion !== undefined) payload.descripcion = updatedFields.descripcion;

      // Solo hacemos la petición de red si hay al menos una columna por actualizar.
      if (Object.keys(payload).length > 0) {
        // `.eq('id', id)` equivale a un `WHERE id = ...` en SQL: actualiza solo esa fila.
        await supabase.from('culturas').update(payload).eq('id', id);
      }
    } catch (err) {
      // Si la nube falla, diferimos el cambio al almacenamiento local sin interrumpir el flujo.
      console.info('[culturalService] Actualización en Supabase diferida a local:', err?.message);
    }
  }

  // Actualización inmutable en el catálogo local:
  // recorremos todos los elementos con `.map(...)`; si coincide el `id`, mezclamos los
  // campos previos con los nuevos (`{ ...item, ...updatedFields }`); si no, lo dejamos intacto.
  const current = loadLocalCultures();
  const updated = current.map((item) =>
    item.id === id ? { ...item, ...updatedFields } : item
  );
  // Guardamos la lista actualizada y disparamos la notificación reactiva.
  saveLocalCultures(updated);
  // Buscamos y retornamos el elemento ya actualizado (o `undefined` si ese `id` no existía).
  return updated.find((c) => c.id === id);
}

// ----------------------------------------------------------------------------
// 8. OPERACIÓN DELETE (ELIMINAR): QUITAR UNA CULTURA DEL CATÁLOGO
// ----------------------------------------------------------------------------
/**
 * Quita / Elimina una cultura del catálogo
 */
export async function deleteCulture(id) {
  // Primero intentamos eliminar el registro en Supabase filtrando por su `id`.
  if (isSupabaseConfigured) {
    try {
      await supabase.from('culturas').delete().eq('id', id);
    } catch (err) {
      // Si falla la nube, continuamos con la eliminación local.
      console.info('[culturalService] Eliminación en Supabase diferida a local:', err?.message);
    }
  }

  // Filtramos el arreglo local para conservar solo las culturas cuyo `id` sea distinto al eliminado.
  const current = loadLocalCultures();
  const updated = current.filter((item) => item.id !== id);
  // Persistimos la nueva lista y notificamos a todas las vistas suscritas.
  saveLocalCultures(updated);
  // Devolvemos `true` indicando que la operación de borrado terminó con éxito.
  return true;
}

// ----------------------------------------------------------------------------
// 9. SUSCRIPCIÓN REACTIVA PARA COMPONENTES DE REACT
// ----------------------------------------------------------------------------
/**
 * Suscripción reactiva a cambios en las culturas vivas
 */
// Permite que una vista (como `BooksManagementView.jsx`) escuche cambios en tiempo real:
//   useEffect(() => subscribeCultures(setCultures), []);
// Al retornar la función de limpieza, React se desuscribe automáticamente al desmontar la vista.
export function subscribeCultures(listener) {
  // Añadimos el callback al conjunto de oyentes activos.
  listeners.add(listener);
  // Devolvemos la función que lo elimina cuando el componente ya no lo necesita.
  return () => {
    listeners.delete(listener);
  };
}
