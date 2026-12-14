/**
 * ============================================================================
 * EPISODIO: Pruebas Matemáticas de la Cámara 360° en el Centro (viewerCenter.test.js)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vamos a comprobar con matemáticas puras y Three.js
 * que la cámara del visitante en BiblioVR SIEMPRE está anclada exactamente en
 * el centro del museo y gira sin errores hacia cada uno de los cuatro muros.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En BiblioVR decidimos que el visitante nunca camine ni choque contra paredes:
 * permanece de pie en `[0, 1.6, 0]` (el centro exacto del recinto, a la altura
 * promedio de los ojos) y solo gira la vista 360° hacia los distintos pabellones
 * (Bienvenida, Deidades, Gastronomía y Fiestas).
 *
 * Si alguien cambiara por error un signo de `Math.sin` o `Math.cos`, el museo
 * arrancaría mirando a una pared equivocada o la cámara daría una vuelta entera
 * innecesaria al cambiar de sala. Este archivo detecta cualquier error trigonométrico
 * en menos de un segundo al ejecutar `npm test`.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Vectores 3D en Three.js (`THREE.Vector3`): restar dos puntos (`.sub()`) para
 *   obtener un vector de dirección, medir su longitud (`.length()`), proyectarlo
 *   al plano horizontal (`.setY(0)`) y convertirlo a longitud 1 (`.normalize()`).
 * - Operador spread (`...target`) para pasar los 3 números `[x, y, z]` de un
 *   arreglo como argumentos individuales a `new THREE.Vector3(x, y, z)`.
 * - Coordenadas 3D del museo: `+Z` (Bienvenida), `-Z` (Deidades), `+X` (Gastronomía)
 *   y `-X` (Fiestas).
 * - Radianes (`Math.PI / 2` = 90°) y tolerancia de punto flotante en pruebas
 *   (`toBeCloseTo(..., 6)` y `1e-9`).
 * - Iteración sobre diccionarios con `Object.entries()` y desestructuración anidada.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba todas las exportaciones de `src/utils/viewerCenter.js`, que a su vez
 *   usa las direcciones de salas de `src/utils/vrNavigation.js` y controla la
 *   cámara en `src/components/MuseumScene.jsx`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES DE VITEST, THREE.JS Y LAS UTILIDADES DE CÁMARA
// ----------------------------------------------------------------------------

// Herramientas básicas de Vitest para estructurar y verificar cada prueba matemática.
import { describe, it, expect } from 'vitest';

// Importamos Three.js para crear vectores 3D (`THREE.Vector3`) y verificar direcciones espaciales.
import * as THREE from 'three';

// Importamos las constantes y funciones trigonométricas del módulo `viewerCenter.js`.
import {
  VIEWER_CENTER,
  LOOK_RADIUS,
  initialLookTarget,
  lookTargetFromAngles,
  stationLookAngles,
  anglesFromDirection,
  shortestAngle
} from './viewerCenter.js';

// ----------------------------------------------------------------------------
// 2. FUNCIÓN AUXILIAR DE GEOMETRÍA VECTORIAL
// ----------------------------------------------------------------------------

// Calcula el vector de dirección que va desde la posición de los ojos (`VIEWER_CENTER`)
// hasta un punto objetivo `target` (`[x, y, z]`): `vector = target - origen`.
// Usamos `...target` para expandir el arreglo `[x, y, z]` en los 3 argumentos de `Vector3`.
const dirTo = (target) => new THREE.Vector3(...target).sub(new THREE.Vector3(...VIEWER_CENTER));

// ----------------------------------------------------------------------------
// 3. SUITE DE PRUEBAS DEL ESPECTADOR FIJO EN EL CENTRO
// ----------------------------------------------------------------------------

describe('Espectador fijo en el centro del museo', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1: Posición exacta del visitante en el centro y a altura de ojos VR
  // --------------------------------------------------------------------------
  it('el centro está en x = z = 0 a la altura de los ojos del modo VR', () => {
    // Confirmamos que el origen del visitante es X = 0 m, Y = 1.6 m (ojos), Z = 0 m.
    expect(VIEWER_CENTER).toEqual([0, 1.6, 0]);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Dirección inicial al abrir el museo (mirando al panel de Bienvenida)
  // --------------------------------------------------------------------------
  it('la vista inicial mira a Bienvenida (+Z) desde el centro', () => {
    // Obtenemos el vector desde los ojos hasta el objetivo inicial de `OrbitControls`.
    const d = dirTo(initialLookTarget());
    // La distancia desde el centro hasta el objetivo debe ser exactamente `LOOK_RADIUS` (0.1 m).
    expect(d.length()).toBeCloseTo(LOOK_RADIUS, 6);
    // La componente Z debe ser positiva (> 0.09 m, casi todo el radio de 0.1 m) apuntando hacia Bienvenida (+Z).
    expect(d.z).toBeGreaterThan(0.09);
    // La componente X debe ser prácticamente 0 (sin desviación lateral; tolerancia de `1e-9` por decimales).
    expect(Math.abs(d.x)).toBeLessThan(1e-9);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Giro desde el centro hacia cada uno de los 4 pabellones del museo
  // --------------------------------------------------------------------------
  it('cada sala se ve girando desde el centro hacia su muro', () => {
    // Mapa con las direcciones horizontales `[x, z]` esperadas para cada muro cardinal:
    // Norte `-Z` (Deidades), Este `+X` (Gastronomía), Oeste `-X` (Fiestas), Sur `+Z` (Home/Bienvenida).
    const cases = { deidades: [0, -1], gastronomia: [1, 0], fiestas: [-1, 0], home: [0, 1] };

    // Recorremos cada sala desestructurando su `id` y su vector unitario esperado `[x, z]`.
    for (const [id, [x, z]] of Object.entries(cases)) {
      // Pedimos los ángulos `(yaw, pitch)` que enfocan a esa estación.
      const { yaw, pitch } = stationLookAngles(id);
      // Reconstruimos el punto 3D con `lookTargetFromAngles`, sacamos el vector desde el centro,
      // aplanamos la altura (`setY(0)`) y normalizamos a longitud 1 (`normalize()`) para comparar solo la brújula XZ.
      const d = dirTo(lookTargetFromAngles(yaw, pitch)).setY(0).normalize();
      // Comprobamos que el vector horizontal coincide con el muro esperado con 6 decimales de precisión.
      expect(d.x).toBeCloseTo(x, 6);
      expect(d.z).toBeCloseTo(z, 6);
    }

    // Verificamos también el caso defensivo: si pedimos una sala inexistente, devuelve `null` sin fallar.
    expect(stationLookAngles('no-existe')).toBeNull();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 4: Conversión inversa (vector -> ángulos) y camino de giro más corto
  // --------------------------------------------------------------------------
  it('ángulos y giro más corto', () => {
    // Un vector que apunta directo al Este `+X` `(1, 0, 0)` debe corresponder a:
    const a = anglesFromDirection(new THREE.Vector3(1, 0, 0));
    // `yaw = π/2` radianes (90 grados hacia +X) y `pitch = 0` (mirando al horizonte).
    expect(a.yaw).toBeCloseTo(Math.PI / 2, 6);
    expect(a.pitch).toBeCloseTo(0, 6);
    // Si estamos cerca de +180° (`0.9π`) y queremos girar a -180° (`-0.9π`), el camino más corto
    // cruza la frontera de ±π avanzando solo `+0.2π` (+36°) en lugar de dar casi toda la vuelta (-324°).
    expect(shortestAngle(Math.PI * 0.9, -Math.PI * 0.9)).toBeCloseTo(Math.PI * 0.2, 6);
  });
});
