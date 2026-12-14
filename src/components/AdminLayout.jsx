/*
 * ============================================================================
 * 🎬 EPISODIO: Estructura del Panel Administrativo — src/components/AdminLayout.jsx
 * ============================================================================
 *
 * ¡Bienvenidos a este episodio! Cuando construyes una aplicación con varias
 * pantallas internas (Dashboard, Inventario de Libros, Cuentas), NO quieres
 * copiar y pegar el menú lateral y la barra superior en cada vista.
 * En React, la solución profesional es crear un componente de tipo "Layout"
 * (plantilla contenedora): ¡eso es exactamente `AdminLayout.jsx`!
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * `AdminLayout` envuelve todas las vistas del portal administrativo de BiblioVR
 * (`/admin`) y les da una carcasa visual uniforme y responsiva:
 * - Un menú lateral izquierdo (sidebar) azul marino (`#0B1A30`) con el logotipo,
 *   las pestañas de navegación según permisos, un acceso directo para abrir el
 *   museo en modo VR o 2D, y el botón de "Cerrar Sesión".
 * - En celulares y tablets pequeños, ese sidebar se convierte automáticamente en
 *   un cajón deslizable (drawer) con botón hamburguesa y fondo oscuro semitransparente.
 * - Una barra superior blanca (`<header>`) con el título dinámico de la pestaña
 *   activa y un avatar con las iniciales del usuario que abre el modal de perfil.
 * - Un área principal (`<main>`) con scroll independiente donde se pinta `children`
 *   (la vista activa en ese momento).
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * 1. Patrón "Layout Component" usando la prop especial `children` de React.
 * 2. Diseño responsivo móvil-primero (Mobile-First) con Tailwind CSS (`md:static`,
 *    `md:translate-x-0`, `md:hidden`, `sm:inline`) y transiciones suaves con
 *    `translate-x-0` / `-translate-x-full`.
 * 3. Inserción condicional de elementos dentro de un arreglo con el operador spread:
 *    `...(condicion ? [elemento] : [])`.
 * 4. Renderizado dinámico de componentes de ícono (`const Icon = item.icon; <Icon />`).
 * 5. Encadenamiento de métodos de strings y arrays para calcular iniciales de avatar
 *    (`.split(' ').map(...).slice(0, 2).join('').toUpperCase()`).
 * 6. Invocación segura de callbacks opcionales con `onLaunchExperience?.(mode)`.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lo utiliza `src/App.jsx` para envolver `<DashboardView>`, `<BooksManagementView>`
 *   y `<AccountsView>` según `activeTab`.
 * - Usa `<BiblioLogo>` (`./BiblioLogo.jsx`), `<UserProfileModal>` (`./UserProfileModal.jsx`)
 *   y `<ExperienceSelector variant="compact">` (`./ExperienceSelector.jsx`).
 * - Lee usuario y perfil desde `useAuth()` (`../context/AuthContext.jsx`) y resuelve
 *   permisos/rol/nombre con `../services/accountService`.
 * ============================================================================
 */

// --- IMPORTACIONES ---
// React y `useState` para controlar si el modal de perfil y el menú móvil están abiertos o cerrados.
import React, { useState } from 'react';
// Logotipo geométrico del rombo dorado de BiblioVR.
import { BiblioLogo } from './BiblioLogo.jsx';
// Ventana modal que muestra los datos del usuario conectado y su actividad.
import { UserProfileModal } from './UserProfileModal.jsx';
// Hook del contexto de autenticación para obtener el usuario actual y su perfil de Supabase.
import { useAuth } from '../context/AuthContext.jsx';
// Selector compacto (VR / 2D) incrustado en el menú lateral para saltar directo al museo.
import { ExperienceSelector } from './ExperienceSelector.jsx';
// Funciones de negocio compartidas para comprobar permisos y leer rol/nombre con respaldos seguros.
import { canCreateAccounts, resolveRole, resolveDisplayName } from '../services/accountService';
// Íconos vectoriales de `lucide-react` para las pestañas, cierre de sesión y menú móvil (hamburguesa / X).
import {
  LayoutGrid,
  BookOpen,
  UserPlus,
  LogOut,
  Menu,
  X
} from 'lucide-react';

