/*
 * ============================================================================
 * 🎬 EPISODIO: src/views/LoginView.jsx — LA PUERTA DE ACCESO ADMINISTRATIVO
 * ============================================================================
 * ¡Hola y bienvenido a este episodio sobre autenticación en React y Supabase!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * El Museo Virtual Wixárika es 100% abierto al público, pero el portal para
 * agregar/editar libros y administrar cuentas (`/admin`) es privado para el
 * personal de la biblioteca. `LoginView.jsx` es la pantalla de autenticación
 * que protege ese portal: permite iniciar sesión con correo y contraseña, o
 * solicitar un enlace de recuperación si alguien olvidó su contraseña.
 *
 * Nota importante de seguridad del proyecto: aquí NO existe botón de "Crear
 * cuenta" público. Las nuevas cuentas administrativas solo las da de alta otro
 * administrador desde la pestaña "Cuentas" dentro del panel.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Context API con custom hook (`useAuth`): cómo consumir `signIn` y
 *    `resetPassword` conectados a Supabase Auth sin acoplar esta vista al SDK
 *    directo de Supabase.
 * 2. Formularios controlados en React (`value` + `onChange`): React siempre
 *    tiene la "fuente única de verdad" de lo que el usuario escribe en correo
 *    y contraseña.
 * 3. Manejo de envío asíncrono (`async / await` + `try / catch / finally`) y
 *    `e.preventDefault()`: evita que el navegador recargue la página al enviar
 *    el `<form>`, muestra estado de carga (`loading`) y desactiva el botón para
 *    prevenir dobles envíos.
 * 4. Traducción amigable de errores técnicos: cómo detectar mensajes crudos de
 *    Supabase/red (`Failed to fetch`, `Email not confirmed`, `Invalid login
 *    credentials`) y mostrarle explicaciones claras en español al usuario.
 * 5. Máquina de dos modos (`'login'` | `'forgot'`) y UX de contraseñas:
 *    alternar entre `type="password"` y `type="text"` con un botón de "ojito"
 *    (`Eye` / `EyeOff`) usando `tabIndex={-1}` para no estorbar al tabular.
 * 6. React Fragments (`<>...</>`): agrupar varios elementos hermanos en JSX sin
 *    agregar un `<div>` innecesario al DOM.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Se renderiza en `src/App.jsx` cuando `viewMode === 'admin'` y
 *   `!isAuthenticated` (usuario sin sesión activa en Supabase).
 * - Cuando `signIn(email, password)` tiene éxito, `AuthContext`
 *   (`src/context/AuthContext.jsx`) actualiza el `user` global y `App.jsx`
 *   reemplaza automáticamente esta pantalla por `<AdminLayout>`.
 * - Usa el emblema `<BiblioLogo />` de `src/components/BiblioLogo.jsx`.
 * ============================================================================
 */

// Importamos React y el hook `useState` para controlar campos del formulario, modo y mensajes.
import React, { useState } from 'react';
// Hook personalizado que nos da acceso a las funciones de autenticación de Supabase.
import { useAuth } from '../context/AuthContext';
// Componente SVG del logotipo de BiblioVR.
import { BiblioLogo } from '../components/BiblioLogo';
// Íconos vectoriales de `lucide-react` para enriquecer campos, alertas y botones:
// - Mail / Lock: íconos dentro de los inputs de correo y contraseña.
// - ArrowRight: flecha en el botón de envío.
// - CheckCircle2 / AlertCircle: íconos para avisos de éxito y error.
// - ShieldCheck: escudo en la insignia "Acceso Administrativo Restringido".
// - Eye / EyeOff: íconos para mostrar u ocultar la contraseña escrita.
import {
  Mail,
  Lock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Eye,
  EyeOff
} from 'lucide-react';

/**
 * Vista de inicio de sesión y recuperación de contraseña para el portal administrativo.
 *
 * Props:
 * - `onBackToMuseum`: callback opcional que regresa al visitante a la pantalla de inicio del museo (`/`).
 */
