/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Probando nuestro motor de "CSS Grid" 3D con Vitest
 * Archivo: src/components/wixarika/panelGrid.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio de pruebas unitarias! En el Museo Virtual
 * Wixárika los paneles flotantes (fichas de libros, videos, bienvenida, menú)
 * viven en espacio 3D medido en metros, donde NO existe CSS. Para evitar que los
 * botones y textos se encimen entre sí, creamos un pequeño motor de cuadrícula
 * en `panelGrid.js`.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Este archivo verifica automáticamente con pruebas unitarias (Vitest) que las
 * matemáticas de `panelGrid.js` siempre funcionen bien, incluso cuando alguien
 * del equipo cambie tamaños de paneles o márgenes en el futuro:
 * 1. Que las pistas proporcionales `'fr'` (igual que en CSS Grid) se repartan el
 *    espacio sobrante con exactitud.
 * 2. Que las filas verticales (`gridRows`) nunca se traslapen entre sí.
 * 3. Que la barra superior estándar (`panelLayout`) deje el botón "Menú" y la
 *    "X" de cerrar alineados a la misma altura Y, bien adentro de los bordes del
 *    panel y sin invadir el cuerpo principal.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - Anatomía de una prueba en Vitest: `describe` (agrupa pruebas relacionadas),
 *   `it` (define un caso de prueba individual) y `expect` (valida el resultado).
 * - Diferencia entre `.toBe()` (igualdad exacta) y `.toBeCloseTo()` (igualdad
 *   aproximada para decimales en punto flotante, vital en matemáticas 3D porque
 *   `0.1 + 0.2` en JavaScript da `0.30000000000000004`).
 * - Desestructuración de arreglos (`const [a, b, c] = ...`) y de parámetros en
 *   `.forEach(([w, h]) => ...)`.
 * - Sistema de coordenadas centradas en el origen `(0, 0)` de un panel 3D:
 *   si el panel mide `w` de ancho y `h` de alto, sus bordes van de `-w/2` a
 *   `+w/2` en X, y de `-h/2` (abajo) a `+h/2` (arriba) en Y.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Importa y prueba las funciones puras de `src/components/wixarika/panelGrid.js`.
 * - Se ejecuta al correr `npm test` (Vitest), actuando como red de seguridad
 *   para todos los paneles 3D (`WixarikaWelcomeDashboard`, `WixarikaVRBookPanel`,
 *   `WixarikaVRVideoPanel`, `WixarikaArtworkModal`, etc.).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES
// ----------------------------------------------------------------------------

// Importamos las tres funciones esenciales de Vitest (nuestro corredor de pruebas):
// - `describe`: crea una "suite" o carpeta lógica para agrupar pruebas del mismo tema.
// - `it`: declara una prueba específica describiendo qué comportamiento esperamos.
// - `expect`: recibe un valor real y nos da "matchers" (`.toBe`, `.toBeCloseTo`, etc.)
//   para comprobar si cumple lo esperado; si no cumple, la prueba falla.
import { describe, it, expect } from 'vitest';

// Importamos las tres funciones matemáticas que vamos a poner a prueba desde `panelGrid.js`:
// - `splitTracks`: reparte una longitud total entre pistas fijas (números) y elásticas (`'Nfr'`).
// - `gridRows`: calcula filas verticales en coordenadas 3D (de arriba `+H/2` hacia abajo `-H/2`).
// - `panelLayout`: devuelve la plantilla estándar de encabezado (Menú, título, X) y cuerpo.
import { splitTracks, gridRows, panelLayout } from './panelGrid.js';

// ----------------------------------------------------------------------------
// 2. SUITE DE PRUEBAS DE LA CUADRÍCULA 3D
// ----------------------------------------------------------------------------

