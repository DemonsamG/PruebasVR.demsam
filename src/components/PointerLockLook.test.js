/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Probando la cámara tipo videojuego (PointerLockLook)
 * Archivo: src/components/PointerLockLook.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! En la Experiencia 2D de escritorio,
 * `PointerLockLook.jsx` permite girar la cabeza en el museo simplemente moviendo
 * el mouse, igual que en un videojuego en primera persona. Pero un control de
 * cámara así tiene muchos casos delicados que pueden arruinar la experiencia si
 * algo falla:
 * - ¿Qué pasa si haces clic directo en un cuadro? ¡Debe abrir el cuadro, NO
 *   secuestrar el mouse!
 * - ¿Qué pasa si haces clic en una pared vacía? Ahí sí debe capturar el cursor.
 * - ¿Hacia qué lado gira la cámara al mover el mouse a la derecha o hacia arriba?
 * - ¿Se limita la mirada vertical para evitar dar "marometas" hacia atrás?
 * - ¿Se filtran los famosos picos falsos de Chromium/Windows al recentrar el cursor?
 * - ¿Qué ocurre si el navegador no soporta `unadjustedMovement` o lanza `SecurityError`?
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Es la batería completa de 7 pruebas automatizadas en Vitest que valida tanto
 * el componente React `<PointerLockLook />` montado en un DOM simulado (jsdom),
 * como sus funciones puras de trigonometría, saneamiento del mouse y manejo de
 * promesas de la Pointer Lock API.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - Mocking de módulos con `vi.mock('@react-three/fiber', ...)` para sustituir
 *   `useThree` sin necesidad de crear un `<Canvas>` WebGL real.
 * - Montaje de componentes React 19 en pruebas con `createRoot`, `createElement`
 *   y `act(...)`, más limpieza segura en un bloque `try / finally` (incluyendo
 *   `dispose()` de geometría/material Three.js).
 * - Simulación de raycasting real contra una `THREE.OrthographicCamera` y un
 *   `THREE.Mesh` disparando eventos `PointerEvent` sobre un `<canvas>` de jsdom.
 * - Funciones espía (`vi.fn()`) para comprobar cuántas veces y con qué argumentos
 *   se llamó un método (`toHaveBeenCalledTimes`, `toHaveBeenCalledOnce`,
 *   `toHaveBeenCalledWith`).
 * - Pruebas de promesas asíncronas (`async / await`, `Promise.reject`, drenado de
 *   microtareas con `await Promise.resolve()`) para verificar estrategias de fallback.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Importa y valida `src/components/PointerLockLook.jsx`, que a su vez colabora
 *   con `src/utils/scenePicking.js` y `src/components/GazeReticle.jsx` dentro de
 *   la Experiencia 2D del museo.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES Y CONFIGURACIÓN DEL ENTORNO DE PRUEBAS
// ----------------------------------------------------------------------------

// Importamos las herramientas de Vitest:
// - `describe`, `it`, `expect`: estructura y aserciones de pruebas.
// - `vi`: utilidades de simulación (mocks de módulos y funciones espía `vi.fn`).
import { describe, it, expect, vi } from 'vitest';

// Importamos de React:
// - `act`: envuelve renders y eventos para asegurar que React procese todos los
//   efectos (`useEffect`) y actualizaciones antes de hacer `expect(...)`.
// - `createElement`: crea elementos React sin necesidad de sintaxis JSX (útil en archivos `.js`).
import { act, createElement } from 'react';

// `createRoot` de React DOM monta nuestro componente dentro de un `<div>` en jsdom.
import { createRoot } from 'react-dom/client';

// Importamos `useThree` de React Three Fiber; gracias a `vi.mock` justo abajo,
// aquí recibiremos una función espía controlable en lugar del hook real de R3F.
import { useThree } from '@react-three/fiber';

// Importamos Three.js para construir cámaras, vectores y mallas reales en las pruebas.
import * as THREE from 'three';

// Importamos el componente y las utilidades exportadas por `PointerLockLook.jsx`:
// - `PointerLockLook`: el componente React que escucha `pointerdown` en el canvas.
// - `rotateLookDirection`: rota un vector de mirada 3D según `(dx, dy)` del mouse.
// - `sanitizeMouseDelta`: limpia picos falsos, valores `NaN` y saltos exagerados.
// - `requestPointerLockUnadjusted`: pide Pointer Lock sin aceleración y maneja fallbacks.
// - `POINTER_LOOK`: constantes de configuración (`maxPitch`, `maxDelta`, etc.).
import {
  PointerLockLook,
  rotateLookDirection,
  sanitizeMouseDelta,
  requestPointerLockUnadjusted,
  POINTER_LOOK
} from './PointerLockLook.jsx';

