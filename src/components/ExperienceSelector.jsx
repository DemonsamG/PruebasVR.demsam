/*
 * ============================================================================
 * 🎬 EPISODIO: Selector de Experiencia VR vs 2D — src/components/ExperienceSelector.jsx
 * ============================================================================
 *
 * ¡Hola y bienvenido a este episodio! En BiblioVR (Museo Virtual Wixárika),
 * los visitantes de la biblioteca pueden entrar desde dispositivos muy distintos:
 * unos traen visor de realidad virtual (como lentes WebXR o un celular dentro de
 * un Homido Grab / Cardboard) y otros simplemente usan una computadora de escritorio
 * o su teléfono en pantalla normal.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Este componente reutilizable ofrece las dos puertas de entrada al museo:
 * 1. **Experiencia VR (`'vr'`)**: inmersiva, controlada con la mirada o botón del visor.
 * 2. **Experiencia 2D (`'2d'`)**: directa en pantalla con mouse o dedo, sin visor.
 *
 * Lo mejor de este diseño es que un MISMO componente soporta dos apariencias
 * distintas mediante la prop `variant`:
 * - `variant="cards"` (por defecto): dos tarjetas grandes, accesibles y con letra
 *   clara pensadas para visitantes de biblioteca (incluidos adultos mayores) en
 *   la pantalla de bienvenida.
 * - `variant="compact"`: un control compacto de dos botones lado a lado que cabe
 *   perfectamente dentro del menú lateral oscuro (`tone="dark"`) o en tarjetas
 *   blancas del panel administrativo (`tone="light"`).
 *
 * Además, detecta automáticamente si el dispositivo actual soporta VR: cuando
 * NO es compatible (ej. una PC de escritorio sin visor), deshabilita la opción VR
 * y explica claramente por qué ("No compatible con este dispositivo").
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * 1. UI guiada por datos (`EXPERIENCE_OPTIONS`): definir las opciones en un arreglo
 *    para no duplicar lógica entre la versión compacta y la versión en tarjetas.
 * 2. Custom Hook (`useVRSupport`) + Inyección opcional por prop (`vrSupport`)
 *    usando el operador de coalescencia nula (`??`) para facilitar las pruebas
 *    unitarias en Vitest sin depender de un navegador real.
 * 3. Valores por defecto en props desestructuradas (`variant = 'cards'`, `tone = 'dark'`).
 * 4. Accesibilidad (a11y): `role="group"`, `aria-label`, `aria-describedby`,
 *    `role="status"`, `focus-visible:ring-*` y `type="button"`.
 * 5. Trucos de Tailwind CSS: `group` + `group-hover:scale-105` para animar un hijo
 *    al pasar el mouse por el botón padre, y `pointer-events-none` en overlays.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Se usa en `src/views/ExperienceLandingView.jsx` (`variant="cards"`) como
 *   pantalla de bienvenida principal del museo.
 * - Se usa en `src/components/AdminLayout.jsx` (`variant="compact"`, `tone="dark"`)
 *   y en `src/views/DashboardView.jsx` (`variant="compact"`, `tone="light"`).
 * - Consulta la compatibilidad VR con `useVRSupport` desde `src/utils/vrSupport.js`.
 * - Sus constantes (`EXPERIENCE_OPTIONS`, `VR_UNSUPPORTED_MESSAGE`) y comportamiento
 *   se verifican en pruebas automatizadas (Vitest).
 * ============================================================================
 */

// --- IMPORTACIONES ---
// Importamos React para escribir JSX.
import React from 'react';
// Importamos tres íconos claros de `lucide-react`:
// - `Glasses`: lentes de realidad virtual para la opción VR.
// - `Monitor`: pantalla para la opción 2D.
// - `Ban`: símbolo de no disponible para el aviso cuando el dispositivo no soporta VR.
import { Glasses, Monitor, Ban } from 'lucide-react';
// Custom hook que detecta asíncronamente si el navegador soporta `'webxr'`, `'mobile'` o `'unsupported'`.
import { useVRSupport } from '../utils/vrSupport.js';

// ----------------------------------------------------------------------------
// 1. CATÁLOGO DE EXPERIENCIAS Y CONSTANTES COMPARTIDAS
// ----------------------------------------------------------------------------

/**
 * Opciones de experiencia del Museo Virtual Wixárika.
 * - 'vr': recorrido inmersivo con visor (Homido Grab / Cardboard) o lentes WebXR.
 * - '2d': recorrido en pantalla (computadora, tableta o celular) sin visor.
 */
