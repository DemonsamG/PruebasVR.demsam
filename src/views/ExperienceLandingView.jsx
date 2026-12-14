/*
 * ============================================================================
 * 🎬 EPISODIO: src/views/ExperienceLandingView.jsx — LA PORTADA DE BIENVENIDA
 * ============================================================================
 * ¡Hola y bienvenido a este episodio del Museo Virtual Wixárika (BiblioVR)!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Cuando una persona abre el Museo Virtual Wixárika (ya sea en una computadora
 * de la biblioteca, un celular o un visor de Realidad Virtual), lo primero que
 * ve es esta pantalla de bienvenida. Aquí elige con letras grandes y claras si
 * desea entrar en "Experiencia VR" (con visor) o en "Experiencia 2D" (pantalla
 * normal).
 *
 * Además, ocurre un truco de rendimiento genial: mientras el visitante lee esta
 * portada y elige su modo, detrás de este fondo semitransparente con efecto
 * vidrio esmerilado (`backdrop-blur-md`) ya se está precargando la escena 3D
 * del museo para que el inicio se sienta instantáneo.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Datos separados de la vista (`INSTITUTION_LOGOS`): cómo guardar una lista
 *    de configuración en un arreglo exportado y pintarla dinámicamente con
 *    `.map()` en lugar de repetir 4 etiquetas `<img>` casi idénticas.
 * 2. Props con valores por defecto en React (`isAuthenticated = false`,
 *    `notice = ''`, `showIOSTip = isIOSDevice() && !isStandaloneDisplay()`):
 *    cómo hacer un componente flexible y fácil de probar en tests unitarios.
 * 3. Accesibilidad web (ARIA): uso de `role="dialog"`, `aria-modal="true"`,
 *    `aria-labelledby` y `role="alert"` para lectores de pantalla.
 * 4. Renderizado condicional en JSX:
 *    - Operador ternario (`condicion ? A : B`) para cambiar ícono y texto del
 *      botón entre "Panel Admin" e "Iniciar sesión".
 *    - Operador lógico AND (`condicion && (...)`) para mostrar alertas o el
 *      consejo especial de iPhone solo cuando corresponde.
 * 5. Diseño responsivo con Tailwind CSS (`sm:...`): primero diseñamos para
 *    celulares pequeños y luego escalamos tamaños y espaciados desde `640px`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Se renderiza desde `src/App.jsx` cuando `experience === null && !vrMode`.
 * - Usa `isIOSDevice` e `isStandaloneDisplay` de `src/utils/vrSupport.js` para
 *   detectar si el visitante está en Safari de iPhone sin instalar como PWA.
 * - Inserta el componente reutilizable `<ExperienceSelector variant="cards" />`
 *   desde `src/components/ExperienceSelector.jsx`, que pinta las dos tarjetas
 *   grandes (VR y 2D).
 * - Exporta `INSTITUTION_LOGOS` para que también pueda consultarse o validarse
 *   desde pruebas automatizadas.
 * ============================================================================
 */

// Importamos React para construir el componente funcional y usar JSX.
import React from 'react';
// Importamos íconos vectoriales ligeros desde la librería `lucide-react`:
// - LogIn: ícono de puerta/flecha para "Iniciar sesión".
// - LayoutGrid: ícono de cuadrícula para "Panel Admin" cuando ya hay sesión activa.
// - AlertTriangle: triángulo de advertencia para avisos importantes (p. ej. permisos denegados).
// - Share: ícono de "Compartir" para guiar a usuarios de iPhone (iOS Safari).
import { LogIn, LayoutGrid, AlertTriangle, Share } from 'lucide-react';
// Helpers de compatibilidad VR/móvil:
// - `isIOSDevice()`: detecta si el visitante usa un iPhone/iPad.
// - `isStandaloneDisplay()`: detecta si la app se abrió instalada en pantalla de inicio (PWA).
import { isIOSDevice, isStandaloneDisplay } from '../utils/vrSupport.js';
// Componente reutilizable que dibuja los botones/tarjetas para elegir Experiencia VR o 2D.
import { ExperienceSelector } from '../components/ExperienceSelector.jsx';

/**
 * Logos institucionales del header, en este orden: CECAN, Solón Argüello, TecNM e ITT.
 * Van juntos sobre una franja clara, arriba a la izquierda, en la misma fila que "Iniciar sesión".
 * La altura se ajusta por logo para que todos se vean del mismo tamaño (cada imagen trae distinto margen).
 *
 * 💡 BUENA PRÁCTICA: Exportamos este arreglo como constante (`export const`) para
 * mantener el orden oficial de las instituciones en un solo lugar, reutilizarlo en
 * `.map()` y permitir que los tests unitarios verifiquen que están los 4 logos.
 * Cada objeto describe:
 * - `src`: ruta relativa a la carpeta `public/texturas/`.
 * - `alt`: texto alternativo accesible (descriptivo para lectores de pantalla y SEO).
 * - `className`: altura responsiva en Tailwind (primero móvil `h-5`/`h-6`/`h-7`, luego `sm:h-11`..`sm:h-14`).
 */
