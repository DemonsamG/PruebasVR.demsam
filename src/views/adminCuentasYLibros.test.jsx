/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Probando Pantalla de Inicio, Roles de Cuentas y Mapeo a Supabase
 * Archivo: src/views/adminCuentasYLibros.test.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! En BiblioVR existen reglas de negocio y
 * de diseño institucional muy concretas que protegen tanto la identidad de la
 * biblioteca como la seguridad de los datos:
 * 1. En la pantalla de inicio (`ExperienceLandingView`), los 4 logos oficiales
 *    deben ir en el encabezado (`<header>`) en un orden exacto (CECAN, Solón
 *    Argüello, TecNM e ITT), y las tarjetas no deben repetir el texto antiguo
 *    "Entrar al museo".
 * 2. En el sistema de cuentas (`LoginView` y `accountService`), nadie puede
 *    auto-registrarse: ÚNICAMENTE el administrador (`admin`) puede crear
 *    cuentas para bibliotecarios o personal, y los datos de perfil se leen de
 *    las columnas reales de Supabase (`role` y `full_name`).
 * 3. Al guardar libros en Supabase (`inventoryService`), no debemos mandar un
 *    `id` local inventado (lo genera la base de datos como UUID), ni un
 *    `cultura_id` que no sea UUID válido, pero sí campos como `recomendado` y
 *    `sinopsis`.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Es una suite integral de pruebas unitarias y de componentes React (Vitest +
 * React DOM en jsdom) que valida esas tres áreas críticas en segundos cada vez
 * que ejecutamos `npm test`.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - Cómo mockear un React Context (`vi.mock('../context/AuthContext', ...)`)
 *   para renderizar vistas como `<LoginView />` sin conectarse a Supabase real.
 * - Cómo crear un mini-helper `render(el)` reutilizable con `createRoot` y
 *   `act()`, acompañado de `afterEach(...)` para limpiar el DOM después de cada
 *   prueba (evitando fugas entre tests).
 * - Consultas al DOM real en pruebas (`querySelector`, `querySelectorAll`,
 *   `textContent`) combinadas con expresiones regulares (`toMatch` / `not.toMatch`).
 * - Pruebas de promesas rechazadas en Vitest usando `await expect(...).rejects.toThrow()`.
 * - Validación parcial de objetos con `.toMatchObject({...})` para comprobar
 *   las columnas transformadas antes de enviarlas a PostgreSQL/Supabase.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba `src/views/ExperienceLandingView.jsx` (pantalla de bienvenida).
 * - Prueba `src/views/LoginView.jsx` (inicio de sesión administrativo).
 * - Prueba `src/services/accountService.js` (permisos de roles y creación de cuentas).
 * - Prueba `src/services/inventoryService.js` (mapeo de libros hacia Supabase).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES Y MOCK DEL CONTEXTO DE AUTENTICACIÓN
// ----------------------------------------------------------------------------

// Importamos utilidades de Vitest:
// - `describe`, `it`, `expect`: definen suites, casos de prueba y aserciones.
// - `vi`: permite crear mocks de módulos (`vi.mock`) y funciones espía (`vi.fn`).
// - `afterEach`: gancho del ciclo de vida que corre automáticamente al terminar CADA `it(...)`.
import { describe, it, expect, vi, afterEach } from 'vitest';

// Importamos React (necesario para JSX en este archivo) y `act` (garantiza que
// todos los renders y efectos se apliquen por completo antes de inspeccionar el DOM).
import React, { act } from 'react';

// `createRoot` es la API moderna de React 18/19 para montar un árbol JSX en un contenedor HTML.
import { createRoot } from 'react-dom/client';

// Mockeamos `AuthContext` para que cualquier componente que llame a `useAuth()`
// (como `<LoginView />`) reciba funciones espía inofensivas y un usuario sin sesión (`null`),
// sin intentar abrir conexiones reales a Supabase durante las pruebas.
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ signIn: vi.fn(), resetPassword: vi.fn(), user: null, profile: null })
}));

// Importamos las vistas React que vamos a renderizar y comprobar en el DOM:
// - `LoginView`: formulario de acceso para bibliotecarios y administradores.
// - `ExperienceLandingView` y su constante `INSTITUTION_LOGOS`: pantalla inicial del museo.
import { LoginView } from './LoginView.jsx';
import { ExperienceLandingView, INSTITUTION_LOGOS } from './ExperienceLandingView.jsx';

