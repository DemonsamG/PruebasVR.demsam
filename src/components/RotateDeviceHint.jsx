/**
 * ============================================================================
 * 🎬 EPISODIO: Aviso para Girar el Celular en VR (RotateDeviceHint.jsx)
 * ============================================================================
 *
 * ¡Hola! En este episodio te explico cómo resolvemos un problema súper común
 * cuando creamos experiencias de Realidad Virtual en navegadores móviles para
 * **BiblioVR (Museo Virtual Wixárika)**.
 *
 * 📌 ¿Qué hace este archivo y por qué existe?
 * Para usar un celular dentro de un visor VR (tipo Cardboard con pantalla
 * dividida izquierda/derecha), el teléfono DEBE estar en posición horizontal
 * (landscape). En Android el navegador suele permitir bloquear la orientación
 * automáticamente, pero **en iPhone (iOS Safari) Apple no permite bloquear la
 * orientación por código**.
 * Por eso existe `RotateDeviceHint`: detecta cuándo un teléfono táctil está en
 * vertical (portrait) y muestra una pantalla amigable con un ícono claro que
 * pide al visitante girar su teléfono antes de meterlo al visor. En cuanto lo
 * gira a horizontal, el aviso desaparece automáticamente.
 *
 * 🧠 Conceptos clave que aprendes aquí:
 * - **Media Queries desde JavaScript (`window.matchMedia`)**: cómo preguntar al
 *   navegador reglas de CSS como orientación vertical y puntero táctil
 *   (`(orientation: portrait) and (pointer: coarse)`).
 * - **Hook `useState` con inicializador perezoso**: pasar la función
 *   `matchesPortrait` sin paréntesis para que se evalúe solo al montar.
 * - **Hook `useEffect` y limpieza de eventos (`return () => ...`)**: suscribirse
 *   a cambios de orientación en tiempo real y desuscribirse al desmontar para
 *   evitar fugas de memoria ("memory leaks").
 * - **Compatibilidad retroactiva con Safari antiguo**: usar `addEventListener`
 *   cuando existe, y caer a `addListener` en Safari < 14.
 * - **Accesibilidad (`role="alert"`)**: indicar que es una instrucción urgente.
 *
 * 🔗 ¿Cómo se conecta con el resto del proyecto?
 * - Se monta en `src/App.jsx` únicamente cuando el usuario está en modo visor VR:
 *   `{vrMode && <RotateDeviceHint />}`.
 * - Usa `z-[10001]` para colocarse incluso por encima de la escena estereoscópica
 *   y otros overlays si el teléfono está girado verticalmente.
 * ============================================================================
 */

// Importamos React y dos hooks fundamentales:
// - `useState`: para recordar si el dispositivo está actualmente en vertical (`isPortrait`).
// - `useEffect`: para escuchar en tiempo real cuando el visitante gira el teléfono.
import React, { useEffect, useState } from 'react';

// Consulta de medios CSS (Media Query) que combina DOS condiciones con `and`:
// 1. `(orientation: portrait)`: la altura de la pantalla es mayor que el ancho (teléfono vertical).
// 2. `(pointer: coarse)`: el dispositivo usa un puntero "grueso" (el dedo en pantalla táctil),
//    así evitamos molestar a alguien en una computadora de escritorio con ventana angosta.
const PORTRAIT_QUERY = '(orientation: portrait) and (pointer: coarse)';

// Función auxiliar segura para saber si ahora mismo se cumple la media query.
// Verificamos `typeof window !== 'undefined'` y `typeof window.matchMedia === 'function'`
// porque en pruebas unitarias (Vitest/Node) o entornos sin navegador completo podrían no existir.
// Si ambos existen, `.matches` nos devuelve `true` (vertical en táctil) o `false`.
const matchesPortrait = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(PORTRAIT_QUERY).matches;

/**
 * Aviso a pantalla completa para el modo visor en celular cuando el teléfono está vertical.
 * Android bloquea la orientación a horizontal automáticamente; iPhone no lo permite,
 * así que se le pide al visitante girar el teléfono antes de colocarlo en el visor.
 */
