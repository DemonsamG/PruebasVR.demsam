/*
 * ============================================================================
 * 🎬 EPISODIO: Gestión de cuentas y roles con Supabase — src/services/accountService.js
 * ============================================================================
 *
 * ¡Hola! En este episodio vas a ver uno de esos trucos de arquitectura reales que
 * te salvan horas de dolores de cabeza cuando trabajas con autenticación en Supabase.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En BiblioVR / Museo Virtual Wixárika NO existe un registro público libre para que
 * cualquiera se vuelva administrador de la biblioteca. Únicamente una persona que ya
 * tiene rol de `admin` puede entrar a la pestaña "Cuentas" del panel administrativo
 * y dar de alta nuevas cuentas para otros administradores o bibliotecarios.
 *
 * ⚠️ ¿Cuál es el problema sutil al usar `supabase.auth.signUp()`?
 * Por defecto, el cliente principal de Supabase guarda la sesión del último usuario
 * que se registra o inicia sesión. Si usáramos ese cliente principal para crear una
 * cuenta nueva, Supabase podría reemplazar la sesión activa del administrador por la
 * del usuario recién creado... ¡sacando al administrador de su propio panel!
 *
 * 💡 La solución elegante de este archivo:
 * Creamos un SEGUNDO cliente aislado de Supabase (`signupClient`) con `persistSession: false`
 * exclusivamente para registrar la cuenta nueva (`signUp`), mientras seguimos usando el
 * cliente principal `supabase` (con la sesión intacta del administrador) para asignarle
 * su rol real en la tabla `public.profiles`.
 *
 * 🧠 CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * - Múltiples instancias de `@supabase/supabase-js` (`createClient`) y aislamiento de sesión.
 * - Patrón "Lazy Singleton" (`getSignupClient()`): crear un recurso pesado solo la
 *   primera vez que realmente se necesita, y reutilizarlo después.
 * - Validación de formularios en capa de servicio (regex de correo, longitud de contraseña,
 *   lista blanca de roles con `.some(...)`).
 * - Peculiaridad real de Supabase Auth: cuando la confirmación por correo está activa,
 *   un correo duplicado NO siempre devuelve error, sino un usuario con `identities: []`.
 * - Encadenamiento opcional (`?.`) y cadenas de respaldo (`||`) para convivir sin romper
 *   entre columnas en inglés (`role`, `full_name`) y alias históricos en español (`rol`, `nombre_completo`).
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DE BIBLIOVR?
 * - Importa `supabase` y credenciales desde `../lib/supabaseClient`.
 * - Lo utiliza el panel administrativo (pestaña "Cuentas" y encabezados de sesión) para
 *   comprobar permisos (`canCreateAccounts`), dar de alta cuentas (`createAccount`) y
 *   mostrar el nombre y rol correctos del usuario conectado (`resolveRole`, `resolveDisplayName`).
 * ============================================================================
 */

/**
 * Creación de cuentas del panel administrativo.
 *
 * Ya no hay registro público: solo un administrador, desde la pestaña "Cuentas", crea cuentas nuevas.
 * La cuenta se crea con un cliente de Supabase aparte que no guarda sesión; si se usara el cliente
 * principal, Supabase podría cambiar la sesión al usuario recién creado y el administrador quedaría
 * desconectado.
 */

// Importamos `createClient` de la librería oficial de Supabase para instanciar nuestro
// cliente secundario aislado (sin persistencia de sesión).
import { createClient } from '@supabase/supabase-js';
// Del módulo central de Supabase importamos:
// - `supabase`: cliente principal que mantiene la sesión del administrador conectado.
// - `supabaseUrl` y `supabaseAnonKey`: dirección y clave pública del proyecto Supabase.
// - `isSupabaseConfigured`: bandera que confirma si la app tiene conexión configurada.
import { supabase, supabaseUrl, supabaseAnonKey, isSupabaseConfigured } from '../lib/supabaseClient';

// ----------------------------------------------------------------------------
// 1. ROLES PERMITIDOS Y CLIENTE AISLADO PARA REGISTRO (LAZY SINGLETON)
// ----------------------------------------------------------------------------