// Reemplazamos el módulo `@react-three/fiber` por un mock que solo expone `useThree`
// como función espía (`vi.fn()`). Vitest eleva ("hoist") esta llamada automáticamente
// antes de los imports para que `PointerLockLook.jsx` también use este mock.
vi.mock('@react-three/fiber', () => ({ useThree: vi.fn() }));

// Bandera oficial de React 18/19 que le indica que estamos corriendo dentro de un
// entorno de pruebas con `act()`, evitando advertencias en consola.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Función de fábrica que devuelve un vector nuevo mirando hacia el norte (`-Z`),
// que es la dirección frontal estándar de las cámaras en Three.js. Se crea nuevo
// en cada llamada para evitar mutaciones accidentales entre pruebas.
const forward = () => new THREE.Vector3(0, 0, -1); // mirando al norte (-Z)

// ----------------------------------------------------------------------------
// 2. SUITE DE PRUEBAS DE POINTER LOCK LOOK (EXPERIENCIA 2D)
// ----------------------------------------------------------------------------

describe('Experiencia 2D · vista tipo juego con el mouse capturado', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1: Diferenciar clic sobre un cuadro vs. clic sobre el fondo vacío
  // --------------------------------------------------------------------------
  // Montamos el componente `<PointerLockLook />` real y disparamos clics simulados
  // en distintas coordenadas `clientX` de un `<canvas>` de 400×200 px:
  // - Los clics dentro del cuadro deben dejar pasar el evento a los listeners del canvas
  //   y NO llamar a `requestPointerLock()`.
  // - El clic en el fondo libre sí debe detener la propagación y pedir Pointer Lock.
  it('deja pasar el primer clic sobre un cuadro y captura el mouse al pulsar el fondo', () => {
    // Creamos un `<div>` contenedor para montar React y un `<canvas>` que simula el WebGL.
    const host = document.createElement('div');
    const canvas = document.createElement('canvas');
    // Insertamos ambos nodos en el documento del entorno de pruebas (jsdom).
    document.body.append(host, canvas);
    // Inicializamos la raíz de React 19 sobre `host`.
    const root = createRoot(host);
    // Usamos una cámara ortográfica de rango X `[-2, 2]` y Y `[-1, 1]`, mirando hacia `-Z`.
    // Al ser ortográfica, mapear píxeles del canvas a coordenadas del mundo es exacto y directo.
    const camera = new THREE.OrthographicCamera(-2, 2, 1, -1, 0.1, 10);
    // Creamos un cuadro plano de 1.8 m de ancho × 1 m de alto.
    const cuadro = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1));
    // Lo colocamos en `x = -1`, `z = -3`: ocupa en X desde `-1.9` hasta `-0.1` (mitad izquierda).
    cuadro.position.set(-1, 0, -3);
    // Actualizamos su matriz mundial manualmente porque no hay bucle de render de Three.js corriendo.
    cuadro.updateMatrixWorld();
    // Simulamos el rectángulo del canvas en pantalla: empieza en `(20, 10)` y mide `400 × 200 px`.
    canvas.getBoundingClientRect = () => ({ left: 20, top: 10, width: 400, height: 200 });
    // Espiamos `canvas.requestPointerLock` para saber si el componente intentó capturar el mouse.
    canvas.requestPointerLock = vi.fn();
    // Registramos un listener normal de `pointerdown` en el canvas (en fase de burbujeo)
    // para verificar si el clic llegó hasta los controles/objetos de la escena o fue interceptado.
    const alPulsar = vi.fn();
    canvas.addEventListener('pointerdown', alPulsar);
    // Configuramos el mock de `useThree()` para que entregue nuestra cámara y canvas simulados.
    useThree.mockReturnValue({ camera, gl: { domElement: canvas } });
    // Función auxiliar que dispara un clic izquierdo de mouse en la coordenada horizontal `x`
    // y al centro vertical del canvas (`top 10 + height 200 / 2 = 110`).
    const pulsar = (x) => canvas.dispatchEvent(new window.PointerEvent('pointerdown', {
      bubbles: true, button: 0, pointerType: 'mouse', clientX: x, clientY: 110
    }));
    // Usamos `try / finally` para garantizar que, aunque falle una aserción, limpiemos el DOM y la memoria.
    try {
      // Renderizamos `<PointerLockLook enabled={true} getInteractiveObjects={() => [cuadro]} />`
      // dentro de `act()` para que su `useEffect` registre el listener en fase de captura.
      act(() => root.render(createElement(PointerLockLook, {
        enabled: true, getInteractiveObjects: () => [cuadro]
      })));
      // `clientX = 35` corresponde al lado izquierdo del canvas -> golpea el borde izquierdo del cuadro.
      pulsar(35);  // borde izquierdo del cuadro
      // `clientX = 205` corresponde justo antes del centro -> golpea el borde derecho del cuadro.
      pulsar(205); // borde derecho del cuadro
      // Ambos clics debieron pasar libres hasta `alPulsar` (para seleccionar el cuadro)...
      expect(alPulsar).toHaveBeenCalledTimes(2);
      // ...y NINGUNO debió activar Pointer Lock.
      expect(canvas.requestPointerLock).not.toHaveBeenCalled();
      // `clientX = 320` cae en la mitad derecha, donde no hay ningún cuadro (fondo libre).
      pulsar(320); // fondo libre
      // El componente interceptó ese clic con `stopPropagation()`, así que `alPulsar` sigue en 2...
      expect(alPulsar).toHaveBeenCalledTimes(2);
      // ...y esta vez sí llamó exactamente una vez a `requestPointerLock()`.
      expect(canvas.requestPointerLock).toHaveBeenCalledOnce();
    } finally {
      // Desmontamos el componente (ejecuta las funciones de limpieza de sus `useEffect`).
      act(() => root.unmount());
      // Quitamos los elementos temporales del DOM para no contaminar otras pruebas.
      canvas.remove();
      host.remove();
      // Liberamos la geometría y el material de Three.js creados en memoria.
      cuadro.geometry.dispose();
      cuadro.material.dispose();
    }
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Identidad matemática cuando el mouse no se mueve
  // --------------------------------------------------------------------------
  it('sin movimiento la mirada no cambia', () => {
    // Si `dx = 0` y `dy = 0`, mirar al norte `(0, 0, -1)` debe seguir dando `(0, 0, -1)`.
    const d = rotateLookDirection(forward(), 0, 0);
    expect(d.x).toBeCloseTo(0, 6);
    expect(d.y).toBeCloseTo(0, 6);
    expect(d.z).toBeCloseTo(-1, 6);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Convención de signos natural (derecha -> +X, arriba -> +Y)
  // --------------------------------------------------------------------------
  // En eventos del navegador, mover el mouse hacia la derecha da `movementX > 0`
  // y moverlo hacia arriba da `movementY < 0` (porque la Y de pantalla crece hacia abajo).
  it('mover el mouse a la derecha gira a la derecha; hacia arriba mira hacia arriba', () => {
    // Mirando hacia `-Z`, girar la cabeza a la derecha inclina el vector hacia `+X`.
    expect(rotateLookDirection(forward(), 50, 0).x).toBeGreaterThan(0); // derecha = +X mirando a -Z
    // Mover el mouse a la izquierda (`dx = -50`) inclina la mirada hacia `-X`.
    expect(rotateLookDirection(forward(), -50, 0).x).toBeLessThan(0);
    // Mover el mouse hacia arriba (`dy = -50`) debe elevar la mirada (`y > 0`, hacia el techo).
    expect(rotateLookDirection(forward(), 0, -50).y).toBeGreaterThan(0); // movementY < 0 = mouse arriba
    // Mover el mouse hacia abajo (`dy = 50`) debe bajar la mirada (`y < 0`, hacia el piso).
    expect(rotateLookDirection(forward(), 0, 50).y).toBeLessThan(0);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 4: Tope de inclinación vertical (`maxPitch`) y vector unitario
  // --------------------------------------------------------------------------
  // Evita el efecto "gimbal lock" o que la cámara dé vuelta completa al mirar arriba.
  it('la inclinación se limita para no voltear la vista', () => {
    // Aplicamos un movimiento vertical extremo hacia arriba (`dy = -100000`).
    const up = rotateLookDirection(forward(), 0, -100000);
    // El ángulo vertical real (`Math.asin(up.y)`) debe quedarse clavado en `POINTER_LOOK.maxPitch`.
    expect(Math.asin(up.y)).toBeCloseTo(POINTER_LOOK.maxPitch, 6);
    // Además, el vector devuelto siempre debe mantenerse normalizado (longitud = 1).
    expect(up.length()).toBeCloseTo(1, 6);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 5: Filtro anti-picos y validación de `sanitizeMouseDelta`
  // --------------------------------------------------------------------------
  // En Windows + Chromium, Pointer Lock a veces emite un evento corrupto de 500+ px
  // de golpe. Comprobamos las 4 ramas del filtro: normal, límite suave, pico y `NaN`.
  it('filtra picos falsos de Pointer Lock y limita saltos por evento', () => {
    // Movimiento normal pasa sin cambios
    expect(sanitizeMouseDelta(25, -15)).toEqual({ x: 25, y: -15 });
    // Movimiento rápido válido pero mayor a maxDelta se limita suavemente
    expect(sanitizeMouseDelta(140, -120)).toEqual({
      x: POINTER_LOOK.maxDelta,
      y: -POINTER_LOOK.maxDelta
    });
    // Pico anómalo (cursor warp en Chromium/Windows) se descarta por completo
    expect(sanitizeMouseDelta(600, 5)).toEqual({ x: 0, y: 0 });
    expect(sanitizeMouseDelta(-10, -400)).toEqual({ x: 0, y: 0 });
    // Valores no numéricos se descartan
    expect(sanitizeMouseDelta(NaN, 10)).toEqual({ x: 0, y: 0 });
  });

  // --------------------------------------------------------------------------
  // PRUEBA 6: Fallback automático si `unadjustedMovement` no está soportado
  // --------------------------------------------------------------------------
  // Primero intentamos pedir Pointer Lock con `{ unadjustedMovement: true }` (entrada
  // cruda sin aceleración del sistema operativo). Si el navegador rechaza con
  // `NotSupportedError`, debemos reintentar automáticamente con el modo estándar (sin opciones).
  it('pide Pointer Lock sin aceleración y cae al modo estándar si no está soportado', async () => {
    // Guardaremos aquí el argumento recibido en cada llamada para verificar el orden exacto.
    const calls = [];
    // Simulamos un elemento `<canvas>` cuyo `requestPointerLock` falla solo cuando recibe `unadjustedMovement`.
    const el = {
      requestPointerLock: vi.fn((opts) => {
        // Registramos con qué opciones se llamó esta vez.
        calls.push(opts);
        // Si pidieron movimiento sin ajustar, devolvemos una Promesa rechazada con `NotSupportedError`.
        if (opts?.unadjustedMovement) {
          return Promise.reject(Object.assign(new Error('not supported'), { name: 'NotSupportedError' }));
        }
        // En el segundo intento (modo estándar sin opciones), la Promesa se resuelve con éxito.
        return Promise.resolve();
      })
    };
    // Invocamos la función bajo prueba pasándole nuestro elemento simulado.
    requestPointerLockUnadjusted(el);
    // Cedemos dos turnos a la cola de microtareas (Promises) para que se ejecute el `.catch(...)` interno.
    await Promise.resolve();
    await Promise.resolve();
    // Confirmamos que hubo exactamente dos llamadas: primero con `{ unadjustedMovement: true }` y luego `undefined`.
    expect(calls).toEqual([{ unadjustedMovement: true }, undefined]);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 7: No reintentar ante `SecurityError` (p. ej. cooldown tras pulsar Esc)
  // --------------------------------------------------------------------------
  // Los navegadores bloquean nuevos Pointer Lock durante ~1 segundo tras presionar Esc
  // lanzando `SecurityError`. Reintentar en ese caso solo generaría errores inútiles.
  it('no reintenta Pointer Lock ante SecurityError (ej. justo tras pulsar Esc)', async () => {
    // Simulamos un elemento que rechaza con `SecurityError` ("permiso denegado").
    const el = {
      requestPointerLock: vi.fn(() =>
        Promise.reject(Object.assign(new Error('denied'), { name: 'SecurityError' }))
      )
    };
    // Llamamos a nuestra función auxiliar de solicitud de Pointer Lock.
    requestPointerLockUnadjusted(el);
    // Dejamos drenar las promesas pendientes para dar oportunidad a cualquier reintento (que NO debe ocurrir).
    await Promise.resolve();
    await Promise.resolve();
    // Verificamos que se llamó únicamente 1 vez (sin segundo intento de respaldo)...
    expect(el.requestPointerLock).toHaveBeenCalledTimes(1);
    // ...y que esa única llamada fue el intento inicial con `{ unadjustedMovement: true }`.
    expect(el.requestPointerLock).toHaveBeenCalledWith({ unadjustedMovement: true });
  });
});
