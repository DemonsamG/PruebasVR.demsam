/*
 * ============================================================================
 * EPISODIO: AUTENTICACIÓN GLOBAL CON REACT CONTEXT Y SUPABASE
 * Archivo: src/context/AuthContext.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos! En este episodio vamos a construir el cerebro de la
 * autenticación de BiblioVR usando la Context API de React conectada a Supabase.
 *
 * ¿POR QUÉ EXISTE ESTE ARCHIVO?
 * Los visitantes del Museo Virtual Wixárika pueden entrar libremente sin crear
 * cuenta, pero el personal de la biblioteca necesita iniciar sesión para entrar
 * al Portal Administrativo (`/admin`) y gestionar libros, préstamos y cuentas.
 * Si pasáramos el estado del usuario (`user`, `session`, `signOut`, etc.) como
 * props de componente en componente ("prop drilling"), el código sería un caos.
 * Con un Contexto de React (`AuthContext`), cualquier componente de la app
 * puede consultar quién inició sesión o cerrar sesión con una sola línea:
 * `const { user, signOut } = useAuth();`.
 *
 * CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * 1. React Context API (`createContext`, `<Provider>`, `useContext`): cómo
 *    compartir estado global sin pasar props manualmente por muchos niveles.
 * 2. Hooks fundamentales de React:
 *    - `useState`: guardar datos reactivos que provocan un re-render al cambiar.
 *    - `useEffect`: ejecutar efectos secundarios al montar el componente (pedir
 *      sesión, suscribirse a eventos y limpiar la suscripción al desmontar).
 * 3. Programación asíncrona (`async` / `await`, `try` / `catch` / `finally`).
 * 4. Sintaxis moderna de JS: desestructuración anidada (`const { data: { session } }`),
 *    encadenamiento opcional (`?.`) y coalescencia nula (`??`).
 * 5. Prevención de bloqueos (deadlocks) en `supabase.auth.onAuthStateChange`
 *    usando `setTimeout(..., 0)` para sacar consultas fuera del candado interno.
 * 6. Custom Hooks: crear nuestro propio hook `useAuth()` con validación de uso.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Importa el cliente `supabase` desde `../lib/supabaseClient`.
 * - `src/App.jsx` envuelve toda la aplicación con `<AuthProvider>` y usa
 *   `useAuth()` para decidir si muestra el panel admin o la pantalla de login.
 * - Vistas administrativas como `LoginView.jsx`, `AccountsView.jsx` o
 *   `AdminLayout.jsx` consumen `useAuth()` para autenticar y mostrar el perfil.
 * ============================================================================
 */

// Importamos React y los 3 hooks + utilidades que dan vida a este contexto:
// - `createContext`: crea la "caja global" compartida entre componentes.
// - `useContext`: permite leer lo que hay dentro de esa caja desde cualquier hijo.
// - `useEffect`: ejecuta código cuando el componente aparece en pantalla y limpia al salir.
// - `useState`: crea variables de estado que actualizan la interfaz cuando cambian.
import React, { createContext, useContext, useEffect, useState } from 'react';

// Importamos nuestra instancia única del cliente de Supabase configurada en `supabaseClient.js`.
import { supabase } from '../lib/supabaseClient';

// Creamos el objeto de contexto `AuthContext` con un objeto vacío `{}` como valor inicial.
// Este objeto nos da `<AuthContext.Provider>` para proveer datos a los componentes hijos.
const AuthContext = createContext({});

