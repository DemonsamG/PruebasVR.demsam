/*
 * ============================================================================
 * EPISODIO: CONEXIÓN A LA NUBE CON SUPABASE (src/lib/supabaseClient.js)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos! En este episodio vamos a configurar el cliente único
 * (patrón Singleton) que conecta nuestra aplicación web en React con Supabase,
 * nuestro backend en la nube.
 *
 * ¿POR QUÉ EXISTE ESTE ARCHIVO?
 * BiblioVR necesita guardar y leer información real en la nube: cuentas de
 * bibliotecarios/administradores, perfiles de usuario, catálogo de libros
 * recomendados, préstamos y métricas del museo. En lugar de crear una conexión
 * nueva en cada componente, la creamos UNA sola vez aquí y la exportamos para
 * que todo el proyecto la comparta.
 *
 * CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * 1. `@supabase/supabase-js` y `createClient`: cómo instanciar el SDK oficial
 *    de Supabase en el navegador.
 * 2. Variables de entorno en Vite (`import.meta.env.VITE_*`): cómo inyectar
 *    configuración externa desde un archivo `.env` sin quemar credenciales
 *    cuando despliegas en distintos entornos.
 * 3. Clave pública `anon`: en Supabase, la `anon key` está pensada para vivir
 *    en el frontend; la seguridad real la aplican las políticas RLS (Row Level
 *    Security) en la base de datos PostgreSQL.
 * 4. Aislamiento en pruebas automatizadas (Vitest): cómo detectar si el código
 *    corre dentro de tests unitarios para usar credenciales falsas y evitar
 *    hacer peticiones reales a Internet.
 * 5. Opciones de autenticación (`persistSession`, `autoRefreshToken`,
 *    `detectSessionInUrl`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - `src/context/AuthContext.jsx` importa `supabase` para iniciar/cerrar sesión
 *   y cargar el perfil del administrador.
 * - Los servicios de datos (libros, préstamos, analíticas) importan `supabase`
 *   e `isSupabaseConfigured` para leer/escribir en la base de datos o activar
 *   un respaldo local cuando no hay conexión configurada.
 * ============================================================================
 */

// Importamos la función `createClient` del paquete oficial de Supabase.
// Esta función recibe la URL del proyecto, la clave pública y opciones, y nos
// devuelve un objeto listo para hacer consultas SQL (`supabase.from(...)`) y
// gestionar autenticación (`supabase.auth.*`).
import { createClient } from '@supabase/supabase-js';

// ----------------------------------------------------------------------------
// SECCIÓN 1: VALORES POR DEFECTO (RESPALDO) Y VARIABLES DE ENTORNO
// ----------------------------------------------------------------------------

// URL por defecto del proyecto de Supabase de BiblioVR.
// Se usa como respaldo si no existe `VITE_SUPABASE_URL` en el archivo `.env`.
const DEFAULT_SUPABASE_URL = 'https://gtmvzklnghfibyuiginq.supabase.co';

// Clave pública `anon` (anónima) en formato JWT emitida por Supabase.
// Nota didáctica: esta NO es una clave secreta de administrador (`service_role`).
// Es segura para el navegador porque solo permite lo que autoricen las reglas
// de Row Level Security (RLS) en Supabase.
const DEFAULT_SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0bXZ6a2xuZ2hmaWJ5dWlnaW5xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI0NTc5OTEsImV4cCI6MjEwODAzMzk5MX0.sOJuMTyTnl-K94yHqTkYhyYV1cui6NyP5B7GsOMcSE0';

// En Vite, cualquier variable definida en `.env` que empiece con `VITE_` queda
// disponible en `import.meta.env`. El operador `||` funciona como respaldo:
// si `VITE_SUPABASE_URL` está definida y no está vacía, usa esa; si no, usa el valor por defecto.
export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;

// Misma lógica de respaldo para la clave pública anónima (`VITE_SUPABASE_ANON_KEY`).
export const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_KEY;

// ----------------------------------------------------------------------------
// SECCIÓN 2: VERIFICACIÓN TEMPRANA DE CONFIGURACIÓN
// ----------------------------------------------------------------------------

// Si faltara la URL, faltara la clave, o alguien dejó el texto de ejemplo
// `'tu-proyecto'` sin reemplazar, mostramos un aviso en la consola del navegador
// para ayudar al desarrollador a detectarlo de inmediato.
if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('tu-proyecto')) {
  console.warn('⚠️ Supabase URL o Anon Key no configuradas en .env');
}

// ----------------------------------------------------------------------------
// SECCIÓN 3: DETECCIÓN DEL ENTORNO DE PRUEBAS (VITEST / NODE)
// ----------------------------------------------------------------------------

// `isTestEnv` será `true` cuando este archivo se esté ejecutando dentro de la
// suite de tests automatizados (`npm test` con Vitest), y `false` en el navegador real.
// Comprobamos varias banderas estándar para cubrir tanto Node.js como Vite/Vitest:
// 1) `typeof process !== 'undefined'`: evita errores en el navegador donde `process` no existe.
// 2) `process.env.VITEST` o `process.env.NODE_ENV === 'test'`: variables que inyecta Vitest/Node.
// 3) `import.meta.env?.MODE === 'test'` o `import.meta.env?.TEST`: banderas propias de Vite en modo test.
// `Boolean(...)` convierte el resultado final en un booleano estricto (`true` o `false`).
const isTestEnv = Boolean(
  (typeof process !== 'undefined' && (process.env.VITEST || process.env.NODE_ENV === 'test')) ||
  import.meta.env?.MODE === 'test' ||
  import.meta.env?.TEST
);

// Exportamos esta bandera booleana para que el resto de los servicios sepan si
// realmente deben hablar con el servidor de Supabase o no.
// Solo será `true` si NO estamos en tests, existen URL y clave, y la URL no es
// un valor de plantilla (`'tu-proyecto'` o `'placeholder'`).
export const isSupabaseConfigured = Boolean(
  !isTestEnv &&
  supabaseUrl &&
  supabaseAnonKey &&
  !supabaseUrl.includes('tu-proyecto') &&
  !supabaseUrl.includes('placeholder')
);

// ----------------------------------------------------------------------------
// SECCIÓN 4: CREACIÓN Y EXPORTACIÓN DEL CLIENTE SUPABASE
// ----------------------------------------------------------------------------

// Creamos y exportamos la instancia compartida `supabase`.
// Usamos el operador ternario (`condición ? valorSiTrue : valorSiFalse`):
// - Si estamos en tests (`isTestEnv`), pasamos una URL y clave ficticias
//   (`placeholder`) para garantizar que las pruebas unitarias jamás toquen la
//   base de datos real en producción.
// - En desarrollo normal y producción, pasamos la URL y clave reales.
export const supabase = createClient(
  isTestEnv ? 'https://placeholder.supabase.co' : supabaseUrl,
  isTestEnv ? 'placeholder-anon-key' : supabaseAnonKey,
  {
    // Bloque de configuración del módulo de autenticación (`supabase.auth`):
    auth: {
      // Guarda la sesión (tokens) en `localStorage` del navegador para que el
      // administrador no tenga que volver a iniciar sesión al recargar la página.
      persistSession: true,
      // Renueva automáticamente el token JWT antes de que caduque, evitando
      // cierres de sesión inesperados mientras el bibliotecario está trabajando.
      autoRefreshToken: true,
      // Revisa la URL del navegador al cargar (por ejemplo tras hacer clic en un
      // enlace de confirmación de correo o recuperación de contraseña) para
      // capturar el token de sesión automáticamente.
      detectSessionInUrl: true,
    },
  }
);