// Catálogo de roles que un administrador puede asignar al crear una cuenta nueva.
// Cada objeto tiene un `id` (valor guardado en la base de datos) y un `label` (texto visible en español).
export const ACCOUNT_ROLES = [
  { id: 'admin', label: 'Administrador' },
  { id: 'bibliotecario', label: 'Bibliotecario' }
];

// Variable interna donde guardaremos el cliente secundario una vez creado.
// Empieza en `null` para no instanciarlo si el usuario nunca abre la pestaña "Cuentas".
let signupClient = null;

// Función privada que implementa el patrón "Lazy Singleton" (inicialización perezosa):
// crea el cliente solo la primera vez que se llama y lo reutiliza en llamadas futuras.
function getSignupClient() {
  if (!signupClient) {
    signupClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        // No guarda la sesión en localStorage -> jamás pisa la sesión del admin actual.
        persistSession: false,
        // No intenta renovar tokens en segundo plano porque esta instancia es desechable.
        autoRefreshToken: false,
        // No inspecciona tokens de la barra de direcciones (OAuth / magic links).
        detectSessionInUrl: false,
        // Clave de almacenamiento distinta para evitar advertencias de múltiples instancias
        // compartiendo la misma clave en el navegador.
        storageKey: 'bibliovr-alta-de-cuentas'
      }
    });
  }
  return signupClient;
}

// ----------------------------------------------------------------------------
// 2. CONTROL DE PERMISOS DE INTERFAZ
// ----------------------------------------------------------------------------

/**
 * Solo el rol administrador ve y usa la creación de cuentas.
 * Función auxiliar simple y legible que evita repetir `role === 'admin'` en varios componentes.
 */
export function canCreateAccounts(role) {
  return role === 'admin';
}

// ----------------------------------------------------------------------------
// 3. ALTA DE UNA NUEVA CUENTA ADMINISTRATIVA O DE BIBLIOTECARIO
// ----------------------------------------------------------------------------

/**
 * Crea una cuenta. Devuelve { email, rol, roleSaved, needsConfirmation }.
 * - roleSaved: false si la base de datos no permitió guardar el rol (queda como "visitor", sin permisos).
 * - needsConfirmation: true si Supabase envió un correo para confirmar la cuenta.
 *
 * Nota de sintaxis: usamos desestructuración de objeto en el parámetro
 * `({ fullName, email, password, rol = 'admin' })`, donde `rol` toma `'admin'` por defecto
 * si no se envía.
 */
