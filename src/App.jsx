/*
 * ============================================================================
 * 🎬 EPISODIO: src/App.jsx — EL DIRECTOR DE ORQUESTA DE BIBLIOVR
 * ============================================================================
 * ¡Hola y bienvenido a este recorrido código por código!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Imagina que BiblioVR (el Museo Virtual Wixárika) es una gran obra de teatro:
 * tenemos una escena 3D con realidad virtual, un panel lateral de libros
 * recomendados, un modal para pedir libros en mostrador, una pantalla de
 * bienvenida para elegir entre 2D o VR y hasta un portal administrativo con
 * inicio de sesión. `App.jsx` es el "director de orquesta" que decide QUÉ se
 * muestra en cada momento y cómo se comunican todas esas piezas entre sí.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. React Hooks esenciales:
 *    - `useState` (incluyendo inicialización perezosa con función `() => ...`).
 *    - `useEffect` (efectos secundarios, suscripción y limpieza de eventos).
 *    - `useCallback` (memorizar funciones para no recrearlas en cada render).
 *    - `useRef` (guardar referencias mutables sin disparar re-renderizados).
 * 2. Context API de React (`AuthProvider` y `useAuth`): cómo compartir la
 *    sesión de Supabase en toda la app sin pasar props nivel por nivel.
 * 3. Navegación tipo SPA sin librería externa: usando la History API del
 *    navegador (`window.history.pushState`, `popstate` y `hashchange`).
 * 4. WebXR y VR móvil: permisos de sensores en iOS 13+, `navigator.xr`,
 *    Fullscreen API con prefijos cross-browser y bloqueo de orientación.
 * 5. Trucos reales de UX/CSS móvil: bloqueo de zoom en iOS Safari, desbloqueo
 *    de audio al primer toque, `env(safe-area-inset-*)` para el "notch" y
 *    `pointerEvents: 'none' / 'auto'` para botones flotantes sobre un canvas 3D.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - `src/main.jsx` monta `<App />` en el DOM.
 * - `App` envuelve a `AppContent` con `<AuthProvider>` (`src/context/AuthContext.jsx`).
 * - Cuando la URL es `/admin` (o `#/admin`), renderiza `<LoginView>` o
 *   `<AdminLayout>` con `<DashboardView>`, `<BooksManagementView>` y `<AccountsView>`.
 * - En el modo museo, monta `<MuseumScene>` (escena 3D/VR en React Three Fiber),
 *   `<RecommendedBooksPanel>`, `<CounterCheckoutModal>`, `<ExperienceLandingView>`
 *   y los avisos flotantes (`RotateDeviceHint`, `PointerLockHint`,
 *   `ModelLoadingOverlay`, `Tutorial2D`), además de iniciar la precarga del
 *   modelo 3D (`museumModelLoader.js`) y de multimedia (`assetPreloader.js`).
 * ============================================================================
 */

// --- IMPORTACIONES DE REACT Y SUS HOOKS ---
// Importamos React y los cuatro hooks fundamentales que usaremos en este componente:
// - useState: guarda datos que, al cambiar, vuelven a pintar la pantalla.
// - useRef: crea una "cajita" persistente cuyo valor (.current) cambia sin re-pintar.
// - useCallback: recuerda la misma instancia de una función entre renders.
// - useEffect: ejecuta lógica después de pintar (timers, eventos del navegador, precargas).
import React, { useState, useRef, useCallback, useEffect } from 'react';

// --- CONTEXTO DE AUTENTICACIÓN (SUPABASE) ---
// AuthProvider provee la sesión del usuario a toda la app; useAuth permite leerla.
import { AuthProvider, useAuth } from './context/AuthContext.jsx';

// --- ESCENA 3D Y PANELES DEL MUSEO ---
// MuseumScene es el mundo 3D/VR hecho con React Three Fiber y Three.js.
// CULTURAL_STATIONS es el catálogo de estaciones culturales del museo.
import { MuseumScene, CULTURAL_STATIONS } from './components/MuseumScene.jsx';
// Panel lateral deslizable que sugiere libros relacionados con cada estación.
import { RecommendedBooksPanel } from './components/RecommendedBooksPanel.jsx';
// Modal final que resume los libros elegidos para solicitarlos en mostrador.
import { CounterCheckoutModal } from './components/CounterCheckoutModal.jsx';

