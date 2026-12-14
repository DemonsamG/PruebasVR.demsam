/**
 * ============================================================================
 * 🎬 EPISODIO: El Logo Vectorial en SVG (BiblioLogo.jsx)
 * ============================================================================
 *
 * ¡Hola! En este archivo corto pero súper útil vamos a ver cómo dibujar el
 * logotipo (isotipo) oficial de **BiblioVR** directamente con código **SVG**
 * dentro de un componente de React.
 *
 * 📌 ¿Qué hace este archivo y por qué existe?
 * En lugar de cargar una imagen `.png` que podría verse borrosa al agrandarse
 * o tardar en descargarse, aquí dibujamos el emblema geométrico de rombos
 * concéntricos dorados y azul marino usando gráficos vectoriales (SVG).
 * Al ser vectorial, se ve perfectamente nítido en cualquier tamaño y pantalla
 * (desde un pequeño ícono de 28px hasta un logo grande de 42px o más) y no
 * requiere peticiones HTTP extra.
 *
 * 🧠 Conceptos clave que aprendes aquí:
 * - **Componentes funcionales con props por defecto**:
 *   `{ size = 28, className = '' }` permite personalizar tamaño y clases CSS
 *   sin obligar al llamador a pasarlos siempre.
 * - **SVG en React (`<svg>`, `viewBox`, `<rect>`)**: cómo funciona un lienzo
 *   de coordenadas internas (`0 0 40 40`) independiente del tamaño real en píxeles.
 * - **Transformaciones SVG (`transform="rotate(45 cx cy)"`)**: el truco clásico
 *   para dibujar un rombo a partir de un cuadrado rotado 45 grados alrededor de
 *   su vértice superior.
 * - **Paleta institucional de BiblioVR**: dorado (`#E5A00D`) y azul marino (`#0B1A30`).
 *
 * 🔗 ¿Cómo se conecta con el resto del proyecto?
 * Se importa en varias vistas administrativas y de acceso:
 * - `src/components/AdminLayout.jsx` (encabezado del panel de administración).
 * - `src/components/CounterCheckoutModal.jsx` (modal de préstamo en mostrador).
 * - `src/views/LoginView.jsx` (pantalla de inicio de sesión).
 * ============================================================================
 */

// Importamos React para renderizar elementos JSX (incluyendo etiquetas SVG estándar).
import React from 'react';

/**
 * Isotipo de rombo geométrico dorado de BiblioVR Admin
 */
// Definimos y exportamos el componente `BiblioLogo`.
// Recibe dos props opcionales mediante desestructuración con valores por defecto:
// - `size = 28`: ancho y alto del SVG en píxeles (es un cuadrado, así que ambos miden `size`).
// - `className = ''`: clases CSS adicionales (por ejemplo Tailwind) que el padre quiera aplicar.
export function BiblioLogo({ size = 28, className = '' }) {
  // Devolvemos un único elemento `<svg>` que contiene tres rectángulos superpuestos.
  return (
    // Elemento raíz `<svg>`:
    // - `width={size}` y `height={size}`: definen el tamaño visible en pantalla.
    // - `viewBox="0 0 40 40"`: define un sistema de coordenadas interno de 40x40 unidades.
    //   Gracias al `viewBox`, el dibujo escala automáticamente sin deformarse al cambiar `size`.
    // - `fill="none"`: evita que el contenedor aplique un relleno por defecto.
    // - `xmlns="http://www.w3.org/2000/svg"`: espacio de nombres XML estándar de SVG.
    // - `className={className}`: inyecta cualquier clase externa recibida por props.
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* CAPA 1 — Rombo exterior dorado:
          Creamos un cuadrado de 24x24 con esquinas ligeramente redondeadas (`rx="4"`),
          colocado en la esquina superior (x=20, y=3) y rotado 45 grados tomando justo
          ese punto (20, 3) como pivote (`rotate(45 20 3)`). Así queda centrado como un rombo. */}
      {/* Rombo exterior dorado */}
      <rect
        x="20"
        y="3"
        width="24"
        height="24"
        rx="4"
        transform="rotate(45 20 3)"
        fill="#E5A00D"
      />

      {/* CAPA 2 — Detalle interno azul marino:
          Se dibuja encima del rombo anterior (en SVG, lo que aparece después en el código
          se pinta encima). Mide 15.5x15.5, empieza más abajo (y=9) y gira 45° desde (20, 9),
          creando un "hueco" o marco contrastado en color `#0B1A30`. */}
      {/* Detalle interno azul marino */}
      <rect
        x="20"
        y="9"
        width="15.5"
        height="15.5"
        rx="2.5"
        transform="rotate(45 20 9)"
        fill="#0B1A30"
      />

      {/* CAPA 3 — Núcleo dorado central:
          El rombo más pequeño (7.8x7.8) con esquinas suaves (`rx="1.5"`), rotado 45°
          alrededor de (20, 14.5) y relleno con el dorado institucional `#E5A00D`,
          inspirado en la geometría tradicional (como el Ojo de Dios / Tsikuri). */}
      {/* Núcleo dorado */}
      <rect
        x="20"
        y="14.5"
        width="7.8"
        height="7.8"
        rx="1.5"
        transform="rotate(45 20 14.5)"
        fill="#E5A00D"
      />
    </svg>
  );
}

// Exportación por defecto para dar flexibilidad al importar el logo desde otras vistas.
export default BiblioLogo;