export const INSTITUTION_LOGOS = [
  // 1. Consejo Estatal para la Cultura y las Artes de Nayarit (formato horizontal más ancho)
  {
    src: './texturas/logo_cecan_horizontal.png',
    alt: 'Consejo Estatal para la Cultura y las Artes de Nayarit (CECAN)',
    className: 'h-5 sm:h-11'
  },
  // 2. Biblioteca Pública Central Estatal Solón Argüello (sede del proyecto BiblioVR)
  {
    src: './texturas/logo_solon_arguello_bienvenida.png',
    alt: 'Biblioteca Pública Central Estatal Solón Argüello',
    className: 'h-6 sm:h-12'
  },
  // 3. Tecnológico Nacional de México (TecNM)
  { src: './texturas/logo_tecnm.png', alt: 'Tecnológico Nacional de México', className: 'h-6 sm:h-12' },
  // 4. Instituto Tecnológico de Tepic (ITT) — ligeramente más alto por su margen interno
  { src: './texturas/logo_itt_bienvenida.png', alt: 'Instituto Tecnológico de Tepic', className: 'h-7 sm:h-14' }
];

/**
 * Pantalla de inicio: el visitante elige cómo recorrer el museo (VR o 2D).
 * Se muestra siempre al entrar a la app, encima de la escena 3D que se precarga detrás.
 * Header: logos institucionales a la izquierda y acceso al login del panel administrativo a la derecha.
 *
 * Props que recibe este componente (desestructuradas directamente en los parámetros):
 * - `onSelectExperience`: callback que recibe `'vr'` o `'2d'` cuando el visitante elige una tarjeta.
 * - `onLogin`: callback ejecutado al pulsar el botón superior derecho (navega a `/admin`).
 * - `isAuthenticated = false`: indica si un administrador ya inició sesión (cambia etiqueta e ícono).
 * - `vrSupport`: objeto opcional con información de soporte VR que se reenvía a `<ExperienceSelector />`.
 * - `notice = ''`: texto de alerta opcional (ej. si el usuario denegó el giroscopio en iOS).
 * - `showIOSTip`: booleano calculado por defecto solo en dispositivos iOS abiertos en el navegador
 *   normal (es decir, que aún NO fueron agregados a la pantalla de inicio como app).
 */