export async function createAccount({ fullName, email, password, rol = 'admin' }) {
  // Paso 1: si Supabase no está configurado (por ejemplo modo offline sin `.env`), abortamos con aviso claro.
  if (!isSupabaseConfigured) {
    throw new Error('El servicio de cuentas no está disponible en este momento.');
  }
  // Paso 2: saneamos los textos de entrada.
  // - El correo se convierte a texto seguro, sin espacios laterales y en minúsculas.
  const cleanEmail = String(email || '').trim().toLowerCase();
  // - El nombre completo conserva mayúsculas/minúsculas, pero quitamos espacios sobrantes.
  const cleanName = String(fullName || '').trim();

  // Paso 3: validaciones de negocio en español pensadas para ser claras para el personal.
  // Verificamos que el nombre no esté vacío.
  if (!cleanName) throw new Error('Escribe el nombre completo.');
  // Expresión regular sencilla pero efectiva: texto sin espacios + `@` + texto sin espacios + `.` + texto sin espacios.
  if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) throw new Error('Escribe un correo válido.');
  // Supabase Auth exige por defecto contraseñas de mínimo 6 caracteres; lo validamos antes de ir a la red.
  if (String(password || '').length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
  // `.some(...)` comprueba que el `rol` elegido exista realmente dentro de nuestra lista blanca `ACCOUNT_ROLES`.
  if (!ACCOUNT_ROLES.some((r) => r.id === rol)) throw new Error('Rol no válido.');

  // Paso 4: registramos la cuenta usando el cliente SECUNDARIO (`getSignupClient()`)
  // para que la sesión del administrador en el cliente principal permanezca intacta.
  const { data, error } = await getSignupClient().auth.signUp({
    email: cleanEmail,
    password,
    options: {
      // Metadatos iniciales que quedan asociados al usuario en `auth.users.raw_user_meta_data`.
      data: { full_name: cleanName, rol },
      // URL a la que volverá el nuevo usuario si hace clic en el correo de confirmación.
      // Verificamos `typeof window !== 'undefined'` para no fallar en pruebas sin navegador.
      emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/` : undefined
    }
  });
  // Paso 5: manejo de errores explícitos devueltos por Supabase Auth.
  if (error) {
    // Si el mensaje de Supabase indica que el correo ya estaba registrado, lo traducimos al español.
    if (/already registered/i.test(error.message)) throw new Error('Ese correo ya tiene una cuenta.');
    // Cualquier otro error (ej. límite de correos por hora) se propaga tal cual.
    throw error;
  }
  // Paso 6: caso especial muy conocido de Supabase Auth (protección anti-enumeración de correos):
  // Con confirmación por correo, Supabase no avisa si el correo ya existía: devuelve un usuario sin identidades
  // (un arreglo `identities` vacío `[]`). Lo detectamos aquí para avisar al administrador claramente.
  if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('Ese correo ya tiene una cuenta.');
  }

  // Paso 7: asignación del rol en la tabla `public.profiles`.
  // El disparador de la base de datos crea el perfil con el rol por defecto; con la sesión del
  // administrador se asigna el rol elegido (si las reglas de la base de datos lo permiten).
  // Columnas reales de public.profiles: id, full_name, email, role, created_at.
  let roleSaved = false;
  // Solo intentamos actualizar el perfil si Supabase nos devolvió el UUID (`id`) del usuario creado.
  if (data?.user?.id) {
    // IMPORTANTE: aquí sí usamos el cliente PRINCIPAL `supabase`, porque tiene el token JWT
    // del administrador actual, que es quien tiene permiso RLS para cambiar roles en `profiles`.
    const { data: rows, error: roleError } = await supabase
      .from('profiles')
      .update({ role: rol, full_name: cleanName })
      .eq('id', data.user.id)
      // Pedir `.select('id')` nos permite verificar cuántas filas se actualizaron realmente:
      // con RLS en Postgres, un UPDATE sin permiso no siempre lanza error, a veces solo afecta 0 filas.
      .select('id');
    // Confirmamos que no hubo error Y que al menos 1 fila fue efectivamente actualizada.
    roleSaved = !roleError && Array.isArray(rows) && rows.length > 0;
  }

  // Paso 8: devolvemos un resumen limpio para que la interfaz muestre la confirmación adecuada.
  // Si `data?.session` es nulo, significa que Supabase está esperando confirmación por correo.
  return { email: cleanEmail, rol, roleSaved, needsConfirmation: !data?.session };
}

// ----------------------------------------------------------------------------
// 4. HELPERS PARA LEER ROL Y NOMBRE DEL USUARIO CONECTADO
// ----------------------------------------------------------------------------

/**
 * Rol del usuario con sesión (la columna real es `role`; `rol` se conserva por compatibilidad).
 * Revisa en cascada (orden de prioridad):
 *   1. `profile.role` (columna real en `public.profiles`)
 *   2. `profile.rol` (compatibilidad con versiones anteriores)
 *   3. `user.user_metadata.role` (metadatos de Supabase Auth)
 *   4. `user.user_metadata.rol` (metadatos heredados en español)
 *   5. `fallback` (valor por defecto, `'admin'`)
 */
export function resolveRole(profile, user, fallback = 'admin') {
  return profile?.role || profile?.rol || user?.user_metadata?.role || user?.user_metadata?.rol || fallback;
}

/**
 * Nombre para mostrar del usuario con sesión (columna real: `full_name`).
 * Revisa en cascada el perfil en base de datos, un posible alias en español,
 * los metadatos de Auth y finalmente un texto de respaldo (`'Administrador'`).
 */
export function resolveDisplayName(profile, user, fallback = 'Administrador') {
  return profile?.full_name || profile?.nombre_completo || user?.user_metadata?.full_name || fallback;
}