// ----------------------------------------------------------------------------
// COMPONENTE PROVEEDOR: `AuthProvider`
// ----------------------------------------------------------------------------
// Recibe `{ children }`, que es la prop especial de React que representa todo lo
// que pongamos dentro de `<AuthProvider> ... </AuthProvider>` (normalmente toda la app).
export const AuthProvider = ({ children }) => {
  // Estado `user`: guarda el objeto de usuario autenticado de Supabase (id, email, metadatos)
  // o `null` si no hay nadie con sesión iniciada.
  const [user, setUser] = useState(null);

  // Estado `profile`: guarda la fila extra del usuario proveniente de nuestra tabla
  // personalizada `profiles` en PostgreSQL (por ejemplo nombre completo o rol).
  const [profile, setProfile] = useState(null);

  // Estado `session`: guarda el objeto completo de sesión (incluye `access_token`,
  // `refresh_token`, fecha de expiración y el propio `user`), o `null` si no hay sesión.
  const [session, setSession] = useState(null);

  // Estado `loading`: inicia en `true` mientras verificamos al arrancar si ya había
  // una sesión guardada en el navegador. Así evitamos parpadeos prematuros hacia el login.
  const [loading, setLoading] = useState(true);

  // --------------------------------------------------------------------------
  // EFECTO PRINCIPAL: INICIALIZACIÓN Y ESCUCHA DE CAMBIOS DE SESIÓN
  // --------------------------------------------------------------------------
  // El arreglo de dependencias vacío `[]` al final indica que este `useEffect`
  // se ejecuta UNA sola vez cuando `AuthProvider` se monta por primera vez.
  useEffect(() => {
    // 1. Obtener sesión activa al cargar la aplicación.
    // Definimos una función `async` interna porque el callback directo de
    // `useEffect` no debe ser `async` (debe devolver `undefined` o una función de limpieza).
    const getInitialSession = async () => {
      try {
        // Le preguntamos a Supabase si ya existe una sesión guardada (por ejemplo en localStorage).
        // Usamos desestructuración anidada para sacar `session` directamente desde `response.data.session`.
        const { data: { session } } = await supabase.auth.getSession();
        // Guardamos la sesión recuperada en nuestro estado de React.
        setSession(session);
        // `session?.user` accede a `user` solo si `session` no es null/undefined.
        // `?? null` garantiza que, si el resultado es `undefined`, guardemos `null` limpio.
        setUser(session?.user ?? null);
        // Si efectivamente hay un usuario logueado, consultamos su perfil en la tabla `profiles`.
        if (session?.user) {
          await fetchProfile(session.user.id);
        }
      } catch (err) {
        // Si ocurre algún error de red o de SDK al consultar la sesión, lo registramos
        // en consola sin tumbar el resto de la aplicación.
        console.error('Error al inicializar sesión:', err);
      } finally {
        // El bloque `finally` SIEMPRE se ejecuta (haya éxito o error).
        // Marcamos `loading` en `false` para avisar a la interfaz que ya terminamos de comprobar.
        setLoading(false);
      }
    };

    // Llamamos inmediatamente a la función que acabamos de definir arriba.
    getInitialSession();

    // 2. Escuchar cambios de autenticación en tiempo real (login, logout, renovación de token).
    // Importante (truco de experto en Supabase): el callback no debe esperar (`await`) otras
    // llamadas a Supabase. `supabase-js` lo ejecuta mientras tiene tomado su candado interno
    // de sesión; si dentro se hace una consulta a la base de datos, las siguientes operaciones
    // (p. ej. guardar un libro) se quedan esperando para siempre (deadlock).
    // Por eso, el perfil se pide después, fuera del callback, programándolo con `setTimeout(..., 0)`.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      // Este callback se dispara automáticamente cada vez que cambia el estado de auth
      // (`event` puede ser 'SIGNED_IN', 'SIGNED_OUT', 'TOKEN_REFRESHED', etc.).
      (event, session) => {
        // Actualizamos la sesión activa en el estado global.
        setSession(session);
        // Actualizamos el usuario activo (o `null` si cerró sesión).
        setUser(session?.user ?? null);
        // Si el evento trae un usuario válido, pedimos su perfil en la tabla `profiles`.
        if (session?.user) {
          // Guardamos el ID en una constante local antes de entrar al `setTimeout`.
          const userId = session.user.id;
          // `setTimeout(..., 0)` pospone `fetchProfile` al siguiente turno del event loop,
          // garantizando que Supabase ya liberó su candado interno de sesión.
          setTimeout(() => {
            fetchProfile(userId);
          }, 0);
        } else {
          // Si ya no hay usuario (p. ej. cerró sesión), limpiamos también el perfil en memoria.
          setProfile(null);
        }
        // Nos aseguramos de que el estado de carga quede en `false`.
        setLoading(false);
      }
    );

    // Función de limpieza ("cleanup") de `useEffect`: React la ejecuta automáticamente
    // si `AuthProvider` se desmonta. Cancelamos la suscripción para evitar fugas de memoria.
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // --------------------------------------------------------------------------
  // FUNCIÓN AUXILIAR: CARGAR PERFIL DESDE LA TABLA `profiles`
  // --------------------------------------------------------------------------
  // Recibe el UUID del usuario (`userId`) y consulta su registro en PostgreSQL.
  const fetchProfile = async (userId) => {
    try {
      // Construimos una consulta fluida al estilo SQL con el cliente de Supabase:
      const { data, error } = await supabase
        // Seleccionamos la tabla `profiles`.
        .from('profiles')
        // Pedimos todas las columnas (`SELECT *`).
        .select('*')
        // Filtramos donde la columna `id` sea igual al `userId` (`WHERE id = userId`).
        .eq('id', userId)
        // Esperamos exactamente una única fila como objeto (en lugar de un arreglo).
        .single();

      // Solo actualizamos el estado `profile` si la consulta no dio error y devolvió datos.
      if (!error && data) {
        setProfile(data);
      }
    } catch (err) {
      // Si el perfil aún no existe (por ejemplo recién creado por un trigger SQL),
      // mostramos una advertencia suave en consola en lugar de romper el flujo.
      console.warn('Perfil no encontrado o en creación:', err);
    }
  };

  // --------------------------------------------------------------------------
  // ACCIÓN 1: REGISTRO DE NUEVA CUENTA (`signUp`)
  // --------------------------------------------------------------------------
  // Crea un usuario nuevo en Supabase Auth usando correo, contraseña y nombre completo.
  const signUp = async (email, password, fullName) => {
    const { data, error } = await supabase.auth.signUp({
      // Correo electrónico del nuevo usuario.
      email,
      // Contraseña elegida.
      password,
      // Opciones adicionales del registro:
      options: {
        // Metadatos personalizados que Supabase guarda en `raw_user_meta_data`
        // (y que un trigger en la BD puede copiar a la tabla `profiles`).
        data: {
          full_name: fullName,
        },
        // URL a la que volverá el usuario al hacer clic en el enlace de confirmación
        // de su correo (`window.location.origin` toma dinámicamente el dominio actual).
        emailRedirectTo: `${window.location.origin}/`,
      },
    });

    // Si Supabase devolvió un error (correo duplicado, contraseña débil, etc.), lo lanzamos
    // para que el formulario que llamó a `signUp` pueda atraparlo y mostrar el mensaje al usuario.
    if (error) throw error;
    // Si todo salió bien, devolvemos los datos de respuesta (usuario y/o sesión).
    return data;
  };

  // --------------------------------------------------------------------------
  // ACCIÓN 2: INICIO DE SESIÓN (`signIn`)
  // --------------------------------------------------------------------------
  // Autentica a un usuario existente con su correo y contraseña.
  const signIn = async (email, password) => {
    // Llamamos al método de autenticación por email + password de Supabase.
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    // Si las credenciales son incorrectas o hubo error de red, propagamos el error al caller.
    if (error) throw error;
    // Si tuvo éxito, `onAuthStateChange` actualizará automáticamente `user` y `session`;
    // además devolvemos `data` por si la vista necesita leerlo al instante.
    return data;
  };

  // --------------------------------------------------------------------------
  // ACCIÓN 3: RECUPERAR CONTRASEÑA (`resetPassword`)
  // --------------------------------------------------------------------------
  // Envía un correo de restablecimiento de contraseña a la dirección indicada.
  const resetPassword = async (email) => {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      // Ruta a la que redirigirá el enlace del correo para escribir la nueva contraseña.
      redirectTo: `${window.location.origin}/reset-password`,
    });

    // Propagamos cualquier error para que la interfaz lo informe al usuario.
    if (error) throw error;
    // Devolvemos la respuesta de Supabase si el envío se solicitó correctamente.
    return data;
  };

  // --------------------------------------------------------------------------
  // ACCIÓN 4: CERRAR SESIÓN (`signOut`)
  // --------------------------------------------------------------------------
  // Invalida la sesión en Supabase y borra los tokens guardados en el navegador.
  const signOut = async () => {
    // Solicitamos el cierre de sesión al SDK de Supabase.
    const { error } = await supabase.auth.signOut();
    // Si falló el cierre de sesión, lanzamos el error para manejarlo en la UI.
    if (error) throw error;
    // Limpiamos de inmediato los estados locales para que la interfaz reaccione al instante.
    setUser(null);
    setProfile(null);
    setSession(null);
  };

  // --------------------------------------------------------------------------
  // RENDERIZADO DEL PROVEEDOR
  // --------------------------------------------------------------------------
  // Exponemos tanto los estados (`user`, `profile`, `session`, `loading`) como
  // las funciones (`signUp`, `signIn`, `signOut`, `resetPassword`, `refreshProfile`)
  // a través de la prop `value` de `<AuthContext.Provider>`.
  return (
    <AuthContext.Provider
      value={{
        // Usuario autenticado actual (o `null`).
        user,
        // Perfil extendido desde la tabla `profiles` (o `null`).
        profile,
        // Sesión completa con tokens (o `null`).
        session,
        // Bandera que indica si aún estamos comprobando la sesión inicial.
        loading,
        // Función para registrar una cuenta nueva.
        signUp,
        // Función para iniciar sesión con email y contraseña.
        signIn,
        // Función para cerrar la sesión actual.
        signOut,
        // Función para enviar correo de restablecimiento de contraseña.
        resetPassword,
        // Atajo práctico para volver a consultar el perfil tras editar datos del usuario.
        // El operador `&&` hace cortocircuito: solo llama a `fetchProfile` si `user` existe.
        refreshProfile: () => user && fetchProfile(user.id),
      }}
    >
      {/* Renderizamos todos los componentes hijos envueltos dentro de `<AuthProvider>`,
          que a partir de aquí ya pueden usar el hook `useAuth()`. */}
      {children}
    </AuthContext.Provider>
  );
};

// ----------------------------------------------------------------------------
// CUSTOM HOOK: `useAuth`
// ----------------------------------------------------------------------------
// En lugar de obligar a cada archivo a importar `useContext` y `AuthContext`,
// encapsulamos ese patrón en un hook personalizado súper limpio y legible.
export const useAuth = () => {
  // Leemos el valor actual proporcionado por el `<AuthProvider>` más cercano arriba en el árbol.
  const context = useContext(AuthContext);
  // Verificación de seguridad: si el contexto fuera falsy (por ejemplo si alguien
  // modificara el valor por defecto o lo usara fuera del proveedor), lanzamos un error claro.
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  // Devolvemos el objeto `{ user, profile, session, loading, signUp, signIn, signOut, resetPassword, refreshProfile }`.
  return context;
};