export function ExperienceLandingView({
  onSelectExperience,
  onLogin,
  isAuthenticated = false,
  vrSupport,
  notice = '',
  showIOSTip = isIOSDevice() && !isStandaloneDisplay()
}) {
  return (
    // Contenedor modal a pantalla completa (`fixed inset-0` = top/right/bottom/left en 0):
    // - `z-[2000]`: capa muy alta para cubrir el canvas 3D y la barra superior normal.
    // - `overflow-y-auto`: permite hacer scroll vertical en pantallas pequeñas si el contenido es alto.
    // - `bg-[#0B1A30]/85 backdrop-blur-md`: azul marino institucional al 85% de opacidad con desenfoque
    //   de fondo, dejando intuir sutilmente el museo 3D que ya está cargando detrás.
    // - `role="dialog"`, `aria-modal="true"` y `aria-labelledby`: accesibilidad estándar de un diálogo modal
    //   vinculado al `<h1>` con `id="experience-landing-title"`.
    <div
      className="fixed inset-0 z-[2000] overflow-y-auto bg-[#0B1A30]/85 backdrop-blur-md font-sans"
      role="dialog"
      aria-modal="true"
      aria-labelledby="experience-landing-title"
    >
      {/* Barra superior: logos institucionales pegados a la izquierda, iniciar sesión a la derecha.
          `flex-wrap` permite que en celulares muy estrechos el botón baje limpiamente si no cabe. */}
      <header className="flex flex-wrap items-center justify-between gap-3 pl-2 pr-4 sm:pl-3 sm:pr-8 py-3">
        {/* Franja color crema (`bg-[#faf6eb]`) que agrupa los 4 logos institucionales con buen contraste */}
        <div className="inline-flex min-w-0 max-w-full items-center gap-2.5 rounded-2xl bg-[#faf6eb] px-3 py-2 shadow-lg sm:gap-6 sm:px-5 sm:py-2.5">
          {/* Recorremos `INSTITUTION_LOGOS` con `.map()` para renderizar cada imagen.
              - `key={logo.src}`: identificador único obligatorio en React al renderizar listas.
              - Template string `` `${logo.className} w-auto shrink object-contain` ``: combina la
                altura personalizada de cada logo con `object-contain` para que nunca se deforme.
              - `draggable="false"`: evita arrastrar accidentalmente las imágenes con el mouse o dedo. */}
          {INSTITUTION_LOGOS.map((logo) => (
            <img
              key={logo.src}
              src={logo.src}
              alt={logo.alt}
              className={`${logo.className} w-auto shrink object-contain`}
              draggable="false"
            />
          ))}
        </div>
        {/* Botón dorado de acceso administrativo (`type="button"` evita envíos accidentales de formulario).
            `ml-auto` lo empuja siempre a la derecha incluso si la barra hace salto de línea (`flex-wrap`).
            `focus-visible:ring-4` dibuja un halo de foco claro para usuarios que navegan con teclado. */}
        <button
          type="button"
          onClick={onLogin}
          className="ml-auto shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-bold text-[#0B1A30] bg-[#E5A00D] hover:bg-amber-400 shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/60 transition-colors cursor-pointer"
        >
          {/* Operador ternario #1: muestra ícono de panel si ya hay sesión, o de login si no */}
          {isAuthenticated ? <LayoutGrid size={17} /> : <LogIn size={17} />}
          {/* Operador ternario #2: cambia el texto visible según el estado de autenticación */}
          {isAuthenticated ? 'Panel Admin' : 'Iniciar sesión'}
        </button>
      </header>

      {/* Contenido central de la portada: ancho máximo `max-w-4xl`, centrado con `mx-auto` y texto centrado */}
      <main className="mx-auto w-full max-w-4xl px-4 sm:px-8 pt-4 sm:pt-6 pb-12 flex flex-col items-center text-center">
        {/* Sobretítulo (eyebrow) en dorado con letras separadas (`tracking-[0.2em]`) identificando la biblioteca */}
        <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-[#E5A00D]">
          Biblioteca Pública Central Estatal Solón Argüello
        </p>
        {/* Título principal con `id="experience-landing-title"` referenciado por el `aria-labelledby` del diálogo.
            Letra grande (`text-3xl sm:text-5xl`) pensando en visitantes de biblioteca y adultos mayores. */}
        <h1 id="experience-landing-title" className="mt-3 text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          Museo Virtual Wixárika
        </h1>
        {/* Pregunta breve y directa que guía la acción principal del visitante */}
        <p className="mt-4 text-base sm:text-lg text-slate-200 max-w-xl">
          ¿Cómo quieres recorrer el museo?
        </p>

        {/* Renderizado condicional de aviso/advertencia:
            Solo aparece si `notice` tiene texto (en JS una cadena no vacía es "truthy").
            `role="alert"` hace que los lectores de pantalla anuncien el aviso inmediatamente. */}
        {notice && (
          <div
            role="alert"
            className="mt-6 w-full max-w-2xl flex items-start gap-3 text-left px-4 py-3 rounded-xl bg-amber-50 border border-amber-300 text-[#78350f] text-sm leading-relaxed"
          >
            {/* Ícono de alerta con `shrink-0` para que nunca se aplaste cuando el texto ocupa varias líneas */}
            <AlertTriangle size={20} className="shrink-0 mt-0.5 text-[#b45309]" />
            <span>{notice}</span>
          </div>
        )}

        {/* Selector principal de experiencia (tarjetas grandes de "Experiencia VR" y "Experiencia 2D").
            Le pasamos `variant="cards"`, el callback `onSelectExperience` y la capacidad detectada `vrSupport`. */}
        <div className="mt-8 sm:mt-10 w-full">
          <ExperienceSelector variant="cards" onSelect={onSelectExperience} vrSupport={vrSupport} />
        </div>

        {/* Consejo específico para iPhone/iOS (cuando NO está abierto como app instalada en inicio):
            Safari en iPhone no soporta la Fullscreen API estándar, así que explicamos en una frase
            cómo agregar la web a la pantalla de inicio para disfrutar pantalla completa en el visor. */}
        {showIOSTip && (
          <p className="mt-8 flex items-start gap-2 text-left text-sm text-slate-200 max-w-xl px-4 py-3 rounded-xl bg-white/5 border border-white/10">
            <Share size={18} className="shrink-0 mt-0.5 text-[#E5A00D]" />
            <span>
              <strong className="text-white">En iPhone:</strong> para ver el museo en pantalla completa dentro del visor,
              toca <strong className="text-white">Compartir</strong> → «Agregar a pantalla de inicio» y ábrelo desde ese ícono.
            </span>
          </p>
        )}

        {/* Nota tranquilizadora al pie: recuerda al visitante que puede volver aquí cuando quiera */}
        <p className="mt-8 text-xs sm:text-sm text-slate-300 max-w-xl">
          Puedes cambiar de experiencia en cualquier momento con el botón "Menú principal".
        </p>
      </main>
    </div>
  );
}

// Exportación por defecto para permitir tanto `import { ExperienceLandingView }` como `import ExperienceLandingView`.
export default ExperienceLandingView;
