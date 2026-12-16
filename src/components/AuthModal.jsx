/*
 * ============================================================================
 * EPISODIO: VENTANA MODAL DE AUTENTICACIÓN (LOGIN, REGISTRO Y RECUPERACIÓN)
 * Archivo: src/components/AuthModal.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos! En este episodio vamos a estudiar paso a paso cómo se
 * construye una ventana modal completa de autenticación en React, conectada a
 * Supabase a través de nuestro contexto global `AuthContext`.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * En el Museo Virtual Wixárika cualquier visitante puede recorrer las salas 3D
 * sin iniciar sesión. Sin embargo, cuando el personal de la biblioteca o un
 * administrador quiere acceder al Panel de Control General, necesita una forma
 * rápida de identificarse sin perder lo que estaba viendo en pantalla.
 * Este componente renderiza un modal superpuesto que maneja cuatro "pantallas"
 * internas sin necesidad de cambiar de ruta:
 *   1. `login`      -> Iniciar sesión con correo y contraseña.
 *   2. `register`   -> Crear una cuenta nueva (con nombre completo).
 *   3. `forgot`     -> Pedir un enlace para restablecer contraseña olvidada.
 *   4. `email-sent` -> Confirmación visual tras registrarse para revisar Gmail.
 *
 * CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * 1. Props en React (`isOpen`, `onClose`): cómo el componente padre controla
 *    cuándo se abre y cuándo se cierra el modal.
 * 2. Retorno temprano ("early return"): `if (!isOpen) return null;` para no
 *    dibujar nada en el DOM cuando el modal está cerrado.
 * 3. Estado local con `useState`: manejar el modo actual, los valores de los
 *    campos del formulario (inputs controlados), la carga y los mensajes.
 * 4. Formularios en React: `onSubmit`, `e.preventDefault()`, inputs controlados
 *    (`value` + `onChange`) y diferencia entre `type="submit"` y `type="button"`.
 * 5. Programación asíncrona con `async` / `await` y manejo de errores con
 *    `try` / `catch` / `finally`, traduciendo errores técnicos de Supabase a
 *    mensajes claros en español para el usuario final.
 * 6. Propagación de eventos (`e.stopPropagation()`): cerrar el modal al hacer
 *    clic fuera de la tarjeta, pero NO cuando haces clic dentro de ella.
 * 7. Renderizado condicional en JSX: operador ternario (`? :`), cortocircuito
 *    lógico (`&&`) y React Fragments (`<>...</>`).
 * 8. Tailwind CSS + `lucide-react`: diseño moderno con fondo translúcido
 *    (`backdrop-blur-md`), gradientes e íconos vectoriales ligeros.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Consume el custom hook `useAuth()` de `../context/AuthContext` para usar
 *   las acciones `signIn`, `signUp` y `resetPassword` conectadas a Supabase.
 * - Es renderizado desde `src/components/UIOverlay.jsx` (la interfaz superpuesta
 *   sobre la escena 3D del museo), que le pasa `isOpen={authOpen}` y
 *   `onClose={() => setAuthOpen(false)}`.
 * ============================================================================
 */

// Importamos React y el hook `useState`, que nos permite guardar valores que
// cambian con la interacción del usuario (texto escrito, modo activo, errores)
// y hacen que React vuelva a pintar la pantalla automáticamente al actualizarse.
import React, { useState } from 'react';

// Importamos nuestro hook personalizado `useAuth` desde el contexto de autenticación.
// Gracias a este hook podemos llamar a Supabase sin importar directamente el SDK aquí.
import { useAuth } from '../context/AuthContext';

// Importamos íconos vectoriales (SVG) desde la librería `lucide-react`.
// Cada nombre representa un ícono listo para usar como componente JSX:
// - `Mail`: sobre de correo | `Lock`: candado de contraseña | `User`: silueta de persona
// - `Sparkles`: destellos decorativos | `CheckCircle2`: palomita de éxito
// - `AlertCircle`: signo de advertencia/error | `ArrowRight`: flecha de avanzar | `X`: cerrar
import { Mail, Lock, User, Sparkles, CheckCircle2, AlertCircle, ArrowRight, X } from 'lucide-react';

