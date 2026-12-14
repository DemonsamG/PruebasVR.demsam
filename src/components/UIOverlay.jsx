/*
 * ============================================================================
 * 🎬 EPISODIO: src/components/UIOverlay.jsx — EL PANEL FLOTANTE (HUD 2D/VR)
 * ============================================================================
 * ¡Hola y bienvenido a este tutorial código por código!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR / MUSEO VIRTUAL WIXÁRIKA?
 * Cuando construyes una experiencia 3D en el navegador con React Three Fiber,
 * el lienzo 3D (<Canvas>) ocupa toda la pantalla, pero los usuarios necesitan
 * botones 2D flotantes por encima para controlar la escena (pausar, cambiar
 * cámara, cambiar la iluminación, iniciar sesión o activar el modo visor VR).
 * A esa capa de interfaz flotante se le conoce como "HUD" (Heads-Up Display)
 * o "UIOverlay".
 *
 * En la historia evolutiva de este repositorio (BiblioVR / Museo Virtual
 * Wixárika), este componente nació como el panel de control del prototipo 3D
 * original ("Bocho 3D") y comparte con el museo el sistema de autenticación
 * de usuarios de biblioteca (Admin / Bibliotecario / Lector), los modales de
 * acceso y perfil, los efectos de sonido sintetizados y los estilos tipo
 * cristal esmerilado ("glassmorphism") definidos en `src/index.css`.
 *
 * ¿QUÉ CONCEPTOS CLAVE DE REACT, WEBXR Y CSS VAS A APRENDER AQUÍ?
 * 1. Props y "lifting state up" (elevar el estado): `UIOverlay` NO es dueño
 *    del estado de la escena 3D (velocidad, cámara, luces, VR); los recibe
 *    como props junto con sus funciones `set...` para modificar el estado del
 *    componente padre.
 * 2. Estado local con `useState`: cómo controlar cosas que solo importan a
 *    esta capa visual (si el menú lateral está desplegado o si algún modal
 *    está abierto).
 * 3. Context API (`useAuth`): cómo leer el usuario autenticado de Supabase y
 *    su perfil sin pasar props manualmente por muchos niveles.
 * 4. Renderizado condicional en JSX: operadores `&&` y ternarios `? :` para
 *    adaptar la interfaz entre modo normal 2D y modo visor VR estereoscópico.
 * 5. Renderizado de listas con `.map()` y la prop obligatoria `key`, además
 *    del patrón de pasar componentes de iconos como datos (`const Icon = item.icon`).
 * 6. Posicionamiento CSS `position: 'fixed'`, capas `zIndex`, CSS Grid,
 *    Flexbox, unidad móvil `100dvh` y clases reutilizables (`glass-panel`,
 *    `glass-btn`, `vr-center-divider`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Consume `useAuth` de `src/context/AuthContext.jsx` para saber quién inició
 *   sesión y qué rol tiene en la biblioteca.
 * - Monta `<AuthModal />` (`src/components/AuthModal.jsx`) para login/registro
 *   y `<UserProfileModal />` (`src/components/UserProfileModal.jsx`) para ver
 *   o cerrar la sesión del perfil.
 * - Reproduce efectos de sonido (clic y hover) usando `SoundFX` desde
 *   `src/utils/sound.js` (que re-exporta `src/services/audioService.js`).
 * - Usa las clases visuales `.glass-panel`, `.glass-btn`, `.glass-btn.active`
 *   y `.vr-center-divider` definidas en `src/index.css`.
 * ============================================================================
 */

// --- IMPORTACIONES DE REACT ---
// Importamos React y el hook `useState`, que nos permite crear variables de
// estado locales dentro de un componente funcional. Cada vez que llamamos a la
// función actualizadora (ej. `setMenuOpen(false)`), React vuelve a renderizar
// este componente para reflejar el cambio en pantalla.
import React, { useState } from 'react';