// --- VISTAS DEL PORTAL ADMINISTRATIVO ---
// Estructura visual (barra lateral, cabecera) del panel de administración.
import { AdminLayout } from './components/AdminLayout.jsx';
// Pestaña principal de resumen/estadísticas del administrador.
import { DashboardView } from './views/DashboardView.jsx';
// Pestaña CRUD para gestionar el catálogo de libros en Supabase.
import { BooksManagementView } from './views/BooksManagementView.jsx';
// Pestaña para administrar cuentas de bibliotecarios/administradores.
import { AccountsView } from './views/AccountsView.jsx';
// Pantalla de inicio de sesión que protege el acceso a /admin.
import { LoginView } from './views/LoginView.jsx';

// --- PANTALLA DE BIENVENIDA Y ASISTENTES VISUALES (OVERLAYS) ---
// Pantalla inicial donde el visitante elige entre Experiencia VR o Experiencia 2D.
import { ExperienceLandingView } from './views/ExperienceLandingView.jsx';
// Aviso en modo visor móvil que pide girar el teléfono a posición horizontal.
import { RotateDeviceHint } from './components/RotateDeviceHint.jsx';
// Aviso en modo 2D de escritorio que explica cómo capturar/liberar el ratón (Pointer Lock).
import { PointerLockHint } from './components/PointerLockHint.jsx';
// Guía interactiva paso a paso para visitantes en Experiencia 2D.
import { Tutorial2D } from './components/Tutorial2D.jsx';
// Capa de carga visible mientras se descarga el archivo .glb del museo 3D.
import { ModelLoadingOverlay } from './components/ModelLoadingOverlay.jsx';

// --- SERVICIOS Y UTILIDADES ---
// Inicia en segundo plano la descarga del modelo 3D (.glb) del museo.
import { startMuseumModelDownload } from './services/museumModelLoader.js';
// Precarga imágenes y videos usados en los menús internos del museo.
import { startAssetPreload } from './services/assetPreloader.js';
// Servicio de audio para música ambiental, efectos y desbloqueo de sonido en iOS.
import { SoundFX } from './services/audioService.js';
// Helper para pedir permiso de giroscopio/acelerómetro en iOS y su mensaje si se rechaza.
import { requestMotionPermission, MOTION_PERMISSION_DENIED_MESSAGE } from './utils/vrSupport.js';

/**
 * Contenedor principal de la aplicación
 * Integra la experiencia 3D/VR del Museo Wixárika con el Panel Lateral de Libros Recomendados (Sprint 3)
 * y el Portal de Gestión Administrativa BiblioVR.
 *
 * 💡 TRUCO DE REACT: ¿Por qué existe `AppContent` separado de `App`?
 * Porque abajo, `App` envuelve todo con `<AuthProvider>`. En React, un componente
 * solo puede consumir un contexto (llamar `useAuth()`) si está *dentro* de su Provider.
 */
