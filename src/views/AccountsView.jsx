/*
 * ============================================================================
 * 🎬 EPISODIO: Vista "Cuentas" del Panel Administrativo — src/views/AccountsView.jsx
 * ============================================================================
 *
 * ¡Hola y bienvenido a este episodio! Hoy vamos a construir y entender paso a paso
 * el formulario que permite crear nuevas cuentas de administradores y bibliotecarios
 * dentro del portal administrativo de BiblioVR (Museo Virtual Wixárika).
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * En una biblioteca pública no queremos que cualquier persona en internet pueda
 * registrarse libremente como administrador y editar el catálogo de libros.
 * Por eso NO existe un registro abierto al público: solo alguien que ya inició
 * sesión con rol `'admin'` puede entrar a la pestaña "Cuentas" y dar de alta
 * cuentas nuevas para otros compañeros del equipo.
 *
 * Además, este componente aplica una "doble cerradura" de seguridad en la interfaz:
 * aunque la barra lateral ya oculta la pestaña "Cuentas" a quienes no son
 * administradores, este archivo vuelve a verificar el permiso al inicio y muestra
 * un aviso en lugar del formulario si alguien sin permiso llegara hasta aquí.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * 1. React Hooks (`useState`) para manejar estado de formulario, carga (`loading`)
 *    y mensajes de respuesta (`result`).
 * 2. Consumo de Contexto (`useAuth`) para leer al usuario conectado y su perfil
 *    de Supabase sin pasar props manualmente por muchos componentes.
 * 3. Renderizado condicional y "cláusula de guarda" (early return): cortar la
 *    función temprano cuando el usuario no tiene permisos.
 * 4. Funciones currificadas / clausuras (`update = (field) => (e) => ...`):
 *    un patrón súper elegante en React para reutilizar un solo manejador `onChange`
 *    en múltiples campos del formulario.
 * 5. Formularios controlados en React (`value` + `onChange`) y envío asíncrono
 *    con `async / await`, `try / catch / finally` y `e.preventDefault()`.
 * 6. Accesibilidad básica (`role="alert"` vs `role="status"`, `autoComplete`, `<label>`).
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lo renderiza `src/App.jsx` dentro de `<AdminLayout>` cuando la pestaña activa
 *   del panel administrativo es `'accounts'`.
 * - Lee la sesión actual desde `src/context/AuthContext.jsx` usando `useAuth()`.
 * - Delega la lógica de permisos, resolución de rol y alta en Supabase a
 *   `src/services/accountService.js` (`ACCOUNT_ROLES`, `canCreateAccounts`,
 *   `createAccount` y `resolveRole`).
 * - Usa íconos vectoriales de la librería `lucide-react` y estilos con Tailwind CSS.
 * ============================================================================
 */

// --- IMPORTACIONES ---
// Importamos React y el hook `useState`, que nos permite guardar valores cambiantes
// (como lo que escribe el usuario en cada caja de texto) y redibujar la vista al actualizarlos.
import React, { useState } from 'react';
// Importamos íconos SVG ligeros de `lucide-react` para dar pistas visuales claras
// en la cabecera, los campos del formulario y los avisos de éxito o error.
import { UserPlus, Mail, Lock, User, CheckCircle2, AlertCircle, ShieldAlert } from 'lucide-react';
// Hook personalizado que nos conecta con el contexto global de autenticación (Supabase Auth).
import { useAuth } from '../context/AuthContext';
// Importamos desde nuestro servicio de cuentas:
// - `ACCOUNT_ROLES`: catálogo de roles permitidos (`admin`, `bibliotecario`).
// - `canCreateAccounts`: devuelve `true` solo si el rol tiene permiso de crear cuentas.
// - `createAccount`: función asíncrona que crea el usuario en Supabase sin cerrar la sesión actual.
// - `resolveRole`: deduce el rol real del usuario combinando perfil de BD y metadatos.
import { ACCOUNT_ROLES, canCreateAccounts, createAccount, resolveRole } from '../services/accountService';