// Exportamos este arreglo como constante para que tanto este componente como pruebas o
// vistas puedan consultar la fuente única de verdad de los modos disponibles.
export const EXPERIENCE_OPTIONS = [
  {
    // Identificador interno que se pasa al callback `onSelect(opt.id)`.
    id: 'vr',
    // Etiqueta corta mostrada en el control compacto y en la píldora superior de la tarjeta.
    tag: 'VR',
    // Título principal en la tarjeta grande.
    title: 'Experiencia VR',
    // Explicación sencilla pensada para visitantes sin conocimientos técnicos.
    description: 'Con visor o lentes de realidad virtual. Navegas con la mirada o el botón del visor.',
    // Referencia al componente de ícono de `lucide-react` (sin instanciarlo todavía).
    icon: Glasses
  },
  {
    id: '2d',
    tag: '2D',
    title: 'Experiencia 2D',
    description: 'En la pantalla de tu computadora o celular, sin visor. Navegas con el mouse o el dedo.',
    icon: Monitor
  }
];

/**
 * Selector de experiencia (VR / 2D).
 * variant="cards": dos tarjetas grandes para la pantalla de inicio.
 * variant="compact": control segmentado (tone="dark" en el menú lateral, "light" en tarjetas blancas).
 */
// Mensaje centralizado que se muestra como tooltip (modo compacto) o insignia central (modo tarjetas)
// cuando el dispositivo actual no tiene visor WebXR ni sensores móviles para VR.
export const VR_UNSUPPORTED_MESSAGE = 'No compatible con este dispositivo';