function AppContent() {
  // Extraemos del contexto de autenticación al usuario actual (o null si no ha iniciado sesión)
  // y la función `signOut` para cerrar sesión en Supabase.
  const { user, signOut } = useAuth();

  // El panel administrativo solo se abre con una sesión real de Supabase (sin modo demo).
  // Limpia la bandera del antiguo modo demo para que no quede guardada en navegadores existentes.
  // Al pasar un arreglo de dependencias vacío `[]`, este useEffect corre UNA SOLA VEZ al montar la app.
  useEffect(() => {
    try {
      // El operador `?.` (optional chaining) evita errores si sessionStorage no existe o está bloqueado.
      window.sessionStorage?.removeItem('bibliovr_admin_session');
    } catch {
      // Si el navegador está en un modo privado muy estricto que lanza excepción, la ignoramos sin romper la app.
      // ignore
    }
  }, []);

  // Detección segura del endpoint administrativo (/admin o #/admin).
  // Envolvemos la función en `useCallback(..., [])` para que React no cree una función nueva en cada render,
  // lo cual es ideal porque luego la usaremos como dependencia dentro de otro `useEffect`.
  const checkIsAdminEndpoint = useCallback(() => {
    // Protección para entornos donde no exista `window` (como pruebas o renderizado en servidor).
    if (typeof window === 'undefined') return false;
    // Leemos tres partes posibles de la URL actual y las pasamos a minúsculas para comparar sin errores:
    // 1) pathname: ej. "/admin" o "/admin/libros"
    const path = (window.location.pathname || '').toLowerCase();
    // 2) hash: ej. "#/admin" (útil en hostings estáticos sin reescritura de rutas)
    const hash = (window.location.hash || '').toLowerCase();
    // 3) search (query string): ej. "?admin=true"
    const search = (window.location.search || '').toLowerCase();
    // Devuelve `true` si cualquiera de estas convenciones indica que se pidió entrar al panel admin.
    return (
      path === '/admin' ||
      path.startsWith('/admin/') ||
      hash === '#/admin' ||
      hash.startsWith('#/admin') ||
      search.includes('admin')
    );
  }, []);

  // Estado principal de vista: decide si mostramos el museo ('museum') o el portal administrativo ('admin').
  // 💡 Pasamos una FUNCIÓN `() => ...` a useState (inicialización perezosa / lazy init):
  // así `checkIsAdminEndpoint()` solo se ejecuta en el primer render y no en cada actualización.
  const [viewMode, setViewMode] = useState(() => (checkIsAdminEndpoint() ? 'admin' : 'museum'));
  // Pestaña activa dentro del panel administrativo.
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'books' | 'accounts'

  // Experiencia elegida por el visitante: null (pantalla de selección) | 'vr' | '2d'.
  // Siempre inicia en null para que la app abra en el selector de experiencia.
  const [experience, setExperience] = useState(null);
  // Mensaje de aviso en la pantalla de inicio (por ejemplo, si el usuario negó permisos de movimiento en iOS).
  const [landingNotice, setLandingNotice] = useState('');

  // Empezar a descargar el modelo 3D desde la pantalla de inicio (se aprovecha el tiempo de elegir)
  // y después las imágenes y videos de los menús, para que ya estén listos al abrirlos.
  // Se vuelve a evaluar cada vez que cambia `viewMode`.
  useEffect(() => {
    if (viewMode === 'museum') {
      // Dispara la descarga del archivo GLB del museo en segundo plano (con caché).
      startMuseumModelDownload();
      // Dispara la precarga escalonada de imágenes y videos de las estaciones culturales.
      startAssetPreload();
    }
  }, [viewMode]);

  // iOS Safari ignora user-scalable=no: bloquear el zoom con pellizco/doble toque de la página,
  // que dejaba la vista ampliada y descentrada (OrbitControls usa pointer events, no se ve afectado).
  useEffect(() => {
    // `e.preventDefault()` cancela el comportamiento nativo de zoom del navegador.
    const preventPageZoom = (e) => e.preventDefault();
    // `{ passive: false }` le avisa al navegador que SÍ podríamos llamar a `preventDefault()`
    // (sin esto, Safari/Chrome ignoran preventDefault en eventos táctiles/gestuales).
    document.addEventListener('gesturestart', preventPageZoom, { passive: false });
    document.addEventListener('gesturechange', preventPageZoom, { passive: false });
    document.addEventListener('dblclick', preventPageZoom, { passive: false });
    // Función de limpieza (cleanup): se ejecuta si el componente se desmonta, evitando fugas de memoria.
    return () => {
      document.removeEventListener('gesturestart', preventPageZoom);
      document.removeEventListener('gesturechange', preventPageZoom);
      document.removeEventListener('dblclick', preventPageZoom);
    };
  }, []);

  // iOS: desbloquear el audio con el primer toque real (los clics por mirada no cuentan como gesto).
  // Los navegadores móviles bloquean la reproducción de audio hasta detectar una interacción física directa.
  useEffect(() => {
    const unlockAudio = () => {
      // `SoundFX.unlock()` intenta activar el contexto de audio; si lo logra, devolvemos `true`
      // y quitamos los listeners porque ya no hace falta escuchar más toques.
      if (SoundFX.unlock()) {
        // El tercer parámetro `true` significa fase de captura (capture phase): intercepta el evento antes que otros.
        window.removeEventListener('touchend', unlockAudio, true);
        window.removeEventListener('click', unlockAudio, true);
      }
    };
    window.addEventListener('touchend', unlockAudio, true);
    window.addEventListener('click', unlockAudio, true);
    // Limpieza garantizada al desmontar.
    return () => {
      window.removeEventListener('touchend', unlockAudio, true);
      window.removeEventListener('click', unlockAudio, true);
    };
  }, []);

  // Función de navegación interna tipo SPA (Single Page Application):
  // cambia la URL visible en la barra del navegador SIN recargar la página completa.
  const navigateTo = useCallback((target) => {
    if (target === 'museum' || target === '/') {
      // Quita cualquier sufijo `/admin...` de la ruta actual usando una expresión regular insensible a mayúsculas (`/i`).
      // Si queda vacío, vuelve a `'/'`.
      const cleanPath = (window.location.pathname || '').replace(/\/admin.*$/i, '') || '/';
      // Actualiza el historial del navegador con la nueva URL limpia.
      window.history.pushState(null, '', cleanPath);
      // Si la URL también tenía `#/admin`, limpia el hash.
      if (window.location.hash.toLowerCase().includes('admin')) {
        window.location.hash = '';
      }
      setViewMode('museum');
      setExperience(null); // Al volver al museo siempre se muestra el selector de experiencia
    } else if (target === 'admin' || target === '/admin') {
      // Cambia la barra de direcciones a `/admin` y activa la vista administrativa.
      window.history.pushState(null, '', '/admin');
      setViewMode('admin');
    }
  }, []);

  // Sincronización reactiva con URL del navegador (popstate y hashchange).
  // Si el usuario presiona los botones "Atrás" o "Adelante" del navegador, o edita el `#hash`,
  // actualizamos `viewMode` para que la interfaz coincida con la URL.
  useEffect(() => {
    const handleUrlSync = () => {
      const isAdmin = checkIsAdminEndpoint();
      setViewMode(isAdmin ? 'admin' : 'museum');
      // Si regresamos al museo desde el historial, volvemos al selector de experiencia.
      if (!isAdmin) setExperience(null);
    };

    window.addEventListener('popstate', handleUrlSync);
    window.addEventListener('hashchange', handleUrlSync);
    // Siempre quitamos los listeners en el cleanup de useEffect.
    return () => {
      window.removeEventListener('popstate', handleUrlSync);
      window.removeEventListener('hashchange', handleUrlSync);
    };
  }, [checkIsAdminEndpoint]);

  // --- ESTADOS DE LA EXPERIENCIA 3D Y VR ---
  // Indica si el usuario está actualmente en modo VR (ya sea WebXR nativo o estereoscópico de visor móvil).
  const [vrMode, setVrMode] = useState(false);
  // Controla si el menú flotante de botones 3D dentro de la escena está visible.
  const [showButtons, setShowButtons] = useState(false);
  // Guarda el objeto de la estación cultural que el visitante está enfocando/visitando actualmente.
  const [activeStation, setActiveStation] = useState(null);
  // Controla si el panel lateral de libros recomendados está abierto (`true`) o cerrado (`false`).
  const [isBooksOpen, setIsBooksOpen] = useState(false);
  // Bandera (sin setter porque está fija en false) por si en el futuro se quiere abrir libros automáticamente al mirar una estación.
  const [autoOpenOnFocus] = useState(false);
  // Controla si el modal de salida/resumen de libros para pedir en mostrador está abierto.
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  // Tutorial inicial: se muestra cada vez que se entra a una experiencia (2D en pantalla, VR en 3D).
  const [tutorialOpen, setTutorialOpen] = useState(false);
  // Contador numérico que se incrementa cada vez que se entra a una experiencia:
  // `MuseumScene` escucha este número para re-orientar la cámara 2D hacia la estación de Bienvenida.
  const [experienceStart, setExperienceStart] = useState(0);

  // --- REFERENCIAS IMPERATIVAS HACIA LA ESCENA 3D ---
  // `useRef(null)` permite que `MuseumScene` "registre" aquí funciones internas suyas
  // (por ejemplo, cómo recentrar la cámara o cómo lanzar una sesión WebXR) para que `App` pueda invocarlas.
  const onRecenterRef = useRef(null);
  const onWebXRTriggerRef = useRef(null);

  // Convierte `user` (objeto o null) en un booleano limpio (`true` o `false`).
  const isAuthenticated = Boolean(user);

  // Cierra la sesión administrativa de forma asíncrona (espera a Supabase con `await`),
  // restablece la pestaña por defecto a 'dashboard' y redirige al museo.
  const handleSignOut = async () => {
    await signOut();
    setActiveTab('dashboard');
    navigateTo('/');
  };

  // Manejador cuando cambia la estación enfocada en 3D.
  // Se memoriza con `useCallback` porque se pasa como prop a `MuseumScene` y `RecommendedBooksPanel`.
  const handleStationChange = useCallback(
    (station) => {
      setActiveStation(station);
      // Si la apertura automática estuviera habilitada y no estamos en VR, abre el panel lateral.
      if (station && autoOpenOnFocus && !vrMode) {
        setIsBooksOpen(true);
      }
    },
    [autoOpenOnFocus, vrMode]
  );

  // Manejador para abrir panel de recomendaciones (desde botón 3D de la tarjeta o menú).
  const handleOpenBooksPanel = useCallback((station) => {
    // Si nos pasan una estación específica, la marcamos como activa antes de abrir el panel.
    if (station) {
      setActiveStation(station);
    }
    setIsBooksOpen(true);
  }, []);

  // Entrar a Modo VR (WebXR nativo o fallback estereoscópico móvil).
  // Función asíncrona (`async`) que devuelve `{ ok, mode }` o `{ ok: false, reason }`
  // para poder informar al visitante con un mensaje claro si algo falla.
  const enterVR = useCallback(async () => {
    // 1. iOS 13+ (iPhone/iPad): el permiso de movimiento DEBE pedirse dentro del gesto y antes de
    //    cualquier otro await; sin él no hay seguimiento de cabeza. En Android no aplica.
    const motion = await requestMotionPermission();
    if (motion === 'denied') {
      return { ok: false, reason: 'motion-permission' };
    }

    // 2. Si WebXR nativo está disponible y soportado en el navegador (Chrome Android, Meta Quest, etc.):
    if (navigator.xr && onWebXRTriggerRef.current) {
      try {
        // Preguntamos al navegador si el dispositivo soporta sesiones inmersivas VR reales.
        const supported = await navigator.xr.isSessionSupported('immersive-vr');
        if (supported) {
          // Disparamos la función registrada por MuseumScene para iniciar WebXR.
          onWebXRTriggerRef.current();
          return { ok: true, mode: 'webxr' };
        }
      } catch (e) {
        // Si falla la comprobación (p. ej. permisos o contexto no seguro), lo registramos y seguimos al fallback.
        console.warn('WebXR check:', e);
      }
    }

    // 3. Modo visor (Homido Grab / Cardboard): pantalla completa + bloqueo horizontal + estéreo dual.
    //    iPhone no permite pantalla completa ni bloqueo de orientación: se muestra RotateDeviceHint.
    setVrMode(true);
    // `document.documentElement` es la etiqueta raíz `<html>` que pondremos en pantalla completa.
    const el = document.documentElement;
    // Compatibilidad entre navegadores: cada motor tuvo históricamente su propio prefijo para Fullscreen.
    const rfs =
      el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen;
    if (rfs) {
      // `Promise.resolve(...)` normaliza el resultado por si un navegador viejo no devuelve Promesa.
      // `.call(el)` asegura que el `this` dentro de `rfs` siga siendo el elemento `<html>`.
      Promise.resolve(rfs.call(el))
        .then(() => {
          // Una vez en pantalla completa, intentamos bloquear la pantalla en modo horizontal ('landscape').
          if (window.screen?.orientation?.lock) {
            window.screen.orientation.lock('landscape').catch(() => {});
          }
        })
        .catch(() => {});
    }
    // Informamos que entramos correctamente en modo estereoscópico de visor móvil.
    return { ok: true, mode: 'stereo' };
  }, []);

  // Al salir de la experiencia (VR o 2D) se detiene todo el sonido: audio cultural y videos,
  // y se cierra el menú abierto (antes seguían sonando detrás de la pantalla de inicio).
  useEffect(() => {
    // Si el visitante SÍ está dentro de una experiencia ('2d' o 'vr'), no hacemos nada aquí.
    if (experience !== null) return;
    // Pausamos la música/sonido ambiental del museo.
    SoundFX.pauseAmbient();
    // Emitimos un evento personalizado global que escuchan los componentes con audio/video para detenerse.
    window.dispatchEvent(new globalThis.CustomEvent('wixarika:stop-media'));
    // Ocultamos el menú de botones 3D flotante.
    setShowButtons(false);
  }, [experience]);

  // Si una sesión WebXR inmersiva termina desde el visor (por ejemplo, presionando el botón físico
  // de salir en unas gafas Quest), `vrMode` pasa de `true` a `false`: detectamos esa transición
  // usando `prevVrModeRef` para regresar también a la pantalla selector de experiencia.
  const prevVrModeRef = useRef(vrMode);
  useEffect(() => {
    if (prevVrModeRef.current && !vrMode && experience === 'vr') {
      setExperience(null);
    }
    // Guardamos el valor actual de `vrMode` para compararlo en el siguiente cambio.
    prevVrModeRef.current = vrMode;
  }, [vrMode, experience]);

  // Función para salir manualmente del modo VR (llamada por el botón "Salir de VR").
  const exitVR = useCallback(() => {
    setVrMode(false);
    setExperience(null); // Al salir de VR se regresa al selector de experiencia
    // Buscamos el método de salida de pantalla completa según el navegador.
    const efs =
      document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.mozCancelFullScreen ||
      document.msExitFullscreen;
    // Solo llamamos a `exitFullscreen` si realmente estamos en pantalla completa (evita errores en consola).
    if (efs && (document.fullscreenElement || document.webkitFullscreenElement)) {
      efs.call(document);
    }
  }, []);

  // Selección de experiencia ('vr' o '2d') desde la pantalla de inicio o desde el panel admin.
  const handleSelectExperience = useCallback(
    (mode) => {
      // Guardamos el modo elegido ('vr' o '2d').
      setExperience(mode);
      // Limpiamos cualquier aviso de error previo en la portada.
      setLandingNotice('');
      // Abrimos el tutorial correspondiente (2D en pantalla o VR en 3D).
      setTutorialOpen(true);
      // Actualización funcional `(n) => n + 1`: incrementa el contador de forma segura para reiniciar la cámara 2D.
      setExperienceStart((n) => n + 1);
      if (mode === 'vr') {
        // Intentamos entrar en VR y manejamos el resultado asíncrono con `.then(...)`.
        enterVR().then((result) => {
          // Si algo falló (por ejemplo, el usuario rechazó el permiso de giroscopio en iPhone):
          if (!result?.ok) {
            // Volvemos a la pantalla de inicio...
            setExperience(null);
            // ...y mostramos un mensaje claro y entendible para el visitante.
            setLandingNotice(
              result?.reason === 'motion-permission'
                ? MOTION_PERMISSION_DENIED_MESSAGE
                : 'No se pudo iniciar la Experiencia VR. Inténtalo de nuevo.'
            );
          }
        });
      } else {
        // Si eligió modo 2D, nos aseguramos de que el modo VR esté desactivado.
        setVrMode(false);
      }
    },
    [enterVR]
  );

  // Atajo desde el panel admin: navega a la ruta del museo ('/') y abre directamente la experiencia elegida.
  const handleLaunchExperienceFromAdmin = useCallback(
    (mode) => {
      navigateTo('/');
      handleSelectExperience(mode);
    },
    [navigateTo, handleSelectExperience]
  );

  // ============================================================================
  // RENDERIZADO CONDICIONAL #1: PORTAL ADMINISTRATIVO (/admin o #/admin)
  // ============================================================================
  // En React, un "early return" (retorno temprano) nos permite mostrar una pantalla
  // completamente distinta sin ejecutar el JSX del museo 3D de abajo.
  if (viewMode === 'admin') {
    // Barrera de seguridad: si el usuario NO tiene sesión activa en Supabase,
    // mostramos únicamente la pantalla de inicio de sesión (`LoginView`).
    if (!isAuthenticated) {
      return (
        <LoginView onBackToMuseum={() => navigateTo('/')} />
      );
    }

    // Si ya inició sesión, montamos el layout administrativo y renderizamos la pestaña activa
    // usando el patrón `{condicion && <Componente />}` (renderizado condicional en JSX).
    return (
      <AdminLayout
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
        }}
        onSignOut={handleSignOut}
        onLaunchExperience={handleLaunchExperienceFromAdmin}
      >
        {/* Pestaña 1: Panel principal con resumen y accesos rápidos */}
        {activeTab === 'dashboard' && (
          <DashboardView
            onNavigate={(tab) => setActiveTab(tab)}
            onLaunchExperience={handleLaunchExperienceFromAdmin}
          />
        )}
        {/* Pestaña 2: Administración del catálogo de libros recomendados */}
        {activeTab === 'books' && <BooksManagementView />}
        {/* Pestaña 3: Gestión de cuentas de administradores/bibliotecarios */}
        {activeTab === 'accounts' && <AccountsView />}
      </AdminLayout>
    );
  }

  // ============================================================================
  // RENDERIZADO PRINCIPAL: MUSEO VIRTUAL WIXÁRIKA 3D + INTERFAZ FLOTANTE (HUD)
  // ============================================================================
  // Contenedor raíz a pantalla completa (`100% x 100%`) con `position: 'relative'` para
  // servir de referencia a capas absolutas y `overflow: 'hidden'` para evitar barras de scroll.
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      {/* Escena 3D del Museo Wixarika (React Three Fiber + Three.js + WebXR).
          Se monta incluso mientras la portada está encima para que el entorno 3D se precargue
          y entre de inmediato cuando el visitante pulse "Experiencia 2D" o "Experiencia VR".
          Props clave:
          - vrMode / setVrMode: sincronizan el modo estereoscópico o WebXR.
          - onWebXRTriggerRef / onRecenterRef: refs donde la escena registra funciones invocables desde aquí.
          - showButtons / setShowButtons: muestran u ocultan los botones flotantes dentro del mundo 3D.
          - activeStation / onActiveStationChange: estación cultural enfocada actualmente.
          - onOpenBooksPanel / isBooksOpen / onToggleBooksOpen: puente con el panel lateral de libros.
          - showVRTutorial / onCloseVRTutorial: activa el tutorial 3D solo en modo VR.
          - experienceStart: contador que avisa a la cámara 2D cuándo volver a mirar a Bienvenida. */}
      <MuseumScene
        vrMode={vrMode}
        setVrMode={setVrMode}
        onWebXRTriggerRef={onWebXRTriggerRef}
        onRecenterRef={onRecenterRef}
        showButtons={showButtons}
        setShowButtons={setShowButtons}
        activeStation={activeStation}
        onActiveStationChange={handleStationChange}
        onOpenBooksPanel={handleOpenBooksPanel}
        isBooksOpen={isBooksOpen}
        onToggleBooksOpen={setIsBooksOpen}
        showVRTutorial={experience === 'vr' && tutorialOpen}
        experienceStart={experienceStart}
        onCloseVRTutorial={() => setTutorialOpen(false)}
      />

      {/* Panel Lateral de Libros Recomendados (Sprint 3).
          Recibe la estación activa, la lista completa `CULTURAL_STATIONS` para navegar entre ellas
          y el callback `onOpenCheckout` para pasar al resumen de préstamo en mostrador. */}
      <RecommendedBooksPanel
        isOpen={isBooksOpen}
        onClose={() => setIsBooksOpen(false)}
        activeStation={activeStation}
        allStations={CULTURAL_STATIONS}
        onSelectStation={handleStationChange}
        autoOpenOnFocus={autoOpenOnFocus}
        onOpenCheckout={() => setIsCheckoutOpen(true)}
      />

      {/* Pantalla de Salida con Resumen de Libros para Pedir en Mostrador (Sprint 5 - Luis Carlos Durán).
          Al terminar la visita (`onFinishVisit`), cierra tanto este modal como el panel lateral de libros. */}
      <CounterCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        onFinishVisit={() => {
          setIsCheckoutOpen(false);
          setIsBooksOpen(false);
        }}
      />

      {/* Pantalla de inicio: selector de experiencia VR / 2D (la escena 3D se precarga detrás).
          Solo se muestra cuando aún no se eligió experiencia (`experience === null`) y no estamos en VR. */}
      {experience === null && !vrMode && (
        <ExperienceLandingView
          onSelectExperience={handleSelectExperience}
          onLogin={() => navigateTo('/admin')}
          isAuthenticated={isAuthenticated}
          notice={landingNotice}
        />
      )}

      {/* Modo visor en celular: pedir girar a horizontal (iPhone no permite bloquear la orientación) */}
      {vrMode && <RotateDeviceHint />}

      {/* Experiencia 2D con mouse: aviso de clic para explorar / Esc para mostrar el cursor.
          Se oculta mientras el tutorial inicial está abierto para no encimar mensajes al visitante. */}
      {experience !== null && !vrMode && !tutorialOpen && <PointerLockHint />}

      {/* Pantalla de carga mientras llega el modelo 3D (si no, la escena se ve en negro).
          Solo aparece una vez que el visitante entra a una experiencia (`experience !== null`). */}
      {experience !== null && <ModelLoadingOverlay />}

      {/* Tutorial inicial de la Experiencia 2D: se muestra como overlay HTML en modo 2D */}
      {experience === '2d' && !vrMode && tutorialOpen && (
        <Tutorial2D onClose={() => setTutorialOpen(false)} />
      )}

      {/* Barra de Controles Superior (No VR).
          Se pinta encima del lienzo 3D cuando el usuario está dentro de la experiencia 2D.
          💡 TRUCO CSS MUY IMPORTANTE:
          - `env(safe-area-inset-*)` respeta el "notch" o isla dinámica de celulares modernos.
          - `pointerEvents: 'none'` hace que la barra invisible NO bloquee clics ni arrastres en el 3D;
            luego cada botón individual activa `pointerEvents: 'auto'` para sí recibir clics. */}
      {experience !== null && !vrMode && (
        <div
          style={{
            // Fija la barra respecto a la ventana del navegador
            position: 'fixed',
            // Al menos 16px o el margen seguro del dispositivo (notch)
            top: 'max(16px, env(safe-area-inset-top))',
            left: 'max(16px, env(safe-area-inset-left))',
            right: 'max(16px, env(safe-area-inset-right))',
            // Capa alta para flotar sobre el canvas 3D
            zIndex: 1000,
            // Flexbox horizontal: empuja el botón izquierdo y los derechos a extremos opuestos
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            // Deja pasar eventos del mouse/dedo a través de las zonas vacías hacia la escena 3D
            pointerEvents: 'none'
          }}
        >
          {/* El botón de administración se encuentra protegido y oculto para el público general.
              Solamente se muestra este acceso directo al panel cuando el administrador ya ha iniciado sesión previamente.
              Si NO está autenticado, renderizamos un `<div />` vacío para que `justifyContent: 'space-between'`
              siga manteniendo los botones de ayuda y menú principal alineados a la derecha. */}
          {isAuthenticated ? (
            <button
              onClick={() => navigateTo('/admin')}
              style={{
                padding: '9px 16px',
                fontSize: '13px',
                fontWeight: '700',
                color: '#f8fafc',
                background: 'rgba(11, 26, 48, 0.90)',
                border: '1px solid rgba(229, 160, 13, 0.8)',
                borderRadius: '24px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.4)',
                // Efecto vidrio esmerilado (glassmorphism) sobre el fondo 3D
                backdropFilter: 'blur(8px)',
                // Reactiva los clics únicamente sobre este botón
                pointerEvents: 'auto',
                transition: 'all 0.2s ease'
              }}
              title="Volver al Panel de Administración (/admin)"
            >
              {/* Ícono SVG vectorial inline de flecha hacia la izquierda */}
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#e5a00d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5"/>
                <path d="m12 19-7-7 7-7"/>
              </svg>
              <span>Panel Admin</span>
            </button>
          ) : (
            <div />
          )}

          {/* Grupo de botones en la esquina superior derecha ("Cómo usar" y "Menú principal") */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Botón para volver a abrir el tutorial en cualquier momento */}
          <button
            onClick={() => setTutorialOpen(true)}
            aria-label="Cómo usar"
            style={{
              height: '40px',
              padding: '0 14px',
              fontSize: '13px',
              fontWeight: '700',
              color: '#f8fafc',
              background: 'rgba(11, 26, 48, 0.90)',
              border: '1px solid rgba(229, 160, 13, 0.8)',
              borderRadius: '24px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.4)',
              backdropFilter: 'blur(8px)',
              pointerEvents: 'auto'
            }}
            title="Ver de nuevo cómo explorar el museo"
          >
            {/* Ícono SVG de signo de interrogación dentro de un círculo */}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e5a00d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <path d="M12 17h.01" />
            </svg>
            {/* Clases de Tailwind CSS: en pantallas muy angostas se oculta el texto y queda solo el ícono;
                a partir del breakpoint `sm` (640px) se muestra la etiqueta "Cómo usar" */}
            <span className="hidden sm:inline">Cómo usar</span>
          </button>

          {/* Botón dorado destacado para regresar al selector de experiencia (VR / 2D), arriba a la derecha */}
          <button
            onClick={() => setExperience(null)}
            style={{
              padding: '10px 18px',
              fontSize: '13px',
              fontWeight: '800',
              letterSpacing: '0.5px',
              textTransform: 'uppercase',
              color: '#0B1A30',
              background: 'linear-gradient(135deg, #f5b82e 0%, #E5A00D 100%)',
              border: '1px solid #fcd34d',
              borderRadius: '24px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(229, 160, 13, 0.4)',
              pointerEvents: 'auto',
              transition: 'all 0.2s ease'
            }}
            title="Volver al menú principal para elegir Experiencia VR o Experiencia 2D"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              {/* Ícono de casita (Lucide "house") */}
              <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
              <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            </svg>
            <span>Menú principal</span>
          </button>
          </div>
        </div>
      )}

      {/* Botón para salir del modo VR manual (en esquina superior izquierda, libre del botón capacitivo
          superior derecho del visor Homido Grab).
          - `data-vr-ui="true"` permite identificar este elemento como UI propia de VR si otro script lo consulta.
          - `zIndex: 10002` lo mantiene siempre accesible por encima de cualquier otra capa visual. */}
      {vrMode && (
        <button
          data-vr-ui="true"
          onClick={exitVR}
          style={{
            position: 'fixed',
            top: 'max(16px, env(safe-area-inset-top))',
            left: 'max(16px, env(safe-area-inset-left))',
            zIndex: 10002,
            padding: '8px 16px',
            fontSize: '13px',
            fontWeight: '600',
            color: '#e2e8f0',
            background: 'rgba(15, 23, 42, 0.75)',
            border: '1px solid rgba(255, 255, 255, 0.3)',
            borderRadius: '20px',
            cursor: 'pointer',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          {/* Ícono SVG de "X" para indicar cierre / salida */}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6 6 18" /><path d="m6 6 12 12" />
          </svg>
          Salir de VR
        </button>
      )}
    </div>
  );
}

/**
 * Componente raíz exportado por defecto (`export default`).
 * Envuelve `<AppContent />` dentro de `<AuthProvider>` para que toda la aplicación
 * (tanto el museo como el portal administrativo) tenga acceso reactivo al estado de
 * autenticación de Supabase mediante el hook `useAuth()`.
 */
export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