// `describe` agrupa todas las validaciones del sistema de cuadrícula de paneles 3D.
describe('Cuadrícula de paneles 3D', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1: Reparto proporcional de pistas `fr` (como CSS Grid)
  // --------------------------------------------------------------------------
  // Comprobamos que si tenemos 10 metros de espacio y pedimos `[2, '1fr', '3fr']`
  // sin separación (`gap: 0`), primero se apartan 2 m fijos, quedan 8 m libres,
  // y esos 8 m se dividen en 1 + 3 = 4 partes (2 m por cada `1fr`).
  it('reparte el espacio sobrante entre las pistas fr', () => {
    // Llamamos a `splitTracks` y usamos desestructuración de arreglo para nombrar
    // los 3 segmentos devueltos: `a` (fija de 2), `b` (`'1fr'`) y `c` (`'3fr'`).
    const [a, b, c] = splitTracks(10, [2, '1fr', '3fr'], { gap: 0 });
    // La pista fija `a` debe medir exactamente 2 unidades (igualdad estricta `===`).
    expect(a.size).toBe(2);
    // La pista `b` (`1fr`) debe medir 2 (1/4 de los 8 restantes). Usamos `toBeCloseTo`
    // para tolerar imprecisiones mínimas de aritmética decimal (punto flotante).
    expect(b.size).toBeCloseTo(2);
    // La pista `c` (`3fr`) debe medir 6 (3/4 de los 8 restantes).
    expect(c.size).toBeCloseTo(6);
    // El final (`end`) de la última pista debe coincidir exactamente con el total (10).
    expect(c.end).toBeCloseTo(10);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Garantía de cero traslapes entre filas verticales
  // --------------------------------------------------------------------------
  // En Three.js el eje Y positivo apunta hacia ARRIBA. Por eso, al ir bajando
  // fila por fila, el borde superior (`top`) de cada fila nueva debe ser menor
  // o igual que el borde inferior (`bottom`) de la fila anterior.
  it('las filas no se traslapan', () => {
    // Simulamos un panel de 2.76 m de alto dividido en 5 filas (mezclando medidas
    // fijas y una zona central elástica `'1fr'`) con 0.1 m de hueco (`gap`) entre ellas.
    const rows = gridRows(2.76, [0.5, 0.02, '1fr', 0.48, 0.40], { gap: 0.1 });
    // Recorremos desde la segunda fila (`i = 1`) comparándola contra la anterior (`i - 1`):
    // si `rows[i].top <= rows[i - 1].bottom`, confirmamos que nunca se enciman.
    for (let i = 1; i < rows.length; i++) expect(rows[i].top).toBeLessThanOrEqual(rows[i - 1].bottom);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Alineación y márgenes seguros de la barra superior en paneles reales
  // --------------------------------------------------------------------------
  // Probamos `panelLayout` con dos tamaños reales de paneles usados en BiblioVR
  // (`6.4 × 3.5 m` y `7.6 × 4.3 m`) para asegurar que nada se salga del marco.
  it('el botón Menú y la X quedan a la misma altura y dentro del panel', () => {
    // Iteramos sobre ambos pares `[ancho, alto]` desestructurándolos en `[w, h]`.
    [[6.4, 3.5], [7.6, 4.3]].forEach(([w, h]) => {
      // Calculamos toda la distribución (encabezado, botones y cuerpo) para este tamaño.
      const l = panelLayout(w, h);
      // El botón "Menú" y el botón "X" deben estar exactamente en la misma coordenada Y
      // para que la barra superior se vea horizontalmente alineada.
      expect(l.menu.y).toBe(l.close.y);
      // El borde superior del encabezado debe quedar por debajo del borde superior del panel (`+h / 2`),
      // respetando el margen interior (padding).
      expect(l.header.top).toBeLessThan(h / 2);
      // El botón "X" (cuyo semiancho es ~0.25 m) no debe desbordar el borde derecho (`+w / 2`).
      expect(l.close.x + 0.25).toBeLessThan(w / 2);
      // El botón "Menú" (cuyo semiancho es ~0.46 m) no debe desbordar el borde izquierdo (`-w / 2`).
      expect(l.menu.x - 0.46).toBeGreaterThan(-w / 2);
      // El borde superior del cuerpo (`body.top`) debe quedar estrictamente debajo del
      // borde inferior del encabezado (`header.bottom`), evitando que el contenido choque con el título.
      expect(l.body.top).toBeLessThan(l.header.bottom);
    });
  });
});