// --- IMPORTACIONES DE ICONOS VECTORIALES (LUCIDE-REACT) ---
// `lucide-react` provee iconos SVG ligeros como componentes de React.
// A cualquiera de ellos le puedes pasar props como `size={16}` o `color="#38bdf8"`.
import {
  Play,         // Triángulo de "Reproducir / Reanudar" el recorrido del auto
  Pause,        // Dos barras verticales de "Pausar" el recorrido
  RotateCcw,    // Flecha circular antihoraria para "Reiniciar" desde el inicio
  Eye,          // Ojo para los botones de "Puntos de Vista" fijos
  Camera,       // Cámara para activar o desactivar el modo seguimiento
  Sun,          // Sol para la iluminación de "Día"
  Moon,         // Luna para la iluminación de "Noche"
  Sunset,       // Atardecer para la iluminación de "Tarde"
  Glasses,      // Lentes/visor VR para el botón de Google Cardboard / Modo VR
  ChevronDown,  // Flecha hacia abajo (indica que el panel está colapsado)
  ChevronUp,    // Flecha hacia arriba (indica que el panel se puede plegar)
  Gauge,        // Velocímetro para el selector de velocidad (0.5x, 1x, 2x)
  Compass,      // Brújula decorativa en la cabecera del Panel de Control
  Crosshair,    // Mira/retícula para el botón "Recentrar Vista" en modo VR
  LogIn,        // Puerta con flecha para el botón "Iniciar Sesión / Registro"
  ShieldCheck,  // Escudo con palomita: insignia visual del rol Administrador
  BookOpen,     // Libro abierto: insignia visual del rol Bibliotecario
  User          // Silueta de usuario: insignia visual del rol Lector
} from 'lucide-react';

// --- IMPORTACIONES INTERNAS DEL PROYECTO ---
// `useAuth` es un custom hook que lee el contexto global de Supabase Auth
// (usuario actual, perfil en base de datos, funciones de login/logout).
import { useAuth } from '../context/AuthContext';
// Modal emergente con el formulario para iniciar sesión o crear cuenta nueva.
import { AuthModal } from './AuthModal';
// Modal emergente donde el usuario autenticado consulta sus datos y cierra sesión.
import { UserProfileModal } from './UserProfileModal';
// Utilidad de audio Web Audio API que sintetiza clics y sonidos suaves de UI.
import { SoundFX } from '../utils/sound.js';

