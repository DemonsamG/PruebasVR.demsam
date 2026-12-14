/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Probando la geometría óptica del modo Visor VR (StereoVRManager)
 * Archivo: src/components/StereoVRManager.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! En BiblioVR queremos que cualquier
 * visitante pueda disfrutar el museo en Realidad Virtual incluso desde un iPhone
 * o un navegador que NO soporta WebXR nativo, metiendo el teléfono en un visor
 * tipo Google Cardboard o Homido Grab.
 *
 * Para que el ojo izquierdo y el ojo derecho fusionen bien la imagen 3D sin
 * causar visión doble ni mareo, cada mitad de la pantalla debe centrar su imagen
 * exactamente frente al centro físico del lente (separados 60 mm entre sí).
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Este archivo de pruebas unitarias (Vitest) valida la función matemática pura
 * `computeLensLayout` de `StereoVRManager.jsx` sin necesidad de abrir un WebGL
 * real ni un iPhone físico. Garantiza tres reglas ópticas críticas:
 * 1. Que los centros izquierdo y derecho queden separados exactamente la distancia
 *    física configurada en `VIEWER_PROFILE.interLensMm` (60 mm), y simétricos
 *    respecto al centro de la pantalla.
 * 2. Que ningún lente invada la mitad de pantalla del otro ojo ni se salga de
 *    los bordes del lienzo.
 * 3. Que la conversión de milímetros a píxeles use el `pixelRatio` REAL con el
 *    que está renderizando WebGL (y no un valor fijo de pantalla), de modo que
 *    escalar el render por rendimiento nunca mueva los lentes de lugar.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - Diferencia entre píxeles CSS (`cssWidth`/`cssHeight`, ej. 844×390 en iPhone 14
 *   horizontal) y píxeles reales del buffer de render (`cssWidth * pixelRatio`).
 * - Conversión de medidas físicas en milímetros (`pxPerMm`) a coordenadas en píxeles
 *   dentro de un shader o viewport estereoscópico.
 * - Validación de precisión decimal en Vitest usando `toBeCloseTo(valor, 6)`
 *   (6 decimales de precisión).
 * - Pruebas de funciones puras separadas de React/WebGL: probar la matemática en
 *   milisegundos antes de renderizar en 3D.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Importa `computeLensLayout` y `VIEWER_PROFILE` desde `src/components/StereoVRManager.jsx`.
 * - Complementa la verificación visual en navegador asegurando que ningún cambio
 *   en `StereoVRManager.jsx` descuadre los lentes del visor Cardboard/Homido.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES
// ----------------------------------------------------------------------------

// Importamos las primitivas de Vitest: `describe` (agrupación de pruebas),
// `it` (caso individual) y `expect` (afirmaciones sobre el resultado).
import { describe, it, expect } from 'vitest';

// Importamos desde `StereoVRManager.jsx`:
// - `computeLensLayout`: calcula dimensiones en píxeles reales, escala `pxPerMm`
//   y las coordenadas `[x, y]` de los centros de los lentes izquierdo y derecho.
// - `VIEWER_PROFILE`: objeto constante con los parámetros ópticos del visor
//   (entre ellos `interLensMm: 60`, la distancia física entre ambos lentes).
import { computeLensLayout, VIEWER_PROFILE } from './StereoVRManager.jsx';

// ----------------------------------------------------------------------------
// 2. SUITE DE PRUEBAS DEL LAYOUT ÓPTICO ESTEREOSCÓPICO
// ----------------------------------------------------------------------------