// ----------------------------------------------------------------------------
// 2. COMPONENTE PRINCIPAL `ExperienceSelector`
// ----------------------------------------------------------------------------
// Props que acepta:
// - `onSelect`: callback llamado con `'vr'` o `'2d'` cuando el usuario elige una opción.
// - `variant`: `'cards'` (por defecto) o `'compact'`.
// - `tone`: `'dark'` (por defecto, pensado para fondos oscuros) o `'light'` (fondos claros), usado en `compact`.
// - `vrSupport`: opcional; permite inyectar un estado fijo (`'webxr'`, `'mobile'`, `'unsupported'`) en tests.
export function ExperienceSelector({ onSelect, variant = 'cards', tone = 'dark', vrSupport }) {
  // vrSupport se puede inyectar (pruebas); si no, se detecta en el navegador.
  // Llamamos siempre al hook `useVRSupport()` en el nivel superior (regla obligatoria de los hooks de React).
  const detected = useVRSupport();
  // Operador nullish coalescing (`??`): usa `vrSupport` si nos pasaron un valor distinto de `null`/`undefined`;
  // en caso contrario, usa el resultado real `detected` del navegador.
  const support = vrSupport ?? detected;
  // Helper conciso: solo se deshabilita la opción `'vr'` y únicamente cuando confirmamos `'unsupported'`
  // (mientras está en `'checking'`, el botón sigue habilitado para no parpadear ni bloquear sin motivo).
  const isDisabled = (id) => id === 'vr' && support === 'unsupported';

  // --------------------------------------------------------------------------
  // 3. VARIANTE COMPACTA (CONTROL SEGMENTADO PARA SIDEBAR / TARJETAS ADMIN)
  // --------------------------------------------------------------------------
  // Si el padre pidió `variant="compact"`, hacemos un retorno temprano con el diseño de dos botones pequeños.
  if (variant === 'compact') {
    // Bandera booleana para alternar colores entre fondo oscuro (sidebar) y fondo claro (dashboard).
    const isDark = tone === 'dark';
    return (
      // `role="group"` y `aria-label` informan a tecnologías asistivas que ambos botones forman un mismo grupo.
      <div
        role="group"
        aria-label="Abrir el museo"
        className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${
          isDark ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200'
        }`}
      >
        {/* Recorremos las dos experiencias (`vr` y `2d`) para pintar cada botón del control segmentado */}
        {EXPERIENCE_OPTIONS.map((opt) => {
          // Guardamos el componente de ícono con inicial mayúscula para poder renderizarlo como `<Icon />`.
          const Icon = opt.icon;
          return (
            <button
              // Identificador estable para la reconciliación de listas de React.
              key={opt.id}
              // `type="button"` evita que envíe un formulario por accidente si se coloca dentro de un `<form>`.
              type="button"
              // Deshabilita el botón a nivel nativo HTML (impide clics y avisa a lectores de pantalla).
              disabled={isDisabled(opt.id)}
              // Encadenamiento opcional `onSelect?.(...)`: solo ejecuta el callback si fue proporcionado.
              onClick={() => onSelect?.(opt.id)}
              // Tooltip nativo al dejar el puntero encima: explica por qué está bloqueado o qué hace el modo.
              title={isDisabled(opt.id) ? VR_UNSUPPORTED_MESSAGE : opt.description}
              // Clases dinámicas: color de texto según `isDark`, y estilo atenuado (`opacity-40 cursor-not-allowed`)
              // o interacción dorada al pasar el cursor (`hover:bg-[#E5A00D]`) según si está deshabilitado.
              className={`flex flex-col items-center justify-center gap-1 py-2.5 rounded-lg text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A00D] transition-colors ${
                isDark ? 'text-white' : 'text-[#0B1A30]'
              } ${
                isDisabled(opt.id)
                  ? 'opacity-40 cursor-not-allowed'
                  : 'hover:bg-[#E5A00D] hover:text-[#0B1A30] cursor-pointer'
              }`}
            >
              <Icon size={18} />
              <span>{opt.tag}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 4. VARIANTE TARJETAS GRANDES (PANTALLA DE BIENVENIDA DEL MUSEO)
  // --------------------------------------------------------------------------
  // Rejilla responsiva: 1 columna en celulares (`grid-cols-1`) y 2 columnas desde pantallas `sm:` en adelante.
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 w-full">
      {EXPERIENCE_OPTIONS.map((opt) => {
        // Extraemos el componente de ícono y evaluamos una sola vez si esta tarjeta está deshabilitada.
        const Icon = opt.icon;
        const disabled = isDisabled(opt.id);
        return (
          // Contenedor `relative` para poder superponer encima el aviso de "No compatible" con `absolute inset-0`.
          <div key={opt.id} className="relative">
            {/* Toda la tarjeta es un `<button>` grande y fácil de tocar para cualquier visitante */}
            <button
              type="button"
              disabled={disabled}
              // Accesibilidad: cuando está deshabilitado, vincula el botón con el `id` del aviso inferior
              // para que un lector de pantalla lea automáticamente el motivo de la deshabilitación.
              aria-describedby={disabled ? `exp-${opt.id}-unsupported` : undefined}
              onClick={() => onSelect?.(opt.id)}
              // La clase `group` permite que los hijos reaccionen al hover de esta tarjeta (ej. `group-hover:scale-105`).
              // Cuando está deshabilitada, aplicamos `opacity-40 grayscale`; cuando no, elevación suave al pasar el cursor.
              className={`group w-full h-full text-left p-6 sm:p-8 rounded-2xl bg-[#fbf7ee] border-2 border-[#c69214]/50 shadow-xl transition-all duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#E5A00D]/60 ${
                disabled
                  ? 'opacity-40 cursor-not-allowed grayscale'
                  : 'hover:border-[#E5A00D] hover:-translate-y-1 hover:shadow-2xl cursor-pointer'
              }`}
            >
              {/* Fila superior de la tarjeta: ícono grande en cuadro azul marino + píldora "VR" o "2D" */}
              <div className="flex items-center justify-between">
                <span className="flex items-center justify-center w-14 h-14 rounded-xl bg-[#0B1A30] text-[#E5A00D] group-hover:scale-105 transition-transform">
                  <Icon size={30} />
                </span>
                <span className="px-3 py-1 rounded-full bg-[#E5A00D]/15 text-[#78350f] text-sm font-extrabold tracking-wider">
                  {opt.tag}
                </span>
              </div>
              {/* Título claro y grande de la experiencia */}
              <h2 className="mt-5 text-2xl font-extrabold text-[#1c1917]">{opt.title}</h2>
              {/* Breve descripción en lenguaje cotidiano de cómo se controla este modo */}
              <p className="mt-2 text-sm leading-relaxed text-[#44403c]">{opt.description}</p>
            </button>

            {/* Aviso encima de la tarjeta opaca cuando el dispositivo no soporta VR.
                `pointer-events-none` evita que esta capa interfiera con eventos del puntero,
                y `absolute inset-0 flex items-center justify-center` la centra exactamente sobre la tarjeta. */}
            {disabled && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                <p
                  // Coincide con el `aria-describedby` del botón de arriba para accesibilidad completa.
                  id={`exp-${opt.id}-unsupported`}
                  role="status"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0B1A30] text-white text-sm sm:text-base font-bold shadow-xl border border-[#E5A00D]/70 text-center"
                >
                  <Ban size={18} className="text-[#E5A00D] shrink-0" />
                  {VR_UNSUPPORTED_MESSAGE}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Exportación por defecto adicional para permitir importar sin llaves si algún módulo lo prefiere.
export default ExperienceSelector;
