/**
 * ============================================================================
 * 🎬 EPISODIO: Pantalla de Carga del Modelo 3D (ModelLoadingOverlay.jsx)
 * ============================================================================
 *
 * ¡Hola! En este archivo construimos la **pantalla de carga** de BiblioVR
 * (Museo Virtual Wixárika).
 *
 * 📌 ¿Qué hace este archivo y por qué existe?
 * El edificio 3D del museo es un archivo `.glb` que pesa alrededor de 16 MB.
 * Si un visitante en la biblioteca abre la app con una conexión algo lenta y
 * no mostramos nada mientras se descarga, vería una pantalla negra pensando
 * que la aplicación se trabó.
 * Este componente se coloca encima de todo mientras dura la descarga, muestra
 * un spinner girando, cuántos megabytes (MB) van descargados y una barra de
 * progreso animada. En cuanto el modelo termina de bajar, desaparece solo.
 *
 * 🧠 Conceptos clave que aprendes aquí:
 * - **Custom Hooks en React**: cómo consumir `useMuseumModelProgress()` para
 *   reaccionar automáticamente cada vez que cambia el avance de una descarga.
 * - **Renderizado condicional con retorno temprano (`if (done) return null`)**:
 *   la forma más limpia en React de "no pintar nada en el DOM" cuando un aviso
 *   ya no es necesario.
 * - **Operadores ternarios anidados y matemáticas de porcentaje**: convertir
 *   bytes a megabytes (`bytes / (1024 * 1024)`) y limitar un porcentaje con
 *   `Math.min(100, ...)` para que la barra nunca se desborde.
 * - **Accesibilidad web (ARIA)**: atributos `role="status"`, `aria-live="polite"`
 *   y `aria-hidden="true"` para que lectores de pantalla anuncien el estado sin
 *   molestar al usuario.
 * - **Tailwind CSS**: utilidades para capas fijas a pantalla completa
 *   (`fixed inset-0`), flexbox, animaciones (`animate-spin`) y transiciones.
 *
 * 🔗 ¿Cómo se conecta con el resto del proyecto?
 * - Se importa y renderiza en `src/App.jsx` cuando el visitante entra a una
 *   experiencia (`{experience !== null && <ModelLoadingOverlay />}`).
 * - Obtiene su estado en tiempo real del servicio
 *   `src/services/museumModelLoader.js` mediante `useMuseumModelProgress`.
 * ============================================================================
 */

// Importamos React para poder escribir sintaxis JSX (etiquetas tipo HTML dentro de JS).
import React from 'react';

// Importamos nuestro hook personalizado desde el cargador del modelo 3D.
// Este hook nos mantiene sincronizados con el progreso real de la descarga del archivo GLB.
import { useMuseumModelProgress } from '../services/museumModelLoader.js';

// Función auxiliar pequeña ("helper") para convertir bytes a megabytes (MB).
// - 1 kilobyte (KB) = 1024 bytes.
// - 1 megabyte (MB) = 1024 * 1024 bytes = 1,048,576 bytes.
// - `.toFixed(1)` redondea y devuelve un texto con exactamente 1 decimal (ej: "4.2").
const toMB = (bytes) => (bytes / (1024 * 1024)).toFixed(1);

/**
 * Pantalla de carga mientras se descarga el modelo 3D del museo (~16 MB).
 * Evita que la escena se vea en negro sin explicación cuando la conexión es lenta.
 */