/**
 * Pestaña "Cuentas" del panel administrativo: solo el administrador crea cuentas nuevas.
 * Los demás roles no ven la pestaña; si llegaran aquí, solo ven un aviso.
 */
// Exportamos el componente con exportación nombrada (`export function AccountsView`)
// para poder importarlo como `import { AccountsView } from './views/AccountsView'`.
export function AccountsView() {
  // --------------------------------------------------------------------------
  // 1. LECTURA DE SESIÓN Y VERIFICACIÓN DE ROL
  // --------------------------------------------------------------------------
  // Extraemos `user` (datos de autenticación de Supabase) y `profile` (fila en la tabla `profiles`).
  const { user, profile } = useAuth();
  // Resolvemos el rol definitivo del usuario conectado (por ejemplo `'admin'` o `'bibliotecario'`).
  const role = resolveRole(profile, user);

  // --------------------------------------------------------------------------
  // 2. ESTADOS LOCALES DEL COMPONENTE (`useState`)
  // --------------------------------------------------------------------------
  // `form` guarda en un solo objeto todos los campos del formulario controlado.
  // Arranca con textos vacíos y el rol `'admin'` preseleccionado.
  const [form, setForm] = useState({ fullName: '', email: '', password: '', rol: 'admin' });
  // `loading` indica si estamos esperando respuesta de Supabase (deshabilita el botón y cambia su texto).
  const [loading, setLoading] = useState(false);
  // `result` guarda el último aviso tras enviar el formulario (o `null` si todavía no hay aviso).
  const [result, setResult] = useState(null); // { type: 'success' | 'error', text }

  // --------------------------------------------------------------------------
  // 3. CLÁUSULA DE GUARDA (PROTECCIÓN DE PERMISOS)
  // --------------------------------------------------------------------------
  // Si el usuario actual NO es administrador, hacemos un "return temprano" (early return):
  // React dibuja únicamente esta tarjeta informativa y jamás monta el formulario de abajo.
  // Nota: los hooks (`useAuth`, `useState`) SIEMPRE van antes de cualquier `if (...) return`,
  // porque las reglas de React exigen llamar a los hooks en el mismo orden en cada render.
  if (!canCreateAccounts(role)) {
    return (
      <div className="max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm flex items-start gap-3">
        {/* Ícono de escudo de advertencia en tono ámbar; `shrink-0` evita que se aplaste en pantallas angostas */}
        <ShieldAlert className="shrink-0 text-[#b45309]" size={22} />
        {/* Mensaje corto y directo explicando por qué no se muestra el formulario */}
        <p className="text-sm text-slate-600">Solo un administrador puede crear cuentas.</p>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 4. MANEJADORES DE EVENTOS (ACTUALIZACIÓN DE CAMPOS Y ENVÍO)
  // --------------------------------------------------------------------------
  // 💡 TRUCO DE JAVASCRIPT (Currificación / función que devuelve otra función):
  // Al escribir `onChange={update('email')}`, `update('email')` devuelve la función `(e) => ...`
  // que React ejecutará cada vez que el usuario teclee algo en ese input.
  // Dentro de `setForm`, usamos la forma funcional `(f) => ({ ...f, [field]: e.target.value })`:
  // - `...f` copia todas las propiedades anteriores sin mutar el estado original.
  // - `[field]` (propiedad computada) reemplaza solo la clave indicada (`fullName`, `email`, etc.).
  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  // Función asíncrona (`async`) que maneja el envío del formulario al pulsar "Crear cuenta" o Enter.
  const handleSubmit = async (e) => {
    // Evita que el navegador recargue la página completa (comportamiento clásico de un `<form>` HTML).
    e.preventDefault();
    // Activamos el estado de carga para impedir envíos duplicados mientras trabaja la red.
    setLoading(true);
    // Limpiamos cualquier mensaje anterior para que el usuario note la nueva respuesta.
    setResult(null);
    // Usamos `try / catch / finally` para capturar cualquier error de red o validación sin romper la app.
    try {
      // Llamamos a `createAccount(form)` y pausamos aquí (`await`) hasta que Supabase responda.
      const res = await createAccount(form);
      // Buscamos la etiqueta legible en español del rol creado (ej. `'admin'` -> `'Administrador'`).
      // Si por alguna razón no se encontrara, usamos `res.rol` como respaldo gracias al operador `||`.
      const roleLabel = ACCOUNT_ROLES.find((r) => r.id === res.rol)?.label || res.rol;
      // Armamos el mensaje final por partes en un arreglo para unirlo limpiamente con espacios al final.
      const parts = [`Cuenta creada para ${res.email}.`];
      // Si Supabase requiere verificar el correo electrónico, agregamos esa indicación útil.
      if (res.needsConfirmation) parts.push('Le llegará un correo para confirmarla antes de entrar.');
      // Verificamos si el rol elegido sí se guardó en `public.profiles` o si quedó bloqueado por permisos RLS.
      parts.push(
        res.roleSaved
          ? `Rol: ${roleLabel}.`
          : `No se pudo guardar el rol "${roleLabel}": la cuenta quedó como visitante (sin permisos). Cámbialo en la tabla profiles de Supabase.`
      );
      // Guardamos el resultado en estado: verde (`'success'`) si todo salió bien, o rojo (`'error'`)
      // si la cuenta se creó pero faltó guardar el rol en la tabla `profiles`.
      setResult({ type: res.roleSaved ? 'success' : 'error', text: parts.join(' ') });
      // Vaciamos nombre, correo y contraseña para facilitar dar de alta otra cuenta enseguida,
      // pero conservamos `form.rol` por comodidad si el admin está creando varias del mismo tipo.
      setForm({ fullName: '', email: '', password: '', rol: form.rol });
    } catch (err) {
      // Si `createAccount` lanzó un error (correo repetido, contraseña corta, sin internet, etc.),
      // mostramos `err.message` de forma segura con encadenamiento opcional (`?.`) o un texto genérico.
      setResult({ type: 'error', text: err?.message || 'No se pudo crear la cuenta.' });
    } finally {
      // El bloque `finally` corre SIEMPRE (haya éxito o error), asegurando que el botón vuelva a habilitarse.
      setLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // 5. CLASES TAILWIND REUTILIZABLES PARA LOS INPUTS
  // --------------------------------------------------------------------------
  // Guardamos en una constante las clases compartidas por los tres campos de texto
  // (`pl-10` deja espacio a la izquierda para el ícono posicionado en `absolute`,
  // y `focus:border-[#E5A00D]` resalta el campo activo con el dorado institucional de BiblioVR).
  const inputClass =
    'w-full pl-10 pr-3 py-3 rounded-xl border border-slate-300 bg-white text-base text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#E5A00D] focus:ring-2 focus:ring-[#E5A00D]/30';

  // --------------------------------------------------------------------------
  // 6. RENDERIZADO DE LA INTERFAZ (JSX)
  // --------------------------------------------------------------------------
  return (
    // Contenedor con ancho máximo cómodo (`max-w-xl`) para que el formulario no se estire de más en monitores grandes.
    <div className="max-w-xl">
      {/* Tarjeta blanca principal con bordes redondeados y sombra suave */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        {/* Encabezado de la tarjeta: ícono en recuadro azul marino + título en negrita */}
        <div className="flex items-center gap-3 mb-1">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1A30] text-[#E5A00D]">
            <UserPlus size={20} />
          </span>
          <h3 className="text-xl font-extrabold text-[#0B1A30]">Crear cuenta</h3>
        </div>
        {/* Subtítulo aclaratorio sobre el alcance de esta herramienta */}
        <p className="text-sm text-slate-500 mb-6">Solo los administradores pueden dar de alta cuentas nuevas.</p>

        {/* Renderizado condicional con `&&`: este banner solo existe en el DOM cuando `result` no es `null` */}
        {result && (
          <div
            // Accesibilidad ARIA: `'alert'` hace que lectores de pantalla anuncien errores de inmediato;
            // `'status'` anuncia confirmaciones de manera menos intrusiva.
            role={result.type === 'error' ? 'alert' : 'status'}
            // Aplicamos paleta verde esmeralda para éxito o rojo rosa para error usando un ternario.
            className={`mb-5 flex items-start gap-2 rounded-xl border p-3.5 text-sm ${
              result.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {/* Elegimos el ícono de palomita o de alerta según el tipo de resultado */}
            {result.type === 'success' ? (
              <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
            )}
            {/* Texto descriptivo construido en `handleSubmit` */}
            <span>{result.text}</span>
          </div>
        )}

        {/* Formulario HTML conectado a `handleSubmit`; `space-y-4` separa verticalmente cada campo */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* CAMPO 1: Nombre completo (envolver el `<input>` dentro de `<label>` vincula automáticamente etiqueta y campo) */}
          <label className="block">
            <span className="block text-sm font-semibold text-slate-700 mb-1.5">Nombre completo</span>
            {/* Contenedor `relative` para poder ubicar el ícono con `absolute` dentro del borde izquierdo del input */}
            <span className="relative block">
              <User size={17} className="absolute left-3.5 top-3.5 text-slate-400" />
              {/* Input controlado: su valor siempre refleja `form.fullName` y cada cambio llama a `update('fullName')` */}
              <input type="text" required value={form.fullName} onChange={update('fullName')} className={inputClass} />
            </span>
          </label>

          {/* CAMPO 2: Correo electrónico (`type="email"` activa validación nativa y teclado con `@` en celulares) */}
          <label className="block">
            <span className="block text-sm font-semibold text-slate-700 mb-1.5">Correo electrónico</span>
            <span className="relative block">
              <Mail size={17} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input type="email" required value={form.email} onChange={update('email')} className={inputClass} />
            </span>
          </label>

          {/* CAMPO 3: Contraseña (enmascarada con `type="password"`, mínimo 6 caracteres exigido por Supabase) */}
          <label className="block">
            <span className="block text-sm font-semibold text-slate-700 mb-1.5">Contraseña (mínimo 6 caracteres)</span>
            <span className="relative block">
              <Lock size={17} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="password"
                required
                minLength={6}
                // `autoComplete="new-password"` evita que el navegador rellene accidentalmente la contraseña del admin actual.
                autoComplete="new-password"
                value={form.password}
                onChange={update('password')}
                className={inputClass}
              />
            </span>
          </label>

          {/* CAMPO 4: Selector desplegable de Rol */}
          <label className="block">
            <span className="block text-sm font-semibold text-slate-700 mb-1.5">Rol</span>
            <select
              value={form.rol}
              onChange={update('rol')}
              className="w-full px-3 py-3 rounded-xl border border-slate-300 bg-white text-base text-slate-900 focus:outline-none focus:border-[#E5A00D]"
            >
              {/* Recorremos `ACCOUNT_ROLES` con `.map()` para generar una `<option>` por cada rol permitido.
                  La prop `key={r.id}` es obligatoria en listas de React para identificar cada elemento de forma estable. */}
              {ACCOUNT_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>

          {/* BOTÓN DE ENVÍO: se deshabilita mientras `loading` es `true` para evitar clics dobles */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3 px-4 rounded-xl bg-[#E5A00D] text-[#0B1A30] font-bold text-base shadow-md hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
          >
            {/* Feedback inmediato en el texto del botón mientras se procesa la petición */}
            {loading ? 'Creando…' : 'Crear cuenta'}
          </button>
        </form>
      </div>
    </div>
  );
}

// Exportación por defecto adicional para permitir también `import AccountsView from './views/AccountsView'`.
export default AccountsView;