// Importamos las funciones de lógica de cuentas y permisos desde `accountService.js`:
// - `canCreateAccounts`: indica si un rol tiene permiso para dar de alta usuarios.
// - `createAccount`: crea una cuenta en Supabase (aquí probamos que falle seguro sin backend).
// - `resolveRole` y `resolveDisplayName`: extraen el rol y nombre desde un registro `profiles`.
import { canCreateAccounts, createAccount, resolveRole, resolveDisplayName } from '../services/accountService.js';

// Importamos funciones de transformación y validación de IDs de `inventoryService.js`:
// - `toDatabaseRow`: convierte un objeto libro de la UI al formato de columnas de Supabase.
// - `isDatabaseId`: distingue un UUID real de PostgreSQL de un identificador local de ejemplo.
import { toDatabaseRow, isDatabaseId } from '../services/inventoryService.js';

// ----------------------------------------------------------------------------
// 2. INFRAESTRUCTURA DE RENDERIZADO Y LIMPIEZA DEL DOM (JSDOM)
// ----------------------------------------------------------------------------

// Indicamos a React que estamos en un entorno de pruebas compatible con `act(...)`.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Variables compartidas por el helper `render` y el gancho `afterEach` para desmontar
// limpiamente el último componente renderizado.
let container;
let root;

// Pequeña función auxiliar `render(el)` (similar a la idea detrás de Testing Library):
// crea un `<div>` fresco, lo agrega al `document.body`, monta ahí el elemento React `el`
// dentro de `act(...)` y devuelve el contenedor para hacer consultas con `querySelector`.
const render = (el) => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(el));
  return container;
};

// Después de cada prueba individual, desmontamos React (si se llegó a montar `root`)
// y eliminamos el `<div>` del DOM usando encadenamiento opcional (`?.`), para que
// las pruebas que no llaman a `render` (pruebas puras) tampoco fallen al limpiar.
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
});

// ----------------------------------------------------------------------------
// 3. SUITE 1: PANTALLA DE INICIO (LOGOS INSTITUCIONALES Y TEXTOS)
// ----------------------------------------------------------------------------