// ----------------------------------------------------------------------------
// COMPONENTE PRINCIPAL: `AuthModal`
// ----------------------------------------------------------------------------
// Exportación nombrada (`export function AuthModal`): permite importarlo como
// `import { AuthModal } from './AuthModal'`.
// Recibe dos props desestructuradas entre llaves `{ isOpen, onClose }`:
// - `isOpen` (boolean): indica si el modal debe mostrarse (`true`) u ocultarse (`false`).
// - `onClose` (function): función que el padre nos pasa para avisarle que queremos cerrar el modal.
export function AuthModal({ isOpen, onClose }) {
  // Extraemos del contexto global de autenticación únicamente las 3 funciones
  // que necesita este formulario para comunicarse con Supabase Auth:
  // - `signIn`: iniciar sesión con correo y contraseña.
  // - `signUp`: registrar un usuario nuevo.
  // - `resetPassword`: enviar correo de recuperación de contraseña.
  const { signIn, signUp, resetPassword } = useAuth();

  // --------------------------------------------------------------------------
  // ESTADOS LOCALES DEL FORMULARIO (`useState`)
  // --------------------------------------------------------------------------
  // `mode`: controla cuál de las 4 vistas internas del modal estamos mostrando.
  // Arranca siempre en `'login'`, y puede cambiar entre:
  // 'login' | 'register' | 'forgot' | 'email-sent'.
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot' | 'email-sent'

  // `email`: guarda en tiempo real el texto que el usuario escribe en el campo de correo.
  const [email, setEmail] = useState('');

  // `password`: guarda en tiempo real la contraseña escrita en el campo de clave.
  const [password, setPassword] = useState('');

  // `fullName`: guarda el nombre completo (solo se usa cuando `mode === 'register'`).
  const [fullName, setFullName] = useState('');

  // `loading`: bandera booleana (`true` mientras esperamos respuesta de Supabase).
  // Sirve para deshabilitar el botón y evitar que el usuario haga doble envío.
  const [loading, setLoading] = useState(false);

  // `errorMsg`: almacena un mensaje de error legible si algo falla; si es `''`, no se muestra alerta.
  const [errorMsg, setErrorMsg] = useState('');

  // `successMsg`: almacena un mensaje de confirmación en verde (por ejemplo al enviar recuperación).
  const [successMsg, setSuccessMsg] = useState('');

  // --------------------------------------------------------------------------
  // RETORNO TEMPRANO (EARLY RETURN)
  // --------------------------------------------------------------------------
  // Si `isOpen` es falso, devolvemos `null`. En React, devolver `null` significa
  // "no renderices nada en el HTML". Así ahorramos recursos y evitamos que el modal
  // invisible bloquee clics sobre la escena 3D del museo.
  if (!isOpen) return null;

  // --------------------------------------------------------------------------
  // MANEJADOR DE ENVÍO DEL FORMULARIO (`handleSubmit`)
  // --------------------------------------------------------------------------
  // Esta función es `async` porque dentro usaremos `await` para esperar las
  // peticiones de red hacia Supabase sin congelar el navegador.
  const handleSubmit = async (e) => {
    // ¡Paso fundamental en React! Por defecto, al enviar un `<form>` HTML, el
    // navegador recarga toda la página. `e.preventDefault()` cancela ese comportamiento
    // para que podamos manejar el envío con JavaScript sin perder la escena 3D.
    e.preventDefault();

    // Limpiamos cualquier alerta anterior (roja o verde) antes de intentar de nuevo.
    setErrorMsg('');
    setSuccessMsg('');

    // Activamos el estado de carga para mostrar "Procesando..." y bloquear el botón.
    setLoading(true);

    // El bloque `try / catch / finally` protege la llamada de red:
    // - `try`: intenta ejecutar la operación principal.
    // - `catch`: se ejecuta solo si ocurre un error lanzado por `signIn`, `signUp` o `resetPassword`.
    // - `finally`: se ejecuta SIEMPRE al terminar (haya éxito o error).
    try {
      // Según el modo activo en el modal, ejecutamos la acción correspondiente:
      if (mode === 'login') {
        // Caso 1: Inicio de sesión. Esperamos a que Supabase valide correo y contraseña.
        await signIn(email, password);
        // Si no lanzó error, el inicio de sesión fue exitoso y cerramos el modal llamando a `onClose()`.
        onClose();
      } else if (mode === 'register') {
        // Caso 2: Registro de cuenta nueva enviando correo, contraseña y nombre completo.
        await signUp(email, password, fullName);
        // Cambiamos la pantalla interna a `'email-sent'` para indicarle al usuario que revise Gmail.
        setMode('email-sent');
      } else if (mode === 'forgot') {
        // Caso 3: Recuperación de contraseña. Pedimos a Supabase enviar el correo de restablecimiento.
        await resetPassword(email);
        // Mostramos una alerta verde informando que el enlace ya fue enviado.
        setSuccessMsg(
          'Enlace de recuperación enviado. Revisa tu bandeja de entrada o spam en Gmail.'
        );
      }
    } catch (err) {
      // Si Supabase o la red fallaron, extraemos el texto del error (o cadena vacía si no trae `.message`).
      const msg = err.message || '';

      // Traducimos los mensajes técnicos en inglés más comunes de Supabase/fetch
      // a explicaciones amigables en español pensadas para los usuarios de la biblioteca:
      if (msg.includes('Failed to fetch') || msg.includes('fetch') || msg.includes('NetworkError')) {
        // Error típico cuando no hay internet, hay firewall o bloqueador de red.
        setErrorMsg('No se pudo conectar con el servidor de Supabase (Failed to fetch). Comprueba tu conexión a internet o bloqueadores de red.');
      } else if (msg.includes('Email not confirmed')) {
        // El usuario creó su cuenta pero aún no hace clic en el enlace que llegó a su correo.
        setErrorMsg('Debes confirmar tu correo en Gmail antes de iniciar sesión.');
      } else if (msg.includes('Invalid login credentials')) {
        // Correo inexistente o contraseña equivocada.
        setErrorMsg('Correo o contraseña incorrectos.');
      } else if (msg.includes('User already registered')) {
        // Al intentar registrarse con un correo que ya existe en la base de datos.
        setErrorMsg('Este correo ya está registrado. Intenta iniciar sesión.');
      } else {
        // Plan B ("fallback"): si llega otro error distinto, mostramos su mensaje original o uno genérico.
        setErrorMsg(msg || 'Ocurrió un error inesperado al procesar la solicitud.');
      }
    } finally {
      // Pase lo que pase (éxito o error), apagamos el estado de carga para reactivar el botón.
      setLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // RENDERIZADO DE LA INTERFAZ (JSX)
  // --------------------------------------------------------------------------
  return (
    // Capa de fondo oscuro ("backdrop" o telón) que cubre el 100% de la ventana:
    // - `fixed inset-0`: se fija a los 4 bordes de la pantalla (top/right/bottom/left en 0).
    // - `z-[99999]`: capa altísima para quedar encima del lienzo 3D y cualquier botón del HUD.
    // - `flex items-center justify-center`: centra la tarjeta del modal horizontal y verticalmente.
    // - `bg-black/80 backdrop-blur-md`: oscurece y desenfoca el museo de fondo.
    // - `onClick={onClose}`: si el usuario hace clic fuera de la tarjeta, el modal se cierra.
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      {/* Tarjeta principal del modal:
          - `max-w-md w-full`: ocupa el ancho disponible en móvil pero nunca excede ~448px en escritorio.
          - `overflow-hidden rounded-2xl`: esquinas redondeadas que recortan la barra dorada superior.
          - `onClick={(e) => e.stopPropagation()}`: ¡truco clave del DOM! Detiene el "bubbling"
            (burbujeo de eventos) para que un clic DENTRO de la tarjeta no suba al fondo oscuro
            y cierre accidentalmente el modal. */}
      <div
        className="relative w-full max-w-md p-7 overflow-hidden rounded-2xl bg-slate-900/95 border border-sky-500/30 shadow-2xl shadow-sky-500/10 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra superior dorada decorativa (color institucional `#E5A00D` de BiblioVR) */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-[#E5A00D]" />

        {/* Botón de cierre ("X") en la esquina superior derecha.
            `aria-label="Cerrar"` mejora la accesibilidad para lectores de pantalla, ya que
            el botón solo muestra un ícono sin texto visible. */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          aria-label="Cerrar"
        >
          {/* Ícono de cruz de 18px proveniente de `lucide-react` */}
          <X size={18} />
        </button>

        {/* RENDERIZADO CONDICIONAL PRINCIPAL (OPERADOR TERNARIO `? :`):
            Si `mode === 'email-sent'`, mostramos únicamente la pantalla de confirmación de correo.
            En cualquier otro modo (`'login'`, `'register'`, `'forgot'`), mostramos el formulario. */}
        {/* PANTALLA: CORREO ENVIADO */}
        {mode === 'email-sent' ? (
          // Contenedor centrado con espacio vertical (`space-y-4`) entre cada bloque
          <div className="text-center py-4 space-y-4">
            {/* Círculo verde esmeralda con ícono de palomita grande (36px) */}
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400">
              <CheckCircle2 size={36} />
            </div>

            {/* Título principal de la pantalla de confirmación */}
            <h3 className="text-xl font-bold text-[#E5A00D]">¡Confirma tu cuenta!</h3>

            {/* Párrafo que inserta dinámicamente el estado `{email}` para que el usuario
                verifique que escribió bien su dirección de correo */}
            <p className="text-xs text-slate-300 leading-relaxed">
              Hemos enviado un enlace de confirmación a: <br />
              <strong className="text-amber-300 text-sm font-semibold">{email}</strong>
            </p>

            {/* Recuadro con instrucciones numeradas (`<ol className="list-decimal">`) paso a paso */}
            <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-slate-400 text-left space-y-1">
              <strong className="text-slate-200">Pasos para activar tu acceso:</strong>
              <ol className="list-decimal ml-4 space-y-0.5">
                <li>Abre tu bandeja de entrada de <strong>Gmail</strong>.</li>
                <li>Busca el correo de confirmación de BiblioVR.</li>
                <li>Haz clic en el enlace para activar tu cuenta.</li>
              </ol>
            </div>

            {/* Botón dorado para regresar a la vista de inicio de sesión una vez visto el aviso.
                Al hacer clic cambia `mode` a `'login'` y limpia cualquier `errorMsg` previo. */}
            <button
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className="w-full py-2.5 px-4 font-bold text-[#0B1A30] bg-[#E5A00D] hover:bg-amber-400 rounded-xl transition-all cursor-pointer"
            >
              Ir a Iniciar Sesión
            </button>
          </div>
        ) : (
          // Usamos un React Fragment (`<>...</>`) para agrupar el encabezado, alertas,
          // formulario y pie sin agregar un `<div>` innecesario al árbol HTML.
          <>
            {/* ENCABEZADO DEL FORMULARIO: cambia su título y subtítulo según `mode` */}
            <div className="text-center mb-5">
              {/* Etiqueta ("badge" o píldora) superior identificando el módulo administrativo */}
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 mb-2 text-xs font-semibold text-[#E5A00D] bg-[#E5A00D]/10 border border-[#E5A00D]/20 rounded-full">
                <Sparkles size={12} />
                <span>BiblioVR Admin</span>
              </div>

              {/* Título dinámico usando cortocircuito lógico `&&`: solo se pinta el texto
                  cuya condición coincide con el `mode` actual */}
              <h2 className="text-xl font-bold text-white">
                {mode === 'login' && 'Iniciar Sesión'}
                {mode === 'register' && 'Crear Cuenta'}
                {mode === 'forgot' && 'Recuperar Contraseña'}
              </h2>

              {/* Subtítulo explicativo corto adaptado al modo activo */}
              <p className="text-xs text-slate-400 mt-1">
                {mode === 'login' && 'Ingresa para acceder al Panel de Control General'}
                {mode === 'register' && 'Regístrate para recibir tu correo de confirmación'}
                {mode === 'forgot' && 'Ingresa tu correo para recibir las instrucciones'}
              </p>
            </div>

            {/* ALERTAS DE ESTADO (ERROR Y ÉXITO) */}
            {/* Si `errorMsg` tiene texto (es "truthy"), mostramos una caja roja con ícono de alerta */}
            {errorMsg && (
              <div className="flex items-center gap-2 p-2.5 mb-3 text-xs text-rose-300 bg-rose-950/60 border border-rose-800/60 rounded-xl">
                {/* `shrink-0` evita que el ícono se aplaste si el mensaje de error ocupa varias líneas */}
                <AlertCircle size={14} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Si `successMsg` tiene texto, mostramos una caja verde de confirmación */}
            {successMsg && (
              <div className="flex items-center gap-2 p-2.5 mb-3 text-xs text-emerald-300 bg-emerald-950/60 border border-emerald-800/60 rounded-xl">
                <CheckCircle2 size={14} className="shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* FORMULARIO PRINCIPAL: al pulsar Enter o el botón submit ejecuta `handleSubmit` */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* CAMPO 1 (CONDICIONAL): Nombre Completo.
                  Solo se renderiza cuando `mode === 'register'`. */}
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nombre Completo</label>
                  {/* Contenedor `relative` para posicionar el ícono `<User>` de forma absoluta adentro */}
                  <div className="relative">
                    <User size={15} className="absolute left-3 top-3 text-slate-500" />
                    {/* Input controlado en React:
                        - `value={fullName}`: el valor siempre viene del estado de React.
                        - `onChange={(e) => setFullName(e.target.value)}`: cada tecla presionada actualiza el estado.
                        - `required`: validación nativa HTML5 (no deja enviar vacío).
                        - `pl-9`: deja espacio a la izquierda para que el texto no tape el ícono. */}
                    <input
                      type="text"
                      required
                      placeholder="Ej. Mateo Morales"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-800/90 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400 transition-colors"
                    />
                  </div>
                </div>
              )}

              {/* CAMPO 2 (SIEMPRE VISIBLE): Correo Electrónico.
                  Se necesita tanto para entrar, registrarse o recuperar contraseña. */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Correo Electrónico (Gmail)</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3 top-3 text-slate-500" />
                  {/* `type="email"` hace que el navegador valide automáticamente que tenga formato de correo (@) */}
                  <input
                    type="email"
                    required
                    placeholder="usuario@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-800/90 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400 transition-colors"
                  />
                </div>
              </div>

              {/* CAMPO 3 (CONDICIONAL): Contraseña.
                  Se muestra en `'login'` y `'register'`, pero se oculta en `'forgot'`
                  porque para recuperar contraseña solo hace falta el correo. */}
              {mode !== 'forgot' && (
                <div>
                  {/* Fila superior del campo: etiqueta a la izquierda y enlace "¿La olvidaste?" a la derecha */}
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-medium text-slate-300">Contraseña</label>
                    {/* El botón de recuperación solo aparece cuando estamos en modo `'login'` */}
                    {mode === 'login' && (
                      // ¡Detalle de experto en HTML! Ponemos `type="button"` explícitamente.
                      // Si no se pone, dentro de un `<form>` un botón asume `type="submit"`
                      // y enviaría el formulario en lugar de cambiar al modo `'forgot'`.
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setErrorMsg('');
                          setSuccessMsg('');
                        }}
                        className="text-xs text-sky-400 hover:underline"
                      >
                        ¿La olvidaste?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3 top-3 text-slate-500" />
                    {/* `type="password"` oculta los caracteres escritos con puntos/asteriscos */}
                    <input
                      type="password"
                      required
                      placeholder="Mínimo 6 caracteres"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-800/90 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400 transition-colors"
                    />
                  </div>
                </div>
              )}

              {/* BOTÓN PRINCIPAL DE ENVÍO:
                  - `type="submit"` dispara el `onSubmit={handleSubmit}` del `<form>`.
                  - `disabled={loading}` lo bloquea mientras Supabase responde, y la clase
                    `disabled:opacity-50` lo atenúa visualmente para dar feedback al usuario. */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 flex items-center justify-center gap-2 font-bold text-slate-950 bg-gradient-to-r from-sky-400 to-sky-500 hover:from-sky-300 hover:to-sky-400 rounded-xl shadow-lg shadow-sky-500/20 disabled:opacity-50 transition-all cursor-pointer text-xs uppercase tracking-wide"
              >
                {/* Texto dinámico decidido mediante operadores ternarios encadenados:
                    si está cargando -> 'Procesando...', si no depende de `mode` */}
                <span>
                  {loading
                    ? 'Procesando...'
                    : mode === 'login'
                    ? 'Entrar'
                    : mode === 'register'
                    ? 'Registrarme'
                    : 'Enviar Enlace'}
                </span>
                {/* Mostramos la flecha hacia la derecha únicamente cuando NO está cargando */}
                {!loading && <ArrowRight size={14} />}
              </button>
            </form>

            {/* PIE DEL MODAL:
                Sin registro público: las cuentas las crea el administrador desde el panel.
                Por eso, cuando el usuario está en `'login'` no hay enlace a registro, pero
                si entró a `'forgot'` o `'register'` le damos un botón para regresar a `'login'`. */}
            {mode !== 'login' && (
              <div className="mt-4 pt-3 text-center border-t border-slate-800 text-xs text-slate-400">
                <button
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                  }}
                  className="text-sky-400 font-semibold hover:underline"
                >
                  Volver a iniciar sesión
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// Exportación por defecto (`export default AuthModal`): además de la exportación nombrada
// de arriba, permite importar el componente sin llaves (`import AuthModal from './AuthModal'`).
export default AuthModal;
