/*
 * ============================================================================
 * EPISODIO: MODAL DE PERFIL DE USUARIO, ROLES Y LOG DE SESIÓN ACTIVA
 * Archivo: src/components/UserProfileModal.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos! En este episodio vamos a analizar cómo construir una
 * ventana modal de perfil de usuario profesional en React, capaz de leer los
 * datos de la sesión de Supabase, adaptar colores y permisos dinámicamente
 * según el rol de la persona y permitir cerrar sesión de forma segura.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Una vez que un integrante de la Biblioteca Profesor Solón Argüello (o un
 * lector registrado) inicia sesión en BiblioVR, necesita un lugar claro donde
 * consultar:
 *   1. Quién tiene la sesión activa (nombre, correo, inicial de avatar).
 *   2. Qué rol tiene asignado (`admin`, `bibliotecario` o `lector`) y qué
 *      permisos concretos le da ese rol dentro del sistema.
 *   3. Si su correo electrónico ya está verificado y desde qué fecha existe su cuenta.
 *   4. Un mini "log" técnico de sesión (UUID de Supabase y hora del último ingreso).
 *   5. Un botón directo para cerrar sesión de manera segura.
 *
 * CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * 1. Consumo de estado global con `useAuth()` (`user`, `profile`, `signOut`).
 * 2. Retorno temprano defensivo (`if (!isOpen || !user) return null;`) para
 *    evitar errores si el modal intenta abrirse sin usuario cargado.
 * 3. Encadenamiento opcional (`?.`) y cadenas de respaldo ("fallbacks" con `||`)
 *    para leer campos que pueden venir de distintas fuentes (tabla `profiles`
 *    en inglés/español o metadatos de Supabase Auth).
 * 4. Patrón de configuración por rol con `switch` + componentes dinámicos en
 *    JSX (`const RoleIcon = roleConfig.icon;` -> `<RoleIcon />`).
 * 5. Formateo de fechas y horas localizadas en español de México (`'es-MX'`)
 *    usando la API nativa `Date.prototype.toLocaleDateString` y `toLocaleTimeString`.
 * 6. Renderizado de listas dinámicas con `.map()` y uso de la prop `key`.
 * 7. Propagación de eventos (`e.stopPropagation()`) y diseño responsivo con
 *    Tailwind CSS (`p-6 sm:p-7`, `truncate`, `min-w-0`, `font-mono`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lee `user`, `profile` y `signOut` desde `../context/AuthContext`.
 * - Se usa en DOS lugares principales de la aplicación:
 *   1. `src/components/UIOverlay.jsx` (cuando el usuario hace clic en su perfil
 *      desde la interfaz superpuesta sobre el museo 3D).
 *   2. `src/components/AdminLayout.jsx` (cuando el personal hace clic en su
 *      tarjeta de usuario dentro del Portal Administrativo).
 * ============================================================================
 */

// Importamos React para poder escribir JSX (etiquetas tipo HTML dentro de JavaScript).
import React from 'react';

// Importamos nuestro custom hook `useAuth` para acceder a la sesión actual de Supabase.
import { useAuth } from '../context/AuthContext';

// Importamos los íconos SVG necesarios desde `lucide-react`:
// - `X`: cerrar | `User`: lector | `ShieldCheck`: administrador | `BookOpen`: bibliotecario
// - `LogOut`: cerrar sesión | `CheckCircle2`: correo verificado | `Clock`: fecha de registro
// - `Key`: permisos/llave | `Activity`: pulso de log activo | `Sparkles`: encabezado | `AlertCircle`: pendiente
import {
  X,
  User,
  ShieldCheck,
  BookOpen,
  LogOut,
  CheckCircle2,
  Clock,
  Key,
  Activity,
  Sparkles,
  AlertCircle
} from 'lucide-react';