describe('Pantalla de inicio', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1.1: Orden oficial de los 4 logos y ubicación exclusiva en `<header>`
  // --------------------------------------------------------------------------
  it('logos en el header, en orden CECAN, Solón Argüello, TecNM e ITT', () => {
    // Verificamos que el arreglo `INSTITUTION_LOGOS` mantenga exactamente las 4 rutas
    // de imagen en el orden protocolario acordado con la biblioteca e instituciones.
    expect(INSTITUTION_LOGOS.map((l) => l.src)).toEqual([
      './texturas/logo_cecan_horizontal.png',
      './texturas/logo_solon_arguello_bienvenida.png',
      './texturas/logo_tecnm.png',
      './texturas/logo_itt_bienvenida.png'
    ]);
    // Montamos la pantalla de inicio pasando callbacks vacíos y soporte VR `"webxr"`.
    render(<ExperienceLandingView onSelectExperience={() => {}} onLogin={() => {}} vrSupport="webxr" />);
    // Buscamos la etiqueta semántica `<header>` dentro del contenedor renderizado.
    const header = container.querySelector('header');
    // Debe haber exactamente 4 etiquetas `<img>` (los 4 logos) dentro del `<header>`...
    expect(header.querySelectorAll('img')).toHaveLength(4);
    // ...y 0 imágenes dentro de `<main>` (confirmando que los logos no se duplicaron abajo).
    expect(container.querySelectorAll('main img')).toHaveLength(0);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1.2: Redacción limpia sin el antiguo texto "Entrar al museo"
  // --------------------------------------------------------------------------
  it('las tarjetas ya no dicen "Entrar al museo"', () => {
    // Renderizamos la pantalla de inicio completa.
    render(<ExperienceLandingView onSelectExperience={() => {}} onLogin={() => {}} vrSupport="webxr" />);
    // Comprobamos con una expresión regular insensible a mayúsculas (`/i`) que el texto
    // visible del contenedor NO contenga la frase obsoleta "Entrar al museo".
    expect(container.textContent).not.toMatch(/Entrar al museo/i);
  });
});

// ----------------------------------------------------------------------------
// 4. SUITE 2: SEGURIDAD DE CUENTAS Y ROLES DE USUARIO
// ----------------------------------------------------------------------------

describe('Cuentas: solo el administrador las crea', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 2.1: La vista de login no tiene botón de auto-registro público
  // --------------------------------------------------------------------------
  it('el inicio de sesión no ofrece crear cuenta', () => {
    // Renderizamos `<LoginView />` simulando la prop para volver al museo.
    render(<LoginView onBackToMuseum={() => {}} />);
    // No debe aparecer ningún texto de "Crear cuenta" ni "Regístrate" en la pantalla.
    expect(container.textContent).not.toMatch(/Crear cuenta|Regístrate/i);
    // En cambio, sí debe mostrarse el botón/encabezado principal de acceso al sistema.
    expect(container.textContent).toMatch(/Ingresar al Sistema/);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2.2: Control de permisos por rol (`canCreateAccounts`)
  // --------------------------------------------------------------------------
  it('solo el rol admin puede crear cuentas', () => {
    // El rol `'admin'` sí tiene permiso (`true`).
    expect(canCreateAccounts('admin')).toBe(true);
    // Un `'bibliotecario'` NO puede crear cuentas nuevas (`false`).
    expect(canCreateAccounts('bibliotecario')).toBe(false);
    // Un `'lector'` tampoco puede crear cuentas (`false`).
    expect(canCreateAccounts('lector')).toBe(false);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2.3: Lectura de columnas reales de la tabla `profiles` en Supabase
  // --------------------------------------------------------------------------
  it('lee el rol y el nombre de las columnas reales de profiles (role y full_name)', () => {
    // Verificamos que `resolveRole` lea la propiedad `role` del perfil para distintos roles.
    expect(resolveRole({ role: 'lector' }, null)).toBe('lector');
    expect(resolveRole({ role: 'admin' }, null)).toBe('admin');
    // Verificamos que `resolveDisplayName` extraiga `full_name` (nombre completo en la BD).
    expect(resolveDisplayName({ full_name: 'Ana López' }, null)).toBe('Ana López');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2.4: Manejo seguro cuando Supabase no está configurado (entorno de test)
  // --------------------------------------------------------------------------
  it('sin servicio disponible (pruebas) no intenta crear la cuenta', async () => {
    // Como `createAccount` es asíncrona (devuelve una Promesa), usamos `await expect(...).rejects.toThrow()`
    // para verificar que rechaza limpiamente con un error al no haber cliente de Supabase activo.
    await expect(createAccount({ fullName: 'A', email: 'a@b.mx', password: '123456' })).rejects.toThrow();
  });
});

// ----------------------------------------------------------------------------
// 5. SUITE 3: MAPEO DE INVENTARIO HACIA LA BASE DE DATOS (SUPABASE)
// ----------------------------------------------------------------------------

describe('Inventario -> base de datos', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 3.1: Conversión de objeto UI a fila PostgreSQL (`toDatabaseRow`)
  // --------------------------------------------------------------------------
  it('no manda id (lo genera Supabase) y sí manda recomendado y sinopsis', () => {
    // Pasamos un libro de ejemplo tal como viene del formulario de React (con `id` local `'lib-1'`,
    // `anio` como texto `'2020'` y `cultura_id` no-UUID `'x'`).
    const row = toDatabaseRow({ id: 'lib-1', titulo: 'T', autor: 'A', stock: 2, disponible: true, anio: '2020', recomendado: false, sinopsis: 'S', cultura_id: 'x' });
    // `id` debe omitirse (`undefined`) para que Supabase genere automáticamente su UUID.
    expect(row.id).toBeUndefined();
    // Como `'x'` no es un UUID válido, `cultura_id` se normaliza a `null` para evitar error SQL.
    expect(row.cultura_id).toBeNull(); // un id local no es UUID válido
    // Verificamos los campos mapeados clave: `anio` se convierte a número en la columna `anio_publicacion`,
    // y se preservan intactos `titulo`, `recomendado` y `sinopsis`.
    expect(row).toMatchObject({ titulo: 'T', anio_publicacion: 2020, recomendado: false, sinopsis: 'S' });
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3.2: Detección de UUID real vs. identificador local (`isDatabaseId`)
  // --------------------------------------------------------------------------
  it('distingue ids de la base de datos de ids locales', () => {
    // Un UUID v4 estándar (como los de PostgreSQL/Supabase) se reconoce como ID de base de datos (`true`).
    expect(isDatabaseId('31941e66-2db5-451c-9cea-fa7abd84106c')).toBe(true);
    // Un slug local de respaldo como `'lib-wix-relatos-huicholes'` se identifica como local (`false`).
    expect(isDatabaseId('lib-wix-relatos-huicholes')).toBe(false);
  });
});
