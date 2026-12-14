/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Probando el Selector de Experiencias (VR vs 2D) y Soporte iOS/WebXR
 * Archivo: src/views/ExperienceLandingView.test.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! La pantalla de bienvenida de BiblioVR es
 * la puerta de entrada para todos los visitantes de la biblioteca: desde adultos
 * mayores en una PC de escritorio, hasta estudiantes con un celular Android o
 * iPhone dentro de un visor Cardboard/Homido Grab, o usuarios con lentes WebXR.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Este archivo concentra 3 grandes suites de pruebas (Vitest + React DOM en jsdom)
 * que garantizan que la entrada al museo funcione sin fricciones en CUALQUIER
 * dispositivo:
 * 1. **Pantalla de inicio y selector (`ExperienceLandingView` y `ExperienceSelector`)**:
 *    - Existen exactamente 2 experiencias: `'vr'` y `'2d'`.
 *    - El botón superior muestra "Iniciar sesión" si eres visitante, o "Panel Admin"
 *      si ya iniciaste sesión.
 *    - Tanto las tarjetas grandes como la variante `compact` del menú lateral
 *      notifican correctamente la elección (`'vr'` o `'2d'`).
 *    - Si el dispositivo NO soporta VR (`vrSupport="unsupported"`), la tarjeta VR
 *      aparece deshabilitada, opaca (`opacity-40`) y con un aviso claro, mientras
 *      que la Experiencia 2D sigue totalmente disponible.
 * 2. **Detección de hardware (`detectVRSupport`)**:
 *    - Prioriza WebXR nativo (`'webxr'`), cae a modo visor móvil (`'mobile'`) si
 *      hay sensores en celular, marca `'unsupported'` en PC sin WebXR, y aplica un
 *      timeout para jamás quedarse colgado si `navigator.xr.isSessionSupported`
 *      nunca responde.
 * 3. **Compatibilidad específica de iPhone / iPadOS (iOS Safari)**:
 *    - Detecta iPhone e iPadOS (incluso cuando iPadOS finge ser Macintosh táctil).
 *    - Clasifica un iPhone sin WebXR como `'mobile'` (modo visor estereoscópico).
 *    - Solicita el permiso de movimiento obligatorio en iOS 13+ (`requestMotionPermission`)
 *      y maneja `'granted'`, `'denied'` y `'not-required'` (Android).
 *    - Muestra en pantalla el aviso de permiso (`role="alert"`) y el consejo de
 *      "Agregar a pantalla de inicio" para ocultar las barras de Safari en visor.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - Inyección de un objeto `window` falso (`fakeWin`) para probar APIs del
 *   navegador (`navigator.xr`, `userAgent`, `matchMedia`, `DeviceOrientationEvent`)
 *   de forma 100% determinista sin necesitar un teléfono físico.
 * - Inspección de llamadas acumuladas con `onSelect.mock.calls` (comprobando el
 *   orden exacto de clics y argumentos recibidos).
 * - Importaciones dinámicas (`await import('../utils/vrSupport.js')`) dentro de
 *   pruebas asíncronas.
 * - Cómo probar protección contra promesas que nunca resuelven (`new Promise(() => {})`)
 *   pasando un timeout corto de 20 ms.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba `src/views/ExperienceLandingView.jsx` (pantalla principal de entrada).
 * - Prueba `src/components/ExperienceSelector.jsx` (tarjetas y variante compacta).
 * - Prueba `src/utils/vrSupport.js` (detección WebXR/móvil y permisos iOS).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES Y HELPERS DE RENDERIZADO EN JSDOM
// ----------------------------------------------------------------------------

// Herramientas de Vitest: suites (`describe`), casos (`it`), aserciones (`expect`),
// espías (`vi`) y limpieza posterior a cada prueba (`afterEach`).
import { describe, it, expect, vi, afterEach } from 'vitest';

// React (requerido para JSX) y `act` (sincroniza renders y eventos de clic antes de validar).
import React, { act } from 'react';

// `createRoot` monta nuestros componentes React dentro del DOM virtual de jsdom.
import { createRoot } from 'react-dom/client';

// Componente principal de la pantalla de bienvenida.
import { ExperienceLandingView } from './ExperienceLandingView.jsx';

// Componente selector reutilizable (tarjetas o barra compacta) y sus constantes públicas:
// - `EXPERIENCE_OPTIONS`: catálogo de experiencias disponibles (`vr`, `2d`).
// - `VR_UNSUPPORTED_MESSAGE`: texto explicativo mostrado cuando no hay soporte VR.
import { ExperienceSelector, EXPERIENCE_OPTIONS, VR_UNSUPPORTED_MESSAGE } from '../components/ExperienceSelector.jsx';

// Función asíncrona de detección de soporte VR (`'webxr' | 'mobile' | 'unsupported'`).
import { detectVRSupport } from '../utils/vrSupport.js';