export function LoginView({ onBackToMuseum }) {
  // Extraemos del contexto de autenticación las dos acciones que necesita esta pantalla:
  // - `signIn(email, password)`: valida credenciales en Supabase Auth.
  // - `resetPassword(email)`: envía un correo de restablecimiento de contraseña vía Supabase.
  const { signIn, resetPassword } = useAuth();

  // Solo iniciar sesión o recuperar contraseña: las cuentas nuevas las crea el administrador
  // desde el panel (pestaña "Cuentas").
  // `mode` actúa como interruptor entre los dos formularios posibles: `'login'` o `'forgot'`.
  const [mode, setMode] = useState('login'); // 'login' | 'forgot'
  // Estado controlado para el texto del campo "Correo Electrónico".
  const [email, setEmail] = useState('');
  // Estado controlado para el texto del campo "Contraseña".
  const [password, setPassword] = useState('');
  // Controla si la contraseña se muestra en texto plano (`true`) u oculta con puntos (`false`).
  const [showPassword, setShowPassword] = useState(false);

  // Bandera de carga: mientras es `true`, deshabilita el botón y cambia el texto a "Procesando...".
  const [loading, setLoading] = useState(false);
  // Mensaje de error visible en el banner rojo (cadena vacía = banner oculto).
  const [errorMsg, setErrorMsg] = useState('');
  // Mensaje de confirmación visible en el banner verde (ej. enlace de recuperación enviado).
  const [successMsg, setSuccessMsg] = useState('');

  // Manejador asíncrono (`async`) que se ejecuta cuando el usuario pulsa Enter o hace clic en enviar.
  const handleSubmit = async (e) => {
    // ¡Regla de oro en formularios de React! Evita el comportamiento nativo HTML de recargar toda la página.
    e.preventDefault();
    // Limpiamos mensajes previos de intentos anteriores antes de iniciar una nueva petición.
    setErrorMsg('');
    setSuccessMsg('');
    // Activamos el indicador de carga para dar retroalimentación visual inmediata y evitar clics duplicados.
    setLoading(true);

    // Bloque `try / catch / finally` para ejecutar llamadas asíncronas de red de forma segura:
    try {
      if (mode === 'login') {
        // Modo 1: iniciamos sesión esperando (`await`) la respuesta de Supabase.
        // Si tiene éxito, AuthContext detecta la sesión nueva y App.jsx cambia al panel admin.
        await signIn(email, password);
      } else if (mode === 'forgot') {
        // Modo 2: solicitamos el correo de recuperación y avisamos al usuario con el banner verde.
        await resetPassword(email);
        setSuccessMsg(
          'Enlace de recuperación enviado. Revisa tu bandeja de entrada o spam en Gmail.'
        );
      }
    } catch (err) {
      // Si Supabase o la red lanzan una excepción, leemos `err.message` de forma segura (`|| ''`)
      // y traducimos los errores técnicos más frecuentes a mensajes claros y accionables en español.
      const msg = err.message || '';
      if (msg.includes('Failed to fetch') || msg.includes('fetch') || msg.includes('NetworkError')) {
        // Error típico de conectividad, bloqueo de red o variables `.env` no recargadas en Vite.
        setErrorMsg(
          'No se pudo conectar con el servidor de Supabase (Failed to fetch). Puede deberse a que el servidor de desarrollo Vite necesita reiniciarse para recargar el archivo .env, a bloqueadores de red (Brave Shields/AdBlock) o a falta de conexión.'
        );
      } else if (msg.includes('Email not confirmed')) {
        // La cuenta existe pero el usuario todavía no confirmó el correo de verificación.
        setErrorMsg('Debes confirmar tu correo en Gmail antes de iniciar sesión.');
      } else if (msg.includes('Invalid login credentials')) {
        // Correo inexistente o contraseña incorrecta (por seguridad, no revelamos cuál de los dos falló).
        setErrorMsg('Correo o contraseña incorrectos.');
      } else {
        // Respaldo genérico: mostramos el mensaje original o uno por defecto si viniera vacío.
        setErrorMsg(msg || 'Error al conectar con el servicio de autenticación.');
      }
    } finally {
      // El bloque `finally` corre SIEMPRE (haya habido éxito o error), garantizando que el botón
      // nunca se quede atascado en estado "Procesando...".
      setLoading(false);
    }
  };

  // Retornamos el árbol JSX de la pantalla completa de acceso:
  // - `min-h-screen w-full flex items-center justify-center`: centra la tarjeta horizontal y verticalmente.
  // - `bg-[#0B1A30]`: azul marino institucional de fondo.
  // - `relative overflow-hidden`: contiene los círculos de luz ambiental decorativos sin generar scroll.
  // - `select-none`: evita seleccionar etiquetas decorativas al hacer clic rápido.
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#0B1A30] relative overflow-hidden select-none">
      {/* Círculos de luz ambiental decorativos.
          `blur-3xl` difumina el color como un resplandor suave y `pointer-events-none` asegura
          que nunca interfieran con los clics del usuario. */}
      <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-[#E5A00D]/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-[#4A0E0E]/20 blur-3xl pointer-events-none" />

      {/* Tarjeta Central de Autenticación (`max-w-md` = ancho cómodo para formularios, `z-10` sobre los brillos) */}
      <div className="relative w-full max-w-md bg-[#0F223D] border border-slate-700/60 rounded-2xl p-8 shadow-2xl text-slate-100 z-10">
        {/* Barra superior dorada decorativa anclada al borde superior redondeado de la tarjeta */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#E5A00D] rounded-t-2xl" />

        {/* Logotipo y Título de Marca */}
        <div className="flex flex-col items-center text-center mb-6">
          {/* Marco oscuro sutil para resaltar el logotipo SVG de BiblioVR */}
          <div className="mb-2 p-2 rounded-2xl bg-[#0B1A30] border border-[#E5A00D]/30 shadow-md">
            <BiblioLogo size={42} />
          </div>
          {/* Insignia dorada tipo "pill" que deja claro que esta zona es solo para personal autorizado */}
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#E5A00D] text-[#0B1A30] border border-amber-400 shadow-sm shadow-amber-500/20 mb-2">
            <ShieldCheck size={12} className="text-[#0B1A30]" />
            <span>Acceso Administrativo Restringido</span>
          </span>
          {/* Nombre del portal combinando blanco y acento dorado */}
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            BiblioVR <span className="text-[#E5A00D]">Admin</span>
          </h1>
          {/* Subtítulo institucional de la sede */}
          <p className="text-xs text-slate-400 mt-1">
            Biblioteca Pública Profesor Solón Argüello · Tepic, Nayarit
          </p>
        </div>

        {/* Fragmento de React (`<>...</>`): agrupa avisos, formulario y enlaces de navegación sin añadir nodos extra al DOM */}
        <>
            {/* AVISOS DE ERROR O ÉXITO */}
            {/* Renderizado condicional: si `errorMsg` tiene texto, mostramos el recuadro de alerta en tono rojo/rosa */}
            {errorMsg && (
              <div className="p-3.5 mb-4 text-xs text-rose-300 bg-rose-950/80 border border-rose-800/80 rounded-xl space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 text-rose-400 mt-0.5" />
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
              </div>
            )}
            {/* Renderizado condicional: si `successMsg` tiene texto, mostramos el recuadro de confirmación en tono verde esmeralda */}
            {successMsg && (
              <div className="flex items-center gap-2 p-3 mb-4 text-xs text-emerald-300 bg-emerald-950/70 border border-emerald-800/80 rounded-xl">
                <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* FORMULARIO: conectado al evento `onSubmit={handleSubmit}` para soportar tanto clic como tecla Enter */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Campo 1: Correo Electrónico (visible tanto en modo 'login' como en modo 'forgot') */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Correo Electrónico
                </label>
                {/* Contenedor `relative` para posicionar el ícono de sobre (`Mail`) dentro del input a la izquierda */}
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-3 text-slate-400" />
                  {/* Input controlado de React:
                      - `type="email"` + `required`: activan validación nativa del navegador antes del envío.
                      - `value={email}` y `onChange={(e) => setEmail(e.target.value)}`: sincronizan cada tecla con el estado.
                      - `pl-10`: deja espacio a la izquierda para que el texto no se encime con el ícono `Mail`. */}
                  <input
                    type="email"
                    required
                    placeholder="usuario@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-[#0B1A30] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#E5A00D] transition-colors"
                  />
                </div>
              </div>

              {/* Campo 2: Contraseña.
                  Solo se renderiza cuando NO estamos en modo recuperación (`mode !== 'forgot'`). */}
              {mode !== 'forgot' && (
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Contraseña
                    </label>
                    {/* Botón secundario para cambiar al modo recuperación ('forgot') y limpiar avisos previos.
                        Nota clave: lleva `type="button"` para que NO dispare el `onSubmit` del formulario. */}
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setErrorMsg('');
                          setSuccessMsg('');
                        }}
                        className="text-xs text-[#E5A00D] hover:underline"
                      >
                        ¿Olvidaste tu contraseña?
                      </button>
                    )}
                  </div>
                  {/* Input de contraseña con ícono de candado a la izquierda y botón "mostrar/ocultar" a la derecha */}
                  <div className="relative">
                    <Lock size={16} className="absolute left-3.5 top-3 text-slate-400" />
                    {/* Truco UX clásico: el atributo `type` cambia dinámicamente entre `'text'` y `'password'`
                        según el booleano `showPassword`. `pl-10 pr-10` deja espacio para ambos íconos laterales. */}
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Mínimo 6 caracteres"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2.5 bg-[#0B1A30] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#E5A00D] transition-colors"
                    />
                    {/* Botón del "ojito" para invertir `showPassword`:
                        - `type="button"`: evita enviar el formulario al hacer clic.
                        - `tabIndex={-1}`: lo saca del orden de la tecla Tab para pasar directo al botón de ingresar. */}
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-white"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              )}

              {/* Botón de Envío principal (`type="submit"`).
                  `disabled={loading}` bloquea el botón mientras se espera respuesta de Supabase
                  y `disabled:opacity-50` atenúa su aspecto visual para indicar que está trabajando. */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 px-4 flex items-center justify-center gap-2 font-bold text-[#0B1A30] bg-[#E5A00D] hover:bg-amber-400 rounded-xl shadow-lg shadow-amber-500/20 disabled:opacity-50 transition-all cursor-pointer text-xs uppercase tracking-wider"
              >
                {/* Ternario anidado para elegir el texto exacto del botón según `loading` y `mode` */}
                <span>
                  {loading
                    ? 'Procesando...'
                    : mode === 'login'
                    ? 'Ingresar al Sistema'
                    : 'Enviar Enlace de Recuperación'}
                </span>
                {/* Ocultamos la flecha mientras está cargando para que el botón luzca más limpio */}
                {!loading && <ArrowRight size={15} />}
              </button>
            </form>

            {/* Botón Volver de 'forgot': permite regresar al formulario de login sin recargar la página */}
            {mode === 'forgot' && (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className="text-xs text-slate-400 hover:text-white underline"
                >
                  ← Volver a Iniciar Sesión
                </button>
              </div>
            )}

            {/* Regreso a la pantalla de inicio del museo.
                Solo renderizamos el botón si el padre pasó el callback `onBackToMuseum`. */}
            <div className="mt-6 pt-4 border-t border-slate-800 flex flex-col items-center gap-2 text-center">
              {onBackToMuseum && (
                <button
                  type="button"
                  onClick={onBackToMuseum}
                  className="text-xs text-slate-400 hover:text-[#38bdf8] transition-colors underline cursor-pointer"
                >
                  ← Volver al inicio del museo
                </button>
              )}
            </div>
        </>
      </div>
    </div>
  );
}

// Exportación por defecto adicional para permitir `import LoginView from './views/LoginView'`.
export default LoginView;