// ----------------------------------------------------------------------------
// COMPONENTE PRINCIPAL: `UserProfileModal`
// ----------------------------------------------------------------------------
// Recibe dos props del componente padre (`UIOverlay` o `AdminLayout`):
// - `isOpen` (boolean): controla si el modal está visible.
// - `onClose` (function): función para avisarle al padre que cierre el modal.
export function UserProfileModal({ isOpen, onClose }) {
  // Extraemos del contexto global de autenticación:
  // - `user`: objeto de usuario de Supabase Auth (id, email, fechas, metadatos).
  // - `profile`: fila complementaria de nuestra tabla `profiles` en PostgreSQL.
  // - `signOut`: función asíncrona para cerrar la sesión en Supabase.
  const { user, profile, signOut } = useAuth();

  // --------------------------------------------------------------------------
  // RETORNO TEMPRANO DEFENSIVO
  // --------------------------------------------------------------------------
  // Si el modal está cerrado (`!isOpen`) O no hay ningún usuario autenticado (`!user`),
  // devolvemos `null` para no renderizar nada y evitar errores al leer `user.email` o `user.id`.
  if (!isOpen || !user) return null;

  // --------------------------------------------------------------------------
  // DERIVACIÓN SEGURA DE DATOS DEL USUARIO (ENCADENAMIENTO OPCIONAL Y FALLBACKS)
  // --------------------------------------------------------------------------
  // Determinamos el rol buscando en orden de prioridad con `?.` (optional chaining,
  // que evita errores si un objeto es `null`/`undefined`) y `||` (si el anterior está vacío, prueba el siguiente):
  // 1. `profile?.role` (columna en inglés en la tabla `profiles`)
  // 2. `profile?.rol` (columna en español en la tabla `profiles`)
  // 3. `user?.user_metadata?.rol` (metadatos guardados en Supabase Auth)
  // 4. `'lector'` (valor seguro por defecto si ninguno existe)
  const role = profile?.role || profile?.rol || user?.user_metadata?.rol || 'lector';

  // Calculamos el nombre visible con la misma estrategia de prioridades:
  // primero desde `profiles`, luego metadatos de Auth, si no tomamos la parte anterior
  // al `@` del correo (`email.split('@')[0]`), y como último recurso `'Usuario'`.
  const displayName =
    profile?.full_name ||
    profile?.nombre_completo ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Usuario';

  // `user?.email_confirmed_at` trae una fecha ISO (string) si confirmó su correo, o `null` si no.
  // Al envolverlo en `Boolean(...)`, lo convertimos explícitamente en `true` o `false`.
  const isEmailConfirmed = Boolean(user?.email_confirmed_at);

  // --------------------------------------------------------------------------
  // CONFIGURACIÓN VISUAL Y DE PERMISOS SEGÚN EL ROL (`getRoleConfig`)
  // --------------------------------------------------------------------------
  // Función auxiliar pura: recibe el string del rol y devuelve un objeto con su título,
  // colores de Tailwind, componente de ícono, descripción y lista de privilegios.
  // Centralizar esto aquí mantiene limpio el JSX de abajo (sin llenar el HTML de `if`s).
  const getRoleConfig = (rol) => {
    switch (rol) {
      case 'admin':
        // Configuración dorada/ámbar exclusiva para el Administrador General
        return {
          title: 'Administrador General',
          badgeColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
          borderColor: 'border-amber-500/40',
          // ¡Ojo! Aquí pasamos la referencia al componente `ShieldCheck` (sin `< >`)
          // para poder renderizarlo dinámicamente después como `<RoleIcon />`.
          icon: ShieldCheck,
          description:
            'Acceso total al sistema, configuración de seguridad, gestión de personal y supervisión de registros.',
          privileges: [
            'Gestión de usuarios y asignación de roles',
            'Configuración general y auditoría de eventos',
            'Acceso administrativo a Storage y Base de Datos'
          ]
        };
      case 'bibliotecario':
        // Configuración azul celeste (`sky`) para personal bibliotecario
        return {
          title: 'Bibliotecario / Personal',
          badgeColor: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
          borderColor: 'border-sky-500/40',
          icon: BookOpen,
          description:
            'Control de acervo bibliográfico, registro de préstamos y consulta de actividad en biblioteca.',
          privileges: [
            'Registro y actualización de catálogo de libros',
            'Gestión de recursos digitales y modelos 3D',
            'Control de préstamos a usuarios lectores'
          ]
        };
      default:
        // Rama `default`: aplica para `'lector'` o cualquier otro valor desconocido
        return {
          title: 'Lector Registrado',
          badgeColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
          borderColor: 'border-emerald-500/40',
          icon: User,
          description:
            'Acceso a consulta de catálogo cultural, lectura digital y experiencias inmersivas WebXR.',
          privileges: [
            'Exploración de la sala inmersiva y acervo 3D',
            'Consulta de material cultural Wixárika y Cora',
            'Historial personal de lectura'
          ]
        };
    }
  };

  // Ejecutamos la función con el rol detectado para obtener su paquete de configuración.
  const roleConfig = getRoleConfig(role);

  // ¡Regla de oro de React! Para usar un componente guardado en una propiedad de objeto
  // dentro de JSX, primero lo asignamos a una constante que EMPIECE CON MAYÚSCULA (`RoleIcon`).
  // Así React sabe que `<RoleIcon />` es un componente de React y no una etiqueta HTML inventada.
  const RoleIcon = roleConfig.icon;

  // --------------------------------------------------------------------------
  // MANEJADOR DE CIERRE DE SESIÓN (`handleSignOut`)
  // --------------------------------------------------------------------------
  // Función asíncrona que pide a `AuthContext` cerrar sesión en Supabase y,
  // al completarse, cierra también esta ventana modal.
  const handleSignOut = async () => {
    try {
      // Esperamos a que Supabase invalide la sesión y borre los tokens del navegador.
      await signOut();
      // Cerramos el modal llamando al callback recibido por props.
      onClose();
    } catch (err) {
      // Si ocurriera un problema de red al cerrar sesión, lo registramos en consola.
      console.error('Error al cerrar sesión:', err);
    }
  };

  // --------------------------------------------------------------------------
  // FORMATEO DE FECHAS EN ESPAÑOL DE MÉXICO (`es-MX`)
  // --------------------------------------------------------------------------
  // Convertimos la fecha de creación (`user.created_at`, formato ISO como "2026-03-10T...")
  // a una fecha corta y amigable en español (ej. "10 mar 2026"), o `'N/A'` si no existe.
  const formattedDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    : 'N/A';

  // Convertimos la marca de tiempo del último acceso (`user.last_sign_in_at`) a hora legible
  // con dos dígitos para hora y minutos (ej. "04:15 p.m."), o `'Activa ahora'` si no viene dato.
  const lastSignIn = user?.last_sign_in_at
    ? new Date(user.last_sign_in_at).toLocaleTimeString('es-MX', {
        hour: '2-digit',
        minute: '2-digit'
      })
    : 'Activa ahora';

  // --------------------------------------------------------------------------
  // RENDERIZADO DE LA INTERFAZ (JSX)
  // --------------------------------------------------------------------------
  return (
    // Fondo oscuro traslúcido a pantalla completa ("backdrop"):
    // al hacer clic en esta capa exterior se dispara `onClose` para cerrar el modal.
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      {/* Tarjeta principal del modal de perfil:
          - `max-w-lg`: ligeramente más ancha que el login (~512px) para mostrar cómodamente permisos y log.
          - `p-6 sm:p-7`: padding responsivo (24px en pantallas pequeñas, 28px desde `sm` en adelante).
          - `onClick={(e) => e.stopPropagation()}`: evita que un clic dentro de la tarjeta se propague
            hacia el fondo y cierre el modal accidentalmente. */}
      <div
        className="relative w-full max-w-lg p-6 sm:p-7 overflow-hidden rounded-2xl bg-slate-900/95 border border-sky-500/30 shadow-2xl shadow-sky-500/10 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra superior con color dorado institucional (`#E5A00D`) de acento */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-[#E5A00D]" />

        {/* Botón cerrar ("X") en esquina superior derecha con `aria-label` para accesibilidad */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          aria-label="Cerrar modal"
        >
          <X size={18} />
        </button>

        {/* ENCABEZADO DEL MODAL: ícono dorado a la izquierda + título y subtítulo institucional */}
        <div className="flex items-center gap-2.5 mb-5">
          <div className="p-2 rounded-xl bg-[#E5A00D]/15 text-[#E5A00D] border border-[#E5A00D]/30">
            <Sparkles size={18} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white leading-tight">
              Panel de Usuario & Control
            </h2>
            <p className="text-xs text-slate-400">
              BiblioVR Admin • Biblioteca Profesor Solón Argüello
            </p>
          </div>
        </div>

        {/* TARJETA DE PERFIL: muestra el avatar con inicial, nombre, insignia de rol, correo y estado */}
        <div className="p-4 mb-4 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-start gap-4">
          {/* Avatar cuadrado redondeado: toma el primer carácter de `displayName` con `.charAt(0)`
              y lo pone en mayúscula con `.toUpperCase()`. `shrink-0` evita que se encoja en móvil. */}
          <div className="w-12 h-12 rounded-xl bg-[#0B1A30] border border-[#E5A00D]/40 flex items-center justify-center text-[#E5A00D] font-black text-lg shrink-0 shadow-sm">
            {displayName.charAt(0).toUpperCase()}
          </div>

          {/* Columna de datos de texto: `flex-1 min-w-0` es un combo indispensable en Flexbox
              para que la clase `truncate` ("...") funcione correctamente en textos largos */}
          <div className="flex-1 min-w-0">
            {/* Fila con nombre completo + píldora ("badge") de rol coloreada dinámicamente */}
            <div className="flex items-center gap-2 flex-wrap mb-0.5">
              <h3 className="text-sm font-semibold text-white truncate">
                {displayName}
              </h3>
              {/* Usamos template literal (`` `...` ``) para combinar clases fijas de Tailwind
                  con las clases dinámicas `roleConfig.badgeColor` correspondientes al rol */}
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${roleConfig.badgeColor}`}
              >
                {/* Renderizamos el componente de ícono dinámico (`ShieldCheck`, `BookOpen` o `User`) */}
                <RoleIcon size={12} />
                {roleConfig.title}
              </span>
            </div>

            {/* Correo electrónico del usuario autenticado (truncado si es muy largo) */}
            <p className="text-xs text-slate-400 truncate">{user.email}</p>

            {/* Fila de metadatos rápidos: estado de verificación de correo + fecha de alta */}
            <div className="mt-2 flex items-center gap-3 text-[11px]">
              {/* Operador ternario: si `isEmailConfirmed` es true mostramos verde, si no ámbar */}
              {isEmailConfirmed ? (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 size={12} />
                  Correo verificado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <AlertCircle size={12} />
                  Verificación pendiente
                </span>
              )}
              {/* Punto separador visual entre verificación y fecha de registro */}
              <span className="text-slate-500">•</span>
              <span className="text-slate-400 flex items-center gap-1">
                <Clock size={11} /> Registro: {formattedDate}
              </span>
            </div>
          </div>
        </div>

        {/* DETALLE DEL ROL Y PRIVILEGIOS: explica en lenguaje claro qué puede hacer este usuario */}
        <div className="mb-4 p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/50">
          {/* Título de la sección mostrando el identificador del rol en mayúsculas */}
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1.5">
            <Key size={13} className="text-sky-400" />
            <span>Permisos asignados al rol ({role.toUpperCase()})</span>
          </div>

          {/* Descripción breve del rol proveniente de `roleConfig` */}
          <p className="text-xs text-slate-400 mb-2 leading-relaxed">
            {roleConfig.description}
          </p>

          {/* Lista de viñetas generada dinámicamente con `.map()` sobre el arreglo `privileges`.
              En React, cada elemento de una lista necesita una prop `key` única (aquí `index`
              es seguro porque esta lista de permisos es estática y no se reordena). */}
          <ul className="space-y-1 text-xs text-slate-300">
            {roleConfig.privileges.map((privilege, index) => (
              <li key={index} className="flex items-center gap-2">
                {/* Viñeta circular celeste hecha con un `<span>` de 6x6px */}
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                <span>{privilege}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* LOG DE SESIÓN / TRABAJADORES: caja con fuente monoespaciada (`font-mono`) tipo consola
            que muestra datos técnicos útiles para soporte y auditoría */}
        <div className="mb-5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] font-mono text-slate-400 space-y-1">
          {/* Cabecera del panel de log (volvemos a `font-sans` solo para este título) */}
          <div className="flex items-center gap-1.5 text-slate-300 font-sans font-semibold mb-1">
            <Activity size={12} className="text-emerald-400" />
            <span>Log de Sesión Activa</span>
          </div>

          {/* Fila 1: UUID único del usuario en Supabase.
              Como los UUID son largos, aplicamos `truncate max-w-[200px]` y ponemos `title={user.id}`
              para que al pasar el mouse encima el navegador muestre el ID completo en un tooltip. */}
          <div className="flex justify-between">
            <span className="text-slate-500">ID Usuario:</span>
            <span className="text-slate-300 truncate max-w-[200px]" title={user.id}>
              {user.id}
            </span>
          </div>

          {/* Fila 2: Hora formateada del último inicio de sesión */}
          <div className="flex justify-between">
            <span className="text-slate-500">Último Ingreso:</span>
            <span className="text-slate-300">{lastSignIn}</span>
          </div>

          {/* Fila 3: Indicador del proveedor de autenticación conectado */}
          <div className="flex justify-between">
            <span className="text-slate-500">Servicio Auth:</span>
            <span className="text-emerald-400">Supabase Cloud (Online)</span>
          </div>
        </div>

        {/* ACCIONES INFERIORES: botón rojo de cierre de sesión a la izquierda y "Aceptar" a la derecha */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800">
          {/* Botón destructivo suave (rojo/rosa) para cerrar sesión llamando a `handleSignOut` */}
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-300 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-800/60 hover:border-rose-700 transition-all cursor-pointer"
          >
            <LogOut size={14} />
            <span>Cerrar Sesión</span>
          </button>

          {/* Botón primario dorado para simplemente cerrar el modal manteniendo la sesión abierta */}
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold text-[#0B1A30] bg-[#E5A00D] hover:bg-amber-400 transition-all cursor-pointer shadow-md shadow-amber-500/20"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  );
}

// Exportación por defecto adicional para permitir tanto `import { UserProfileModal }`
// como `import UserProfileModal` según prefiera quien lo importe.
export default UserProfileModal;