// Agrupamos todas las pruebas correspondientes al modo visor propio de BiblioVR
// (usado en iPhone / Safari y navegadores sin WebXR nativo).
describe('StereoVRManager · modo visor (iPhone / navegadores sin WebXR)', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1: Separación física exacta y simetría vertical/horizontal
  // --------------------------------------------------------------------------
  it('centra cada ojo en su lente: separación física configurada (60 mm), simétrica respecto al centro', () => {
    // iPhone 14 en horizontal: 844 × 390 px CSS, renderizado a 2×
    // Llamamos a la función simulando esa pantalla horizontal con `pixelRatio: 2`.
    const layout = computeLensLayout({ cssWidth: 844, cssHeight: 390, pixelRatio: 2 });
    // El ancho físico del buffer debe ser `844 * 2 = 1688` píxeles.
    expect(layout.width).toBe(1688);
    // El alto físico del buffer debe ser `390 * 2 = 780` píxeles.
    expect(layout.height).toBe(780);

    // Calculamos la separación real entre ambos centros en milímetros:
    // restamos la coordenada X del lente derecho (`layout.right[0]`) menos la del
    // lente izquierdo (`layout.left[0]`) y dividimos entre cuántos píxeles caben en 1 mm.
    const separationMm = (layout.right[0] - layout.left[0]) / layout.pxPerMm;
    // Verificamos con 6 decimales de precisión que esa separación coincida con los 60 mm del perfil.
    expect(separationMm).toBeCloseTo(VIEWER_PROFILE.interLensMm, 6);
    // Verificamos simetría horizontal: la distancia del centro de la pantalla (`width / 2`)
    // al lente izquierdo debe ser igual a la distancia del centro al lente derecho.
    expect(layout.width / 2 - layout.left[0]).toBeCloseTo(layout.right[0] - layout.width / 2, 6);
    // Verificamos centrado vertical: la coordenada Y del ojo izquierdo (`left[1]`)
    // debe quedar exactamente a la mitad de la altura total (`height / 2`).
    expect(layout.left[1]).toBe(layout.height / 2);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Cada lente se mantiene dentro de su propia mitad de pantalla
  // --------------------------------------------------------------------------
  // En renderizado side-by-side (lado a lado), la mitad izquierda `[0, width/2]`
  // pertenece al ojo izquierdo y la mitad derecha `[width/2, width]` al derecho.
  it('cada lente cae dentro de su mitad de pantalla', () => {
    // Calculamos el layout nuevamente para el caso de referencia (iPhone 14 horizontal 2×).
    const layout = computeLensLayout({ cssWidth: 844, cssHeight: 390, pixelRatio: 2 });
    // El centro del lente izquierdo debe estar a la derecha del borde izquierdo (`> 0`)...
    expect(layout.left[0]).toBeGreaterThan(0);
    // ...y antes de la línea divisoria central (`< width / 2`).
    expect(layout.left[0]).toBeLessThan(layout.width / 2);
    // El centro del lente derecho debe estar después de la línea divisoria (`> width / 2`)...
    expect(layout.right[0]).toBeGreaterThan(layout.width / 2);
    // ...y antes del borde derecho de la pantalla (`< width`).
    expect(layout.right[0]).toBeLessThan(layout.width);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Escala proporcional al `pixelRatio` efectivo del renderizador
  // --------------------------------------------------------------------------
  // En celulares reales el `devicePixelRatio` puede ser 3×, pero WebGL a veces limita
  // el render a 1× o 2× para mantener 60 FPS. Si `computeLensLayout` usara el valor
  // equivocado, los lentes se recorrerían mal. Aquí comprobamos que duplica linealmente.
  it('convierte con el pixelRatio real del render (no con devicePixelRatio)', () => {
    // Calculamos el mismo tamaño CSS de pantalla con `pixelRatio: 1`...
    const at1 = computeLensLayout({ cssWidth: 844, cssHeight: 390, pixelRatio: 1 });
    // ...y luego exactamente igual pero con `pixelRatio: 2`.
    const at2 = computeLensLayout({ cssWidth: 844, cssHeight: 390, pixelRatio: 2 });
    // Al duplicar `pixelRatio`, la densidad de píxeles por milímetro debe duplicarse exactamente.
    expect(at2.pxPerMm).toBeCloseTo(at1.pxPerMm * 2, 6);
    // Y la posición X del lente izquierdo en píxeles de render también debe ser el doble.
    expect(at2.left[0]).toBeCloseTo(at1.left[0] * 2, 6);
  });
});