// --- DEFINICIÓN DEL COMPONENTE PRINCIPAL: UIOverlay ---
// Exportamos la función con `export function` (exportación nombrada).
// Recibimos un solo objeto de props y aplicamos "desestructuración" entre llaves
// `{ ... }` para usar cada propiedad directamente por su nombre:
export function UIOverlay({
  isPlaying,       // (boolean) ¿El recorrido 3D está reproduciéndose o en pausa?
  setIsPlaying,    // (function) Cambia `isPlaying` en el componente padre
  speed,           // (number) Multiplicador actual de velocidad (0.5, 1.0 o 2.0)
  setSpeed,        // (function) Actualiza la velocidad del recorrido
  followActive,    // (boolean) ¿La cámara está siguiendo automáticamente al auto?
  setFollowActive, // (function) Activa o desactiva el seguimiento de cámara
  followType,      // (string) Ángulo de seguimiento: 'chase' | 'side' | 'roof'
  setFollowType,   // (function) Cambia el ángulo de seguimiento
  fixedView,       // (string) Vista fija elegida: 'origin' | 'center' | 'aerial'
  setFixedView,    // (function) Cambia a uno de los puntos de vista fijos
  lightMode,       // (string) Ambiente de luz actual: 'day' | 'sunset' | 'night'
  setLightMode,    // (function) Cambia la iluminación de la escena 3D
  vrMode,          // (boolean) ¿Está activo el modo visor VR estereoscópico?
  toggleVRMode,    // (function) Alterna la entrada y salida del modo VR
  onRestart,       // (function) Callback para reiniciar el recorrido al origen
  onRecenter       // (function) Callback para recentrar la cámara/orientación en VR
}) {
  // --- ESTADOS LOCALES DE LA INTERFAZ (useState) ---
  // `menuOpen` controla si el Panel de Control derecho está desplegado (`true` al inicio)
  // o colapsado mostrando solo su barra de título (`false`).
  const [menuOpen, setMenuOpen] = useState(true);
  // `authOpen` controla si el modal de inicio de sesión / registro está visible.
  const [authOpen, setAuthOpen] = useState(false);
  // `profileOpen` controla si el modal del perfil del usuario está visible.
  const [profileOpen, setProfileOpen] = useState(false);

  // --- LECTURA DEL CONTEXTO DE AUTENTICACIÓN Y DATOS DERIVADOS ---
  // Obtenemos `user` (objeto de sesión de Supabase Auth, o `null` si es invitado)
  // y `profile` (fila de la tabla de perfiles con rol y nombre completo).
  const { user, profile } = useAuth();

  // Calculamos el rol del usuario usando encadenamiento opcional (`?.`) para evitar
  // errores si `profile` o `user` son `null`/`undefined`, y el operador `||` como
  // cascada de respaldos (inglés -> español -> metadata de Auth -> 'lector' por defecto).
  const role = profile?.role || profile?.rol || user?.user_metadata?.rol || 'lector';

  // Calculamos el nombre a mostrar en el botón del perfil con la misma estrategia
  // de respaldo en cascada: nombre en perfil (inglés o español), luego metadata,
  // luego la parte antes del '@' del correo con `.split('@')[0]`, o 'Usuario'.
  const displayName =
    profile?.full_name ||
    profile?.nombre_completo ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Usuario';

  // Convertimos el identificador interno del rol en una etiqueta amigable en español
  // usando operadores ternarios anidados (`condicion ? si : no`).
  const roleBadge =
    role === 'admin' ? 'Admin' : role === 'bibliotecario' ? 'Bibliotecario' : 'Lector';

  // --- HELPER CENTRALIZADO PARA ACCIONES CON SONIDO ---
  // Patrón "wrapper" (envoltorio): en lugar de repetir `SoundFX.playClick()` en
  // cada botón de la pantalla, envolvemos cualquier callback (`cb`) dentro de
  // `handleAction`. Primero reproduce el clic auditivo y luego, si `cb` existe,
  // lo ejecuta.
  const handleAction = (cb) => {
    SoundFX.playClick();
    if (cb) cb();
  };

  // --- RENDERIZADO DE LA INTERFAZ (JSX) ---
  // Devolvemos un React Fragment (`<> ... </>`), que permite agrupar varios
  // elementos flotantes hermanos sin insertar un `<div>` innecesario en el DOM
  // que pudiera interceptar clics o alterar el posicionamiento del lienzo 3D.
  return (
    <>
      {/* =====================================================================
          ELEMENTO 1 (SOLO EN VR): LÍNEA DIVISORIA CENTRAL PARA VISOR CARDBOARD
          =====================================================================
          Renderizado condicional con `&&`: en JavaScript/React, si `vrMode` es
          `true`, React pinta el `<div className="vr-center-divider" />` (una
          línea vertical fina al 50% de la pantalla que ayuda a alinear el
          teléfono dentro de un visor tipo Google Cardboard). Si `vrMode` es
          `false`, no renderiza nada en el DOM. */}
      {vrMode && <div className="vr-center-divider" />}

      {/* =====================================================================
          ELEMENTO 2 (SOLO EN VR): BOTÓN FLOTANTE PARA RECENTRAR LA VISTA
          =====================================================================
          Cuando el usuario está dentro del visor VR, ocultamos casi toda la UI
          para maximizar la inmersión, pero dejamos este botón rápido arriba a
          la izquierda (`zIndex: 99999` para estar siempre encima del canvas)
          por si la orientación del giroscopio se desvía y necesita recentrarse. */}
      {vrMode && (
        <div style={{
          position: 'fixed', // Fijo respecto a la ventana del navegador, no hace scroll
          top: 16,           // Separación de 16px desde el borde superior
          left: 16,          // Separación de 16px desde el borde izquierdo
          zIndex: 99999,     // Capa muy alta para flotar sobre la escena WebGL/VR
          display: 'flex',   // Alinea posibles botones internos en fila horizontal
          gap: 10            // Espacio de 10px entre elementos hijos
        }}>
          {/* Al hacer clic llamamos a `handleAction(onRecenter)` para sonar el clic y recentrar */}
          <button
            onClick={() => handleAction(onRecenter)}
            className="glass-btn"
            style={{
              padding: '10px 16px',
              borderRadius: 30,                    // Bordes muy redondeados estilo "píldora" (pill)
              background: 'rgba(15, 23, 42, 0.85)', // Fondo azul pizarra oscuro semitransparente
              borderColor: '#38bdf8',              // Borde azul cielo luminoso para resaltar en VR
              color: '#38bdf8',                    // Color del texto e icono SVG
              fontWeight: 600,
              fontSize: 12
            }}
          >
            {/* Icono de retícula/mira de 16px seguido de la etiqueta de texto */}
            <Crosshair size={16} />
            <span>Recentrar Vista</span>
          </button>
        </div>
      )}

      {/* =====================================================================
          ELEMENTO 3 (SOLO EN MODO NORMAL 2D): HUD SUPERIOR IZQUIERDO
          =====================================================================
          Con `!vrMode` (negación lógica) mostramos esta columna de tarjetas
          únicamente cuando NO estamos en modo VR. Contiene:
          1) Un indicador de estado de la escena (punto verde/ámbar + título).
          2) El botón inteligente de Acceso / Perfil de usuario según `user`. */}
      {!vrMode && (
        <div style={{
          position: 'fixed',
          top: 16,
          left: 16,
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column', // Apila la insignia de estado arriba y el botón de usuario abajo
          gap: 8
        }}>
          {/* Insignia de estado con estilo cristal esmerilado (`glass-panel` de index.css) */}
          <div className="glass-panel" style={{ padding: '8px 14px', borderRadius: 12, color: '#f8fafc', fontSize: 13, display: 'flex', alignItems: 'center', gap: 10 }}>
            {/* Punto LED indicador: verde esmeralda (#10b981) si el recorrido está activo,
                o ámbar (#f59e0b) si está en pausa. `boxShadow: '0 0 10px currentColor'` crea un
                halo luminoso alrededor del punto usando el color heredado. */}
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: isPlaying ? '#10b981' : '#f59e0b', boxShadow: '0 0 10px currentColor' }} />
            <span><strong>Bocho 3D</strong> • React Three Fiber</span>
          </div>

          {/* Botón de Acceso / Perfil:
              Usamos un operador ternario (`user ? <BotónPerfil /> : <BotónLogin />`):
              - Si `user` es verdadero (hay sesión iniciada), mostramos su nombre, rol
                e icono correspondiente y al hacer clic abrimos `UserProfileModal`.
              - Si `user` es `null` (visitante invitado), mostramos el botón para abrir
                `AuthModal` e iniciar sesión o registrarse. */}
          {user ? (
            <button
              onClick={() => handleAction(() => setProfileOpen(true))}
              className="glass-btn"
              style={{
                padding: '8px 14px',
                borderRadius: 12,
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                // Borde dorado para administradores y azul cielo para bibliotecarios/lectores
                borderColor: role === 'admin' ? 'rgba(245, 158, 11, 0.6)' : 'rgba(56, 189, 248, 0.4)',
                background: 'rgba(15, 23, 42, 0.85)',
                color: '#f8fafc'
              }}
            >
              {/* Ternario encadenado para elegir el icono según el rol del usuario:
                  - admin -> escudo dorado (ShieldCheck)
                  - bibliotecario -> libro azul (BookOpen)
                  - lector -> silueta verde menta (User) */}
              {role === 'admin' ? (
                <ShieldCheck size={15} color="#fbbf24" />
              ) : role === 'bibliotecario' ? (
                <BookOpen size={15} color="#38bdf8" />
              ) : (
                <User size={15} color="#34d399" />
              )}
              {/* Recorte elegante de texto largo con puntos suspensivos (`...`):
                  la combinación `maxWidth + overflow: hidden + textOverflow: ellipsis + whiteSpace: nowrap`
                  evita que nombres muy largos rompan el ancho del HUD en pantallas pequeñas. */}
              <span style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <strong>{displayName}</strong> <span style={{ color: '#94a3b8' }}>({roleBadge})</span>
              </span>
            </button>
          ) : (
            /* Caso contrario (`user` es null): botón para abrir el modal de login/registro */
            <button
              onClick={() => handleAction(() => setAuthOpen(true))}
              className="glass-btn"
              style={{
                padding: '8px 14px',
                borderRadius: 12,
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                borderColor: 'rgba(56, 189, 248, 0.4)',
                background: 'rgba(15, 23, 42, 0.85)',
                color: '#f8fafc'
              }}
            >
              <LogIn size={15} color="#38bdf8" />
              <span>Iniciar Sesión / Registro</span>
            </button>
          )}
        </div>
      )}

      {/* =====================================================================
          ELEMENTO 4 (SIEMPRE VISIBLE): BOTÓN FLOTANTE DE MODO VISOR VR
          =====================================================================
          Este botón vive FUERA de los condicionales `vrMode` y `!vrMode` porque
          siempre debe estar accesible en la esquina inferior izquierda (estilo
          Google Cardboard): sirve tanto para ENTRAR al modo visor VR como para
          SALIR de él. */}
      <button
        onClick={() => handleAction(toggleVRMode)}
        // `onMouseEnter` dispara un sonido suave al pasar el cursor encima del botón
        onMouseEnter={() => SoundFX.playHover()}
        className="glass-btn"
        style={{
          position: 'fixed',
          bottom: 20,      // Anclado a 20px del borde inferior
          left: 20,        // Anclado a 20px del borde izquierdo
          zIndex: 99999,   // Prioridad máxima para que siempre se pueda salir de VR
          padding: '12px 20px',
          borderRadius: 50,
          // Retroalimentación visual clara: rojo intenso cuando ya estás en VR (botón de salida),
          // o azul oscuro con resplandor cian cuando estás en 2D (invitación a entrar a VR).
          borderColor: vrMode ? '#ef4444' : '#38bdf8',
          background: vrMode ? 'rgba(239, 68, 68, 0.9)' : 'rgba(15, 23, 42, 0.9)',
          boxShadow: vrMode ? '0 0 20px rgba(239, 68, 68, 0.5)' : '0 4px 20px rgba(0,0,0,0.5), 0 0 14px rgba(56, 189, 248, 0.35)',
          color: '#ffffff',
          fontWeight: 700
        }}
      >
        <Glasses size={22} />
        {/* Etiqueta dinámica según el estado booleano `vrMode` */}
        <span>{vrMode ? 'SALIR DE VR' : 'MODO VISOR VR'}</span>
      </button>

      {/* =====================================================================
          ELEMENTO 5 (SOLO EN MODO NORMAL 2D): PANEL DE CONTROL LATERAL DERECHO
          =====================================================================
          Se oculta automáticamente cuando `vrMode` es `true` para no tapar la
          vista estereoscópica y favorecer la inmersión. En modo 2D flota en la
          esquina superior derecha con efecto vidrio (`glass-panel`) y puede
          desplegarse o plegarse. */}
      {!vrMode && (
        <div
          className="glass-panel"
          style={{
            position: 'fixed',
            top: 16,
            right: 16,
            zIndex: 9999,
            borderRadius: 16,
            width: 310,
            // `100dvh` (Dynamic Viewport Height) calcula la altura real visible en celulares
            // descontando la barra de direcciones del navegador; restamos 32px (16 arriba + 16 abajo).
            maxHeight: 'calc(100dvh - 32px)',
            // Si el panel no cabe en pantallas muy bajas, aparece scroll vertical solo dentro del panel.
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            transition: 'all 0.3s ease' // Animación suave al abrir/cerrar
          }}
        >
          {/* Cabecera del Panel: al hacer clic invierte `menuOpen` (`!menuOpen`) con efecto de sonido */}
          <div
            onClick={() => handleAction(() => setMenuOpen(!menuOpen))}
            style={{
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between', // Título a la izquierda, flecha desplegable a la derecha
              cursor: 'pointer',               // Manita del cursor para indicar que es clicable
              // Solo mostramos la línea separadora inferior cuando el contenido está desplegado
              borderBottom: menuOpen ? '1px solid rgba(255, 255, 255, 0.1)' : 'none'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Compass size={18} color="#38bdf8" />
              <span style={{ color: '#ffffff', fontWeight: 700, fontSize: 14 }}>Panel de Control</span>
            </div>
            {/* Flecha dinámica: apunta hacia arriba si está abierto (se puede cerrar) o abajo si está cerrado */}
            {menuOpen ? <ChevronUp size={18} color="#94a3b8" /> : <ChevronDown size={18} color="#94a3b8" />}
          </div>

          {/* Contenido Desplegable: solo se monta en el DOM mientras `menuOpen` es `true` */}
          {menuOpen && (
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* -------------------------------------------------------------
                  SECCIÓN 1: SEGUIMIENTO DE CÁMARA
                  Permite activar/desactivar que la cámara persiga al auto y,
                  cuando está activo, elegir el ángulo (Atrás, Lateral, Techo).
                  ------------------------------------------------------------- */}
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, display: 'block', marginBottom: 8 }}>
                  Modo Seguimiento
                </span>
                {/* Botón interruptor (toggle): invierte `followActive`.
                    Nota el template string en `className`: añade la clase CSS `active`
                    cuando `followActive` es verdadero para resaltar el botón. */}
                <button
                  onClick={() => handleAction(() => setFollowActive(!followActive))}
                  className={`glass-btn ${followActive ? 'active' : ''}`}
                  style={{ width: '100%', padding: '10px 14px', marginBottom: 8 }}
                >
                  <Camera size={16} />
                  <span>{followActive ? 'Seguimiento: ACTIVO' : 'Seguir Auto en Marcha'}</span>
                </button>

                {/* Tipos de seguimiento: submenú condicional que solo muestra los 3 ángulos
                    de cámara cuando el modo seguimiento está encendido (`followActive === true`). */}
                {followActive && (
                  // CSS Grid con `repeat(3, 1fr)` reparte el ancho en 3 columnas exactamente iguales
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {/* Patrón declarativo de React: definimos las opciones en un arreglo
                        y las transformamos en botones con `.map()`. Cada elemento generado
                        en una lista necesita una prop `key` única (`item.id`) para que React
                        sepa identificarlo de forma eficiente al re-renderizar. */}
                    {[
                      { id: 'chase', label: 'Atras' },   // Cámara persecución detrás del vehículo
                      { id: 'side', label: 'Lateral' },  // Cámara en paralelo al costado
                      { id: 'roof', label: 'Techo' }     // Cámara montada sobre el techo
                    ].map((item) => (
                      <button
                        key={item.id}
                        onClick={() => handleAction(() => setFollowType(item.id))}
                        className={`glass-btn ${followType === item.id ? 'active' : ''}`}
                        style={{ padding: '6px 8px', fontSize: 12 }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* -------------------------------------------------------------
                  SECCIÓN 2: CONTROL DEL AUTO (PAUSA, REINICIO Y VELOCIDAD)
                  Controla la reproducción de la animación 3D del recorrido.
                  ------------------------------------------------------------- */}
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, display: 'block', marginBottom: 8 }}>
                  Recorrido del Auto
                </span>
                {/* Rejilla de 2 columnas iguales (`1fr 1fr`) para Pausar/Reanudar y Reiniciar */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                  {/* Botón Pausar / Reanudar: cambia color (azul activo vs ámbar en pausa),
                      icono (`Pause` vs `Play`) y texto según `isPlaying`. */}
                  <button
                    onClick={() => handleAction(() => setIsPlaying(!isPlaying))}
                    className="glass-btn"
                    style={{
                      padding: '10px',
                      background: isPlaying ? 'rgba(59, 130, 246, 0.8)' : 'rgba(245, 158, 11, 0.8)',
                      borderColor: isPlaying ? '#38bdf8' : '#fbbf24'
                    }}
                  >
                    {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                    <span>{isPlaying ? 'Pausar' : 'Reanudar'}</span>
                  </button>

                  {/* Botón Reiniciar: dispara el callback `onRestart` del padre para volver al inicio */}
                  <button
                    onClick={() => handleAction(onRestart)}
                    className="glass-btn"
                    style={{ padding: '10px' }}
                  >
                    <RotateCcw size={16} color="#10b981" />
                    <span>Reiniciar</span>
                  </button>
                </div>

                {/* Selector de Velocidad: barra oscura con etiqueta a la izquierda y 3 botones multiplicadores */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(0,0,0,0.3)', padding: '6px 10px', borderRadius: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#94a3b8' }}>
                    <Gauge size={14} />
                    <span>Velocidad:</span>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {/* Iteramos sobre los 3 multiplicadores de velocidad (`1.0x`, `2.0x`, `0.5x`).
                        Comparamos `speed === spd` para iluminar con `.active` la velocidad actual. */}
                    {[1.0, 2.0, 0.5].map((spd) => (
                      <button
                        key={spd}
                        onClick={() => handleAction(() => setSpeed(spd))}
                        className={`glass-btn ${speed === spd ? 'active' : ''}`}
                        style={{ padding: '4px 8px', fontSize: 11 }}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* -------------------------------------------------------------
                  SECCIÓN 3: PUNTOS DE VISTA FIJOS
                  Teletransporta la cámara a ubicaciones estáticas de la escena.
                  ------------------------------------------------------------- */}
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, display: 'block', marginBottom: 8 }}>
                  Puntos de Vista
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {[
                    { id: 'origin', label: 'Salida' },   // Vista inicial de partida
                    { id: 'center', label: 'Glorieta' }, // Vista enfocada en la rotonda central
                    { id: 'aerial', label: 'Aerea' }     // Vista panorámica desde arriba
                  ].map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        // Detalle clave de UX: primero apagamos el modo seguimiento (`false`)
                        // para que la cámara deje de perseguir al auto y pueda quedarse fija
                        // en el punto de vista elegido.
                        setFollowActive(false);
                        handleAction(() => setFixedView(item.id));
                      }}
                      // El botón solo se marca como `.active` si NO estamos siguiendo al auto
                      // (`!followActive`) Y además esta vista coincide con `fixedView`.
                      className={`glass-btn ${!followActive && fixedView === item.id ? 'active' : ''}`}
                      style={{ padding: '8px 4px', fontSize: 12 }}
                    >
                      <Eye size={14} />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* -------------------------------------------------------------
                  SECCIÓN 4: ILUMINACIÓN DE LA ESCENA
                  Permite cambiar el ambiente lumínico 3D (Día, Tarde, Noche).
                  ------------------------------------------------------------- */}
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, display: 'block', marginBottom: 8 }}>
                  Iluminacion de la Escena
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {[
                    // Guardamos la referencia al componente de icono (`Sun`, `Sunset`, `Moon`)
                    // directamente dentro de cada objeto de datos.
                    { id: 'day', label: 'Dia', icon: Sun },
                    { id: 'sunset', label: 'Tarde', icon: Sunset },
                    { id: 'night', label: 'Noche', icon: Moon }
                  ].map((item) => {
                    // Regla importante de JSX en React: las etiquetas de componentes propios
                    // SIEMPRE deben empezar con Mayúscula (PascalCase). Por eso asignamos
                    // `item.icon` a `const Icon` antes de escribir `<Icon size={14} />`.
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleAction(() => setLightMode(item.id))}
                        className={`glass-btn ${lightMode === item.id ? 'active' : ''}`}
                        style={{ padding: '8px 4px', fontSize: 12 }}
                      >
                        <Icon size={14} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          ELEMENTO 6: MODALES DE AUTENTICACIÓN Y PERFIL DE USUARIO
          =====================================================================
          Ambos modales se declaran al final del Fragment y reciben dos props
          estándar del patrón "modal controlado":
          - `isOpen`: booleano que decide si el modal se muestra o devuelve `null`.
          - `onClose`: función callback que el modal invoca cuando el usuario
            pulsa la "X", el fondo oscuro o termina su acción, devolviendo el
            estado local a `false`. */}
      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
      <UserProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  );
}