// Exportamos el componente funcional de React con nombre (`export function`).
export function ModelLoadingOverlay() {
  // Llamamos al hook `useMuseumModelProgress()` y desestructuramos 3 datos:
  // - `loaded`: cantidad de bytes descargados hasta este instante.
  // - `total`: tamaño total del archivo en bytes (puede ser 0 si el servidor no manda Content-Length).
  // - `done`: booleano (`true` / `false`) que indica si el modelo ya terminó de cargar.
  const { loaded, total, done } = useMuseumModelProgress();

  // Retorno temprano ("early return"): si el modelo ya terminó de cargar (`done === true`),
  // devolvemos `null`. En React, devolver `null` significa "no renderices nada en pantalla".
  if (done) return null;

  // Calculamos el porcentaje entero de descarga (de 0 a 100):
  // - Si `total > 0`, dividimos `loaded / total`, multiplicamos por 100, redondeamos con
  //   `Math.round(...)` y aseguramos que jamás supere 100 usando `Math.min(100, ...)`.
  // - Si `total` es 0 (tamaño desconocido), guardamos `null` para usar un ancho por defecto.
  const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : null;

  // Retornamos la estructura visual (JSX) del overlay de carga.
  return (
    // Contenedor principal a pantalla completa:
    // - `role="status"` y `aria-live="polite"`: avisan a tecnologías asistivas que aquí
    //   hay información de estado que se actualiza poco a poco sin interrumpir bruscamente.
    // - `data-vr-ui="true"`: marca interna usada por la app para identificar capas de interfaz UI
    //   (por ejemplo, para evitar que gestos sobre la UI afecten al lienzo 3D).
    // - Clases Tailwind:
    //   * `fixed inset-0`: ocupa el 100% de la ventana pegado a los 4 bordes.
    //   * `z-[1050]`: capa alta para cubrir la escena 3D mientras carga (debajo del tutorial z-1100).
    //   * `flex flex-col items-center justify-center gap-5`: apila elementos centrados vertical y horizontalmente.
    //   * `bg-[#0B1A30]`: fondo azul marino institucional de BiblioVR.
    //   * `px-6 text-center font-sans text-white`: espaciado lateral, texto centrado, tipografía limpia y letras blancas.
    <div
      role="status"
      aria-live="polite"
      data-vr-ui="true"
      className="fixed inset-0 z-[1050] flex flex-col items-center justify-center gap-5 bg-[#0B1A30] px-6 text-center font-sans text-white"
    >
      {/* Indicador circular giratorio ("spinner"):
          Es un div cuadrado (`h-12 w-12`) redondeado a círculo (`rounded-full`) con borde de 4px.
          Casi todo el borde es dorado semitransparente (`border-[#E5A00D]/30`), salvo el borde
          superior (`border-t-[#E5A00D]`) que es dorado sólido; al girar con `animate-spin` crea el efecto de carga.
          `aria-hidden="true"` le dice al lector de pantalla que ignore este adorno visual. */}
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#E5A00D]/30 border-t-[#E5A00D]" aria-hidden="true" />

      {/* Bloque de textos principales: título grande (pensado también para adultos mayores) y avance numérico */}
      <div>
        {/* Título principal con tipografía grande y legible (`text-xl`, en pantallas mayores `sm:text-2xl`) */}
        <p className="text-xl font-extrabold tracking-wide sm:text-2xl">Cargando el museo…</p>

        {/* Subtítulo dinámico con el progreso de descarga en MB.
            Usamos un operador ternario anidado que contempla 3 escenarios posibles:
            1) Sabemos el peso total (`total > 0`): muestra "X.X de Y.Y MB".
            2) No sabemos el total, pero ya bajaron bytes (`loaded > 0`): muestra "X.X MB descargados".
            3) Apenas está arrancando (`loaded === 0`): muestra "Preparando la descarga". */}
        <p className="mt-1 text-base text-slate-300">
          {total > 0
            ? `${toMB(loaded)} de ${toMB(total)} MB`
            : loaded > 0
              ? `${toMB(loaded)} MB descargados`
              : 'Preparando la descarga'}
        </p>
      </div>

      {/* Pista o "riel" exterior de la barra de progreso:
          Ancho completo hasta un máximo (`max-w-xs`), bordes redondeados (`rounded-full`),
          fondo blanco translúcido (`bg-white/15`) y `overflow-hidden` para recortar la barra interna. */}
      <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-white/15">
        {/* Barra de relleno dorada que crece suavemente conforme avanza `pct`:
            - `transition-[width] duration-200`: anima el cambio de ancho en 200 ms para que no dé saltos bruscos.
            - `style={{ width: ... }}`: estilo en línea dinámico porque el porcentaje cambia continuamente.
              Si `pct` es `null` (tamaño total desconocido), mostramos un 35% fijo como referencia visual. */}
        <div
          className="h-full rounded-full bg-[#E5A00D] transition-[width] duration-200"
          style={{ width: pct === null ? '35%' : `${pct}%` }}
        />
      </div>

      {/* Mensaje tranquilizador para el visitante de la biblioteca:
          Explica que el navegador guarda el modelo en caché tras la primera visita. */}
      <p className="max-w-sm text-sm text-slate-400">
        La primera vez puede tardar un poco según tu conexión; después carga al instante.
      </p>
    </div>
  );
}

// También ofrecemos exportación por defecto (`export default`) además de la exportación nombrada,
// para que otros archivos puedan importarlo como `import ModelLoadingOverlay from ...`
// o como `import { ModelLoadingOverlay } from ...`.
export default ModelLoadingOverlay;