// Definimos y exportamos el componente `RotateDeviceHint`.
export function RotateDeviceHint() {
  // Estado booleano `isPortrait` que indica si debemos mostrar el aviso.
  // Al pasar `matchesPortrait` (la referencia a la función, sin ejecutarla con `()`),
  // React la ejecuta una sola vez en el primer renderizado para obtener el valor inicial.
  const [isPortrait, setIsPortrait] = useState(matchesPortrait);

  // `useEffect` con arreglo de dependencias vacío `[]` se ejecuta UNA vez cuando
  // el componente aparece en pantalla, y su función de retorno se ejecuta al desmontarlo.
  useEffect(() => {
    // Cláusula de guarda: si no estamos en un navegador con `matchMedia`, no hacemos nada.
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;

    // Creamos un objeto `MediaQueryList` (`mql`) que observa nuestra regla `PORTRAIT_QUERY`.
    const mql = window.matchMedia(PORTRAIT_QUERY);

    // Función manejadora que sincroniza el estado de React con el valor actual de `mql.matches`.
    const update = () => setIsPortrait(mql.matches);

    // Llamamos `update()` inmediatamente por si la orientación cambió justo antes de montar el efecto.
    update();

    // Nos suscribimos a los cambios de la media query:
    // - Navegadores modernos soportan `mql.addEventListener('change', update)`.
    // - Safari anterior a la versión 14 solo tenía el método antiguo `mql.addListener`.
    //   El operador `?.` (optional chaining) evita errores si tampoco existiera.
    if (typeof mql.addEventListener === 'function') mql.addEventListener('change', update);
    else mql.addListener?.(update); // Safari < 14

    // Además escuchamos el evento clásico `orientationchange` en `window` como respaldo extra
    // en navegadores móviles que tardan en disparar `matchMedia`.
    window.addEventListener('orientationchange', update);

    // Función de limpieza ("cleanup"): cuando el usuario sale de modo VR y este componente
    // se desmonta, quitamos TODOS los listeners que registramos para no desperdiciar memoria.
    return () => {
      if (typeof mql.removeEventListener === 'function') mql.removeEventListener('change', update);
      else mql.removeListener?.(update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  // Si el teléfono ya está en horizontal (o es una PC con mouse), `isPortrait` es `false`
  // y devolvemos `null` para no estorbar la experiencia VR.
  if (!isPortrait) return null;

  // Si está en vertical, renderizamos la pantalla de aviso cubriendo toda la vista.
  return (
    // Contenedor de alerta a pantalla completa:
    // - `role="alert"`: informa de inmediato a lectores de pantalla que el usuario debe realizar una acción.
    // - `data-vr-ui="true"`: marca de interfaz 2D sobre la escena VR.
    // - `fixed inset-0 z-[10001]`: cubre toda la pantalla por encima de prácticamente cualquier otro elemento.
    // - `bg-[#0B1A30]/95`: azul marino institucional al 95% de opacidad para máxima legibilidad.
    <div
      role="alert"
      data-vr-ui="true"
      className="fixed inset-0 z-[10001] flex flex-col items-center justify-center gap-5 px-8 text-center bg-[#0B1A30]/95 text-white font-sans"
    >
      {/* Ícono SVG dibujado con líneas doradas (`stroke="#E5A00D"`) que representa un teléfono
          con una flecha curva indicando el giro. `aria-hidden="true"` lo oculta de lectores de pantalla
          porque el texto de abajo ya explica exactamente qué hacer. */}
      <svg
        width="72"
        height="72"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#E5A00D"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {/* Silueta rectangular del cuerpo del teléfono con esquinas redondeadas (`rx="2"`) */}
        <rect x="7" y="2" width="10" height="20" rx="2" />
        {/* Pequeña línea inferior que simboliza la barra/botón de inicio del celular */}
        <path d="M11 18h2" />
        {/* Arco curvo izquierdo que sugiere el movimiento de rotación hacia horizontal */}
        <path d="M2.5 13a9.5 9.5 0 0 0 4 6" />
        {/* Punta de flecha al inicio del arco de giro */}
        <path d="M2 17.5 2.5 13l4 1" />
      </svg>

      {/* Encabezado corto, grande y en negrita (`text-2xl font-extrabold`), fácil de leer de un vistazo */}
      <p className="text-2xl font-extrabold">Gira tu teléfono</p>

      {/* Instrucción sencilla y amigable pensando en todo tipo de visitantes de la biblioteca */}
      <p className="max-w-xs text-base text-slate-200 leading-relaxed">
        Colócalo en horizontal y después ponlo dentro del visor para comenzar el recorrido.
      </p>
    </div>
  );
}

// Exportación por defecto complementaria a la exportación nombrada.
export default RotateDeviceHint;