// Definimos el componente `AdminLayout` desestructurando sus 5 props directamente en la firma:
// - `activeTab`: identificador de la pestaña actual (`'dashboard'`, `'books'` o `'accounts'`).
// - `onSelectTab`: función que avisa al padre (`App.jsx`) cuando el usuario cambia de pestaña.
// - `children`: cualquier JSX que el padre coloque dentro de `<AdminLayout>...</AdminLayout>`.
// - `onSignOut`: función para cerrar sesión al hacer clic en "Cerrar Sesión".
// - `onLaunchExperience`: función opcional que abre el museo en `'vr'` o `'2d'`.
export function AdminLayout({ activeTab, onSelectTab, children, onSignOut, onLaunchExperience }) {
  // --------------------------------------------------------------------------
  // 1. SESIÓN ACTUAL Y ESTADOS LOCALES DE INTERFAZ
  // --------------------------------------------------------------------------
  // Leemos el usuario autenticado y su fila de perfil desde `AuthContext`.
  const { user, profile } = useAuth();
  // Controla la visibilidad de `<UserProfileModal>` (inicia cerrado: `false`).
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  // Controla si el menú lateral deslizable está abierto en pantallas pequeñas (móvil).
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // --------------------------------------------------------------------------
  // 2. CÁLCULO DE ROL, NOMBRE E INICIALES PARA LA CABECERA
  // --------------------------------------------------------------------------
  // Obtenemos el código interno del rol (`'admin'`, `'bibliotecario'`, etc.).
  const role = resolveRole(profile, user);
  // Traducimos el código del rol a una etiqueta amigable en español usando operadores ternarios encadenados.
  const roleLabel =
    role === 'admin'
      ? 'Administrador'
      : role === 'bibliotecario'
      ? 'Bibliotecario'
      : 'Visitante';

  // Resolvemos el nombre completo visible del usuario (por ejemplo `"María López"` o `"Administrador"`).
  const displayName = resolveDisplayName(profile, user);

  // Iniciales para el avatar circular (por defecto "AD" de Administrador como en la maqueta).
  // Paso a paso cuando no es la cuenta demo:
  // 1. `displayName.split(' ')` separa el nombre por espacios -> `['María', 'López']`
  // 2. `.map((n) => n[0])` toma la primera letra de cada palabra -> `['M', 'L']`
  // 3. `.slice(0, 2)` se queda máximo con 2 letras (para que quepan bien en el círculo)
  // 4. `.join('')` las une en un texto -> `'ML'`
  // 5. `.toUpperCase()` las pasa a mayúsculas y `|| 'AD'` actúa como red de seguridad si quedara vacío.
  const initials =
    user?.email === 'demo@bibliovr.com'
      ? 'AD'
      : displayName
          .split(' ')
          .map((n) => n[0])
          .slice(0, 2)
          .join('')
          .toUpperCase() || 'AD';

  // --------------------------------------------------------------------------
  // 3. CONFIGURACIÓN DEL MENÚ DE NAVEGACIÓN (DATA-DRIVEN)
  // --------------------------------------------------------------------------
  // En lugar de escribir tres botones casi idénticos a mano, definimos un arreglo con los datos
  // de cada pestaña (id, texto visible y componente de ícono) y lo recorremos abajo con `.map()`.
  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutGrid
    },
    {
      id: 'books',
      label: 'Inventario de Libros',
      icon: BookOpen
    },
    // Solo el administrador ve la creación de cuentas.
    // 💡 TRUCO DE JS: `...(condición ? [item] : [])` expande el elemento dentro del arreglo
    // únicamente si `canCreateAccounts(role)` es verdadero; si es falso, expande un arreglo vacío (no agrega nada).
    ...(canCreateAccounts(role) ? [{ id: 'accounts', label: 'Cuentas', icon: UserPlus }] : [])
  ];

  // Función auxiliar que devuelve el título grande de la barra superior según la pestaña activa.
  // Usar `switch` con `default` garantiza que siempre haya un título válido aunque llegue un valor inesperado.
  const getPageTitle = (tab) => {
    switch (tab) {
      case 'dashboard':
        return 'Panel de Control General';
      case 'books':
        return 'Inventario de Libros — Culturas Vivas';
      case 'accounts':
        return 'Cuentas del Panel';
      default:
        return 'Panel de Control General';
    }
  };

  // Manejador al pulsar una pestaña del menú:
  // 1. Notifica al componente padre qué pestaña se eligió.
  // 2. Cierra automáticamente el cajón móvil para que el usuario vea enseguida la nueva pantalla.
  const handleTabClick = (tabId) => {
    onSelectTab(tabId);
    setMobileMenuOpen(false);
  };

  // --------------------------------------------------------------------------
  // 4. ESTRUCTURA VISUAL DEL LAYOUT (SIDEBAR + CONTENIDO + MODAL)
  // --------------------------------------------------------------------------
  return (
    // Contenedor a pantalla completa (`h-screen w-full`) dividido en dos columnas con Flexbox (`flex`):
    // a la izquierda el sidebar y a la derecha el área principal. `overflow-hidden` evita doble scroll.
    <div className="flex h-screen w-full bg-[#F4F6F9] overflow-hidden select-none font-sans text-slate-800">
      {/* ======================================================== */}
      {/* SIDEBAR LATERAL IZQUIERDO (AZUL MARINO #0B1A30)           */}
      {/* ======================================================== */}
      {/* En móvil es `fixed` flotando encima (`z-50`) y se desliza con `translate-x-0` / `-translate-x-full`.
          A partir del tamaño mediano (`md:static md:translate-x-0`), pasa a ocupar su columna fija a la izquierda. */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0B1A30] text-white flex flex-col transition-transform duration-300 ease-in-out md:static md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Cabecera del Sidebar con Logotipo de Rombo Dorado */}
        <div className="h-20 px-6 flex items-center justify-between border-b border-slate-800/60">
          <div className="flex items-center gap-3">
            {/* Componente SVG del logotipo con tamaño de 32px */}
            <BiblioLogo size={32} />
            <span className="font-extrabold text-lg tracking-tight text-white">
              BiblioVR <span className="font-medium text-slate-300">Admin</span>
            </span>
          </div>
          {/* Botón "X" para cerrar el menú deslizable; `md:hidden` lo oculta en pantallas de escritorio */}
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden text-slate-400 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* Menú de Navegación Vertical (`flex-1` ocupa todo el alto disponible y empuja el footer hacia abajo) */}
        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          {/* Recorremos `navItems` para pintar cada botón de pestaña */}
          {navItems.map((item) => {
            // En JSX los nombres de componentes deben empezar con MAYÚSCULA (`Icon`),
            // por eso asignamos `item.icon` a `const Icon` antes de renderizar `<Icon />`.
            const Icon = item.icon;
            // Comprobamos si esta pestaña es la que está abierta actualmente.
            const isActive = activeTab === item.id;
            return (
              <button
                // `key` única por elemento para que React sincronice correctamente la lista.
                key={item.id}
                onClick={() => handleTabClick(item.id)}
                // Si está activa, resaltamos el botón en dorado (`#E5A00D`) con texto azul marino;
                // si no, queda transparente con efecto sutil al pasar el cursor (`hover:bg-white/10`).
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-bold transition-all duration-150 cursor-pointer text-left ${
                  isActive
                    ? 'bg-[#E5A00D] text-[#0B1A30] shadow-md shadow-amber-500/20'
                    : 'text-white hover:bg-white/10 hover:text-amber-300'
                }`}
              >
                {/* `shrink-0` evita que el ícono se encoja si la etiqueta es larga */}
                <Icon size={19} className="shrink-0" />
                {/* `truncate` añade puntos suspensivos si el texto llegara a desbordar el ancho */}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          {/* Selector de experiencia del museo (reemplaza al antiguo "Prototipo VR") */}
          <div className="pt-5 mt-3 border-t border-slate-800/80">
            <p className="px-1 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Abrir museo
            </p>
            {/* Reutilizamos `ExperienceSelector` en su variante compacta (dos botones VR / 2D).
                Al elegir uno, cerramos el menú móvil e invocamos `onLaunchExperience?.(mode)` de forma segura. */}
            <ExperienceSelector
              variant="compact"
              onSelect={(mode) => {
                setMobileMenuOpen(false);
                onLaunchExperience?.(mode);
              }}
            />
          </div>
        </nav>

        {/* Footer del Sidebar con botón Cerrar Sesión */}
        <div className="p-4 border-t border-slate-800/80">
          <button
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-rose-300 hover:bg-rose-950/40 transition-colors cursor-pointer"
          >
            <LogOut size={16} />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Backdrop (velo oscuro) para móviles cuando el sidebar está abierto:
          al tocar fuera del menú, `onClick` cierra el cajón deslizante. */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
        />
      )}

      {/* ======================================================== */}
      {/* CONTENIDO PRINCIPAL Y BARRA SUPERIOR                     */}
      {/* ======================================================== */}
      {/* 💡 TIP DE CSS FLEXBOX: `min-w-0` es clave en contenedores `flex-1` para que
          tablas o textos anchos dentro de `children` puedan encogerse o hacer scroll
          sin empujar la pantalla hacia los lados. */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
        {/* Barra Superior Header (`shrink-0` mantiene su altura fija de 80px / `h-20`) */}
        <header className="h-20 bg-white border-b border-slate-200/80 px-6 sm:px-8 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            {/* Botón hamburguesa visible solo en móvil (`md:hidden`) para abrir el sidebar */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg md:hidden"
              // Etiqueta accesible para lectores de pantalla, ya que el botón solo contiene un ícono.
              aria-label="Abrir menú"
            >
              <Menu size={22} />
            </button>
            {/* Título dinámico de la sección actual obtenido con `getPageTitle(activeTab)` */}
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B1A30] tracking-tight">
              {getPageTitle(activeTab)}
            </h2>
          </div>

          {/* Perfil de Usuario Superior Derecho: al hacer clic abre el modal de perfil y actividad */}
          <div
            onClick={() => setProfileModalOpen(true)}
            className="flex items-center gap-3 cursor-pointer p-1.5 rounded-xl hover:bg-slate-50 transition-colors"
            title="Ver panel de usuario y registros"
          >
            {/* Etiqueta de rol oculta en celulares muy pequeños (`hidden sm:inline`) para ahorrar espacio */}
            <span className="text-sm font-medium text-slate-500 hidden sm:inline">
              {roleLabel}
            </span>
            {/* Avatar circular idéntico al de la maqueta ("AD") con las iniciales calculadas arriba */}
            <div className="w-9 h-9 rounded-full bg-[#0B1A30] text-[#E5A00D] border-2 border-[#E5A00D]/40 font-black text-xs flex items-center justify-center shadow-xs">
              {initials}
            </div>
          </div>
        </header>

        {/* Área de Visualización con Scroll independiente (`flex-1 overflow-y-auto`) */}
        <main className="flex-1 overflow-y-auto p-6 sm:p-8">
          {/* Centramos el contenido con un ancho máximo elegante (`max-w-7xl mx-auto`) */}
          <div className="max-w-7xl mx-auto">
            {/* Aquí React inyecta la vista hija activa: DashboardView, BooksManagementView o AccountsView */}
            {children}
          </div>
        </main>
      </div>

      {/* Modal de Perfil y Registro de Actividad: siempre montado y controlado por `isOpen` */}
      <UserProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />
    </div>
  );
}

// Exportación por defecto adicional para flexibilidad al importar el layout.
export default AdminLayout;