// Habilita soporte oficial de `act(...)` en el entorno global de pruebas de React 18/19.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Referencias al `<div>` contenedor y a la raíz React activas durante la prueba en curso.
let container;
let root;

// Helper `render(element)`: crea un `<div>` nuevo, lo agrega al `document.body`,
// monta ahí el árbol React dentro de `act(...)` y retorna el contenedor.
const render = (element) => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(element));
  return container;
};

// Helper `findButton(text)`: convierte el NodeList de `<button>` en un arreglo real
// con el operador spread (`[...]`) y devuelve el primer botón cuyo texto contenga `text`.
const findButton = (text) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent.includes(text));

// Limpieza automática después de cada prueba: desmontamos React y retiramos el `<div>`
// del documento (con `?.` porque algunas pruebas puras no llaman a `render`).
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
});

// ----------------------------------------------------------------------------
// 2. SUITE 1: PANTALLA DE INICIO Y SELECTOR DE EXPERIENCIA (VR / 2D)
// ----------------------------------------------------------------------------

describe('Pantalla de inicio: selector de experiencia', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1.1: Exactamente dos opciones configuradas (`vr` y `2d`)
  // --------------------------------------------------------------------------
  it('ofrece exactamente dos experiencias: VR y 2D', () => {
    // Extraemos el `id` de cada opción y comprobamos que sean solo `['vr', '2d']` en ese orden.
    expect(EXPERIENCE_OPTIONS.map((o) => o.id)).toEqual(['vr', '2d']);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1.2: Presencia de ambas tarjetas y ubicación del botón de login
  // --------------------------------------------------------------------------
  it('muestra ambas tarjetas y el botón "Iniciar sesión" arriba', () => {
    // Renderizamos la vista sin sesión iniciada.
    render(<ExperienceLandingView onSelectExperience={() => {}} onLogin={() => {}} />);
    // Deben existir ambos botones principales para elegir experiencia.
    expect(findButton('Experiencia VR')).toBeDefined();
    expect(findButton('Experiencia 2D')).toBeDefined();
    // Buscamos el botón "Iniciar sesión"...
    const login = findButton('Iniciar sesión');
    // ...confirmamos que existe...
    expect(login).toBeDefined();
    // ...y que su ancestro más cercano `<header>` existe (`closest('header')`), validando
    // que efectivamente está ubicado en la barra superior.
    expect(login.closest('header')).not.toBeNull();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1.3: Eventos de clic en tarjetas y en botón de inicio de sesión
  // --------------------------------------------------------------------------
  it('notifica la experiencia elegida y el clic en iniciar sesión', () => {
    // Creamos funciones espía para registrar qué callbacks dispara la vista.
    const onSelect = vi.fn();
    const onLogin = vi.fn();
    // Renderizamos con `vrSupport="webxr"` para que el botón VR esté habilitado.
    render(<ExperienceLandingView onSelectExperience={onSelect} onLogin={onLogin} vrSupport="webxr" />);

    // Simulamos los 3 clics del usuario envueltos en `act(...)`.
    act(() => findButton('Experiencia 2D').click());
    act(() => findButton('Experiencia VR').click());
    act(() => findButton('Iniciar sesión').click());

    // `onSelect.mock.calls` guarda un arreglo con los argumentos de cada invocación:
    // primero debió llamarse con `'2d'` y después con `'vr'`.
    expect(onSelect.mock.calls).toEqual([['2d'], ['vr']]);
    // El callback de login debió dispararse exactamente 1 vez.
    expect(onLogin).toHaveBeenCalledTimes(1);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1.4: Cambio de etiqueta del botón superior cuando ya hay sesión
  // --------------------------------------------------------------------------
  it('con sesión iniciada el botón superior lleva al Panel Admin', () => {
    // Pasamos la prop booleana `isAuthenticated` (equivale a `isAuthenticated={true}`).
    render(<ExperienceLandingView onSelectExperience={() => {}} onLogin={() => {}} isAuthenticated />);
    // Ahora debe mostrarse "Panel Admin" en lugar de "Iniciar sesión".
    expect(findButton('Panel Admin')).toBeDefined();
    expect(findButton('Iniciar sesión')).toBeUndefined();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1.5: Variante compacta usada en el menú lateral del panel admin
  // --------------------------------------------------------------------------
  it('la variante compacta (menú lateral del admin) también lanza VR o 2D', () => {
    // Creamos un espía para recibir la experiencia elegida.
    const onSelect = vi.fn();
    // Montamos `<ExperienceSelector variant="compact" />` con soporte VR móvil habilitado.
    render(<ExperienceSelector variant="compact" onSelect={onSelect} vrSupport="mobile" />);
    // En la variante compacta los botones llevan textos cortos ("VR" y "2D").
    act(() => findButton('VR').click());
    act(() => findButton('2D').click());
    // Verificamos que ambos clics emitieron `'vr'` y `'2d'` en ese orden.
    expect(onSelect.mock.calls).toEqual([['vr'], ['2d']]);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1.6: Comportamiento accesible cuando el dispositivo NO soporta VR
  // --------------------------------------------------------------------------
  it('si el dispositivo no soporta VR, la tarjeta VR queda opaca, deshabilitada y con el aviso encima', () => {
    // Espía para asegurar que hacer clic en la tarjeta VR deshabilitada NO dispara nada.
    const onSelect = vi.fn();
    // Renderizamos la pantalla de bienvenida con `vrSupport="unsupported"`.
    render(<ExperienceLandingView onSelectExperience={onSelect} onLogin={() => {}} vrSupport="unsupported" />);
    // Obtenemos el botón correspondiente a la tarjeta VR.
    const vrBtn = findButton('Experiencia VR');
    // El atributo nativo `disabled` debe ser `true` (impide clics y avisa a lectores de pantalla).
    expect(vrBtn.disabled).toBe(true);
    // Visualmente aplica la clase Tailwind `opacity-40` para verse atenuada/inactiva.
    expect(vrBtn.className).toContain('opacity-40');
    // Debe mostrarse el mensaje explicativo `VR_UNSUPPORTED_MESSAGE` para orientar al visitante.
    expect(container.textContent).toContain(VR_UNSUPPORTED_MESSAGE);
    // Intentamos pulsar VR (no debe hacer nada) y luego 2D (sí debe funcionar).
    act(() => vrBtn.click());
    act(() => findButton('Experiencia 2D').click());
    // Solo debe haberse registrado la llamada de `'2d'`.
    expect(onSelect.mock.calls).toEqual([['2d']]);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1.7: La variante compacta también respeta `vrSupport="unsupported"`
  // --------------------------------------------------------------------------
  it('el selector compacto del admin también deshabilita VR si no hay soporte', () => {
    render(<ExperienceSelector variant="compact" onSelect={() => {}} vrSupport="unsupported" />);
    // El botón VR queda deshabilitado...
    expect(findButton('VR').disabled).toBe(true);
    // ...mientras que el botón 2D permanece siempre activo.
    expect(findButton('2D').disabled).toBe(false);
  });
});

// ----------------------------------------------------------------------------
// 3. SUITE 2: DETECCIÓN DE CAPACIDADES VR (`detectVRSupport`)
// ----------------------------------------------------------------------------

describe('detectVRSupport', () => {
  // Fábrica de objetos `window` simulados: nos permite combinar libremente si hay
  // `navigator.xr` y si el dispositivo parece móvil (Android + `matchMedia` táctil) o PC Linux.
  const fakeWin = ({ xr, mobile }) => ({
    navigator: { xr, userAgent: mobile ? 'Mozilla/5.0 (Linux; Android 14) Mobile' : 'Mozilla/5.0 (X11; Linux x86_64)' },
    DeviceOrientationEvent: function DeviceOrientationEvent() {},
    matchMedia: () => ({ matches: Boolean(mobile) })
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2.1: Prioridad máxima a WebXR inmersivo nativo
  // --------------------------------------------------------------------------
  it('prioriza WebXR inmersivo cuando está disponible', async () => {
    // Simulamos que `navigator.xr.isSessionSupported('immersive-vr')` resuelve `true`.
    const xr = { isSessionSupported: vi.fn().mockResolvedValue(true) };
    // Debe clasificar el dispositivo como `'webxr'`.
    expect(await detectVRSupport(fakeWin({ xr }))).toBe('webxr');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2.2: Respaldo a modo visor móvil cuando no hay WebXR pero sí sensores
  // --------------------------------------------------------------------------
  it('usa el modo visor de celular cuando no hay WebXR pero sí sensores móviles', async () => {
    // Sin `xr` pero con `mobile: true`, debe devolver `'mobile'` (modo Cardboard / Homido).
    expect(await detectVRSupport(fakeWin({ mobile: true }))).toBe('mobile');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2.3: Protección por timeout ante APIs WebXR colgadas
  // --------------------------------------------------------------------------
  it('no se queda esperando si isSessionSupported nunca responde', async () => {
    // Creamos una Promesa que nunca se resuelve ni rechaza (simulando un navegador trabado).
    const xr = { isSessionSupported: () => new Promise(() => {}) };
    // Pasamos `20` ms como segundo argumento (timeout de prueba): tras 20 ms debe rendirse
    // y devolver `'unsupported'` en vez de congelar la pantalla de inicio para siempre.
    expect(await detectVRSupport(fakeWin({ xr, mobile: false }), 20)).toBe('unsupported');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2.4: Computadora de escritorio sin soporte WebXR
  // --------------------------------------------------------------------------
  it('marca como no soportado un escritorio sin WebXR', async () => {
    // `isSessionSupported` responde `false` y el dispositivo NO es móvil (`mobile: false`).
    const xr = { isSessionSupported: vi.fn().mockResolvedValue(false) };
    // Resultado esperado: `'unsupported'`.
    expect(await detectVRSupport(fakeWin({ xr, mobile: false }))).toBe('unsupported');
  });
});

// ----------------------------------------------------------------------------
// 4. SUITE 3: COMPATIBILIDAD ESPECÍFICA CON IPHONE E IPADOS (IOS SAFARI)
// ----------------------------------------------------------------------------

describe('Compatibilidad iPhone (iOS Safari)', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 3.1: Detección precisa de iPhone e iPadOS (`isIOSDevice`)
  // --------------------------------------------------------------------------
  it('detecta iPhone e iPadOS (que se anuncia como Macintosh táctil)', async () => {
    // Importamos dinámicamente `isIOSDevice` desde `vrSupport.js`.
    const { isIOSDevice } = await import('../utils/vrSupport.js');
    // Un iPhone estándar anuncia "iPhone" directamente en su `userAgent` -> `true`.
    expect(isIOSDevice({ navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)' } })).toBe(true);
    // Desde iPadOS 13, Safari se identifica como "Macintosh" (`platform: 'MacIntel'`), pero
    // delata que es iPad porque reporta pantalla multitáctil (`maxTouchPoints > 1`) -> `true`.
    expect(isIOSDevice({ navigator: { userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 } })).toBe(true);
    // Un teléfono Android NO debe detectarse como dispositivo iOS -> `false`.
    expect(isIOSDevice({ navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14)', platform: 'Linux armv8l' } })).toBe(false);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3.2: iPhone sin WebXR entra como modo visor (`'mobile'`)
  // --------------------------------------------------------------------------
  it('un iPhone sin WebXR se considera compatible en modo visor (Homido / Cardboard)', async () => {
    // Construimos un objeto `window` típico de iOS Safari (sin `navigator.xr`, con giroscopio).
    const win = {
      navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile/15E148' },
      DeviceOrientationEvent: function DeviceOrientationEvent() {},
      matchMedia: () => ({ matches: true })
    };
    // Aunque Safari no tiene WebXR, BiblioVR usa `StereoVRManager` + giroscopio -> `'mobile'`.
    expect(await detectVRSupport(win)).toBe('mobile');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3.3: Solicitud de permiso de sensores en iOS 13+ (`requestMotionPermission`)
  // --------------------------------------------------------------------------
  it('pide el permiso de movimiento de iOS 13+ y reporta el rechazo', async () => {
    // Importamos dinámicamente la utilidad de permiso de movimiento.
    const { requestMotionPermission } = await import('../utils/vrSupport.js');
    // Caso 1: iPhone donde el usuario acepta el diálogo -> `requestPermission` resuelve `'granted'`.
    const granted = { DeviceOrientationEvent: { requestPermission: vi.fn().mockResolvedValue('granted') } };
    // Caso 2: iPhone donde el usuario rechaza el permiso -> resuelve `'denied'`.
    const denied = { DeviceOrientationEvent: { requestPermission: vi.fn().mockResolvedValue('denied') } };
    // Caso 3: Android/otros navegadores donde `requestPermission` ni siquiera existe -> no se requiere.
    const android = { DeviceOrientationEvent: function DeviceOrientationEvent() {} };
    // Validamos los tres resultados devueltos por `requestMotionPermission`.
    expect(await requestMotionPermission(granted)).toBe('granted');
    expect(await requestMotionPermission(denied)).toBe('denied');
    expect(await requestMotionPermission(android)).toBe('not-required');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3.4: Mensajes de ayuda para usuarios de iPhone en la pantalla inicial
  // --------------------------------------------------------------------------
  it('muestra el aviso del permiso y el consejo de pantalla de inicio en iPhone', () => {
    // Renderizamos la bienvenida simulando un iPhone que mostró un aviso de permiso (`notice`)
    // y el consejo de instalar la app en pantalla de inicio (`showIOSTip`) para pantalla completa.
    render(
      <ExperienceLandingView
        onSelectExperience={() => {}}
        onLogin={() => {}}
        vrSupport="mobile"
        notice="Para la Experiencia VR necesitamos acceso al movimiento del teléfono."
        showIOSTip
      />
    );
    // El aviso debe renderizarse dentro de un bloque accesible `role="alert"` con el mensaje esperado.
    expect(container.querySelector('[role="alert"]').textContent).toContain('acceso al movimiento');
    // Y el consejo para ocultar las barras de Safari debe mencionar "Agregar a pantalla de inicio".
    expect(container.textContent).toContain('Agregar a pantalla de inicio');
  });
});
