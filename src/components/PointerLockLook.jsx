/* ============================================================================
 * 🎬 EPISODIO: Cámara en primera persona "tipo videojuego" con Pointer Lock
 * Archivo: src/components/PointerLockLook.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! Hoy vamos a construir un control de
 * cámara súper cómodo para explorar el museo 3D desde una computadora con mouse,
 * exactamente igual que en un videojuego en primera persona.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * En una escena 3D normal con `OrbitControls`, para mirar alrededor tienes que
 * mantener presionado el botón del mouse y arrastrar una y otra vez. Eso puede
 * resultar cansado, especialmente para visitantes adultos mayores de una
 * biblioteca.
 *
 * `PointerLockLook` resuelve esto en la Experiencia 2D con mouse:
 * 1. Si haces clic directo sobre un cuadro, obra o botón 3D, lo selecciona de
 *    inmediato (sin capturar tu mouse).
 * 2. Si haces clic en el fondo (pared, piso, techo), el navegador "captura" el
 *    cursor (Pointer Lock API) y lo oculta. A partir de ahí, solo con mover el
 *    mouse giras tu cabeza/vista libremente alrededor de la sala.
 * 3. Mientras el cursor está capturado, hacer clic dispara sobre el punto
 *    central de la mira (coordinado con `GazeReticle.jsx`).
 * 4. Presionar CUALQUIER tecla (o la tecla Escape) libera el cursor al instante
 *    para volver a usar los botones HTML de la barra superior.
 *
 * Además, protege la experiencia contra un bug famoso de Windows/Chromium donde
 * el sistema genera "picos falsos" (saltos enormes de píxeles) al recentrar el
 * cursor invisible, evitando molestos "latigazos" de cámara.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - Pointer Lock API del navegador (`requestPointerLock`, `exitPointerLock`,
 *   `document.pointerLockElement`, evento `pointerlockchange`) y modo de
 *   entrada cruda sin aceleración (`unadjustedMovement: true`).
 * - Matemáticas 3D con Three.js (`THREE.Vector3`, `THREE.MathUtils.degToRad`,
 *   `THREE.MathUtils.clamp`) y trigonometría esférica: ángulos `yaw` (giro
 *   izquierda/derecha) y `pitch` (mirar arriba/abajo) usando `Math.atan2`,
 *   `Math.asin`, `Math.sin` y `Math.cos`.
 * - Integración inteligente con `OrbitControls`: en lugar de pelear con
 *   `OrbitControls`, giramos su punto objetivo (`controls.target`) alrededor
 *   de la cámara para que los viajes entre salas sigan funcionando igual.
 * - Hooks de React (`useEffect`, `useRef`) y React Three Fiber (`useThree`),
 *   incluyendo el patrón de "refs espejo" para leer props actualizadas dentro
 *   de listeners del navegador sin tener que re-suscribir eventos.
 * - Fase de captura de eventos del DOM (`addEventListener(..., true)`) y
 *   `e.stopPropagation()`.
 * - Componente React "headless" (sin interfaz visual propia: devuelve `null`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Importa `pointerHitsInteractiveObject` desde `src/utils/scenePicking.js`
 *   para saber si un clic en el canvas golpeó un botón/obra 3D (y no robar ese
 *   clic para Pointer Lock).
 * - Exporta `isPointerLockedTo` para que `src/components/GazeReticle.jsx` sepa
 *   cuándo el cursor está capturado y redirija los clics al punto central.
 * - Se monta dentro de la escena 3D principal recibiendo `enabled` (se apaga
 *   al entrar en modo VR), `orbitRef` (referencia a `OrbitControls`),
 *   `onUserLook` (avisa cuando el usuario movió la vista) y
 *   `getInteractiveObjects` (función que devuelve los objetos clicables).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES
// ----------------------------------------------------------------------------

// Hooks básicos de React:
// - `useEffect`: ejecuta efectos secundarios (como escuchar eventos del mouse y
//   teclado) cuando el componente se monta, y los limpia al desmontarse.
// - `useRef`: crea una "cajita" mutable (`.current`) cuyo valor sobrevive entre
//   renders de React SIN provocar que el componente vuelva a renderizarse.
import { useEffect, useRef } from 'react';

// Hook de React Three Fiber (`@react-three/fiber`) que nos da acceso al estado
// interno de la escena 3D: aquí extraeremos `gl` (el renderizador WebGL y su
// `<canvas>`) y `camera` (la cámara 3D actual).
import { useThree } from '@react-three/fiber';

// Biblioteca principal de gráficos 3D Three.js (vectores, utilidades matemáticas).
import * as THREE from 'three';

// Utilidad propia del proyecto que lanza un Raycaster desde el píxel del clic
// para saber si el usuario hizo clic sobre un objeto 3D interactivo visible.
import { pointerHitsInteractiveObject } from '../utils/scenePicking.js';

// ----------------------------------------------------------------------------
// 2. CONFIGURACIÓN GLOBAL DEL CONTROL DE MIRADA CON MOUSE
// ----------------------------------------------------------------------------

/**
 * Configuración del control "tipo juego" de la Experiencia 2D con mouse.
 * - sensitivity: radianes de giro por píxel de movimiento del mouse.
 * - maxPitch: inclinación máxima arriba/abajo (para no voltear la vista).
 *
 * Se exporta (`export const`) para que tanto funciones auxiliares como pruebas
 * unitarias puedan consultar exactamente los mismos umbrales.
 */
export const POINTER_LOOK = {
  // Sensibilidad del giro: cuántos radianes rota la cámara por cada píxel que
  // se mueve el mouse. 0.0011 rad ≈ 0.06° por píxel (la mitad del valor
  // inicial, que se sentía demasiado sensible para visitantes nuevos).
  sensitivity: 0.0011, // ~0.06° por píxel (la mitad del valor inicial, que se sentía demasiado sensible)
  // Inclinación vertical máxima (arriba y abajo): 55 grados convertidos a
  // radianes con `THREE.MathUtils.degToRad`. Coincide con el límite configurado
  // en OrbitControls en 2D para evitar que la cámara dé "marometas" (gimbal lock).
  maxPitch: THREE.MathUtils.degToRad(55), // igual que el límite de OrbitControls en 2D
  // Un solo evento mousemove > 250 px suele ser un pico falso de Pointer Lock en Chromium/Windows
  // cuando recentra el cursor interno; se descarta completo para evitar "latigazos" en la vista.
  spikeThreshold: 250,
  // Límite de desplazamiento por evento (~5° máx. por evento) para mantener el giro predecible.
  maxDelta: 80
};

// ----------------------------------------------------------------------------
// 3. FUNCIONES AUXILIARES PURAS (FÁCILES DE REUTILIZAR Y PROBAR CON TESTS)
// ----------------------------------------------------------------------------

/**
 * Comprueba si el cursor del navegador está actualmente capturado (Pointer Lock
 * activo) específicamente por el elemento HTML `element` (nuestro `<canvas>`).
 * Devuelve `true` si está capturado por ese elemento, o `false` en caso contrario.
 */
export function isPointerLockedTo(element) {
  // Verificamos tres cosas en orden seguro:
  // 1. `typeof document !== 'undefined'`: protege en entornos sin navegador (ej. tests en Node).
  // 2. `Boolean(element)`: evita que `null === null` dé un falso positivo si no hay elemento.
  // 3. `document.pointerLockElement === element`: propiedad estándar del DOM que apunta al
  //    elemento que tiene capturado el cursor en este momento.
  return typeof document !== 'undefined' && Boolean(element) && document.pointerLockElement === element;
}

/**
 * Filtra picos anómalos de Pointer Lock y limita el salto por evento de mousemove.
 * Devuelve { x: 0, y: 0 } cuando el evento es un pico falso (cursor warp) o no numérico.
 *
 * @param {number} movementX - Desplazamiento horizontal del mouse en píxeles desde el último evento.
 * @param {number} movementY - Desplazamiento vertical del mouse en píxeles desde el último evento.
 * @param {object} cfg - Objeto de configuración (por defecto usa `POINTER_LOOK`).
 */
export function sanitizeMouseDelta(movementX, movementY, cfg = POINTER_LOOK) {
  // 1. Validación defensiva: si alguno no es un número finito (por ejemplo `NaN`,
  //    `undefined` o `Infinity`), devolvemos cero para no corromper la cámara.
  if (!Number.isFinite(movementX) || !Number.isFinite(movementY)) return { x: 0, y: 0 };
  // 2. Filtro antipicos: si el valor absoluto (`Math.abs`) supera `spikeThreshold`
  //    (250 px en un solo frame), asumimos un salto falso del sistema operativo al
  //    recentrar el cursor oculto y descartamos el evento completo.
  if (Math.abs(movementX) > cfg.spikeThreshold || Math.abs(movementY) > cfg.spikeThreshold) {
    return { x: 0, y: 0 };
  }
  // 3. Recorte suave (`clamp`): limita `x` y `y` al rango `[-maxDelta, +maxDelta]`
  //    (entre -80 y +80 px) para que incluso un movimiento muy brusco sea fluido.
  return {
    x: THREE.MathUtils.clamp(movementX, -cfg.maxDelta, cfg.maxDelta),
    y: THREE.MathUtils.clamp(movementY, -cfg.maxDelta, cfg.maxDelta)
  };
}

/**
 * Solicita Pointer Lock sin aceleración del sistema operativo (Windows Raw Input).
 * Si el navegador o SO no soporta `unadjustedMovement`, reintenta automáticamente
 * con `requestPointerLock()` estándar.
 *
 * Nota didáctica: Windows aplica "aceleración del puntero" por defecto; en un
 * entorno 3D eso puede provocar saltos irregulares. Pedir `unadjustedMovement: true`
 * solicita la lectura directa del sensor del mouse cuando el navegador la soporta.
 */
export function requestPointerLockUnadjusted(el) {
  // Encadenamiento opcional (`el?.requestPointerLock`): si el elemento no existe
  // o el navegador (ej. algunos móviles) no soporta Pointer Lock, salimos sin error.
  if (typeof el?.requestPointerLock !== 'function') return;

  // Función interna de respaldo ("fallback") que llama a la versión clásica sin opciones.
  const requestStandard = () => {
    try {
      // En navegadores modernos `requestPointerLock()` puede devolver una Promesa.
      const fallback = el.requestPointerLock();
      // Si devolvió una Promesa (tiene método `.catch`), silenciamos rechazos
      // esperables (por ejemplo, si el usuario soltó rápido o cerró la pestaña).
      if (fallback && typeof fallback.catch === 'function') fallback.catch(() => {});
    } catch {
      // Sin Pointer Lock (iframe sin permiso, navegador antiguo): se mantiene el arrastre normal
    }
  };

  // Primer intento: solicitamos Pointer Lock en modo crudo (`unadjustedMovement: true`).
  try {
    const result = el.requestPointerLock({ unadjustedMovement: true });
    // Si devuelve una Promesa, escuchamos si el navegador responde `NotSupportedError`
    // (muy común en ciertos sistemas/drivers) y entonces activamos el respaldo estándar.
    if (result && typeof result.catch === 'function') {
      result.catch((err) => {
        if (err?.name === 'NotSupportedError') requestStandard();
      });
    }
  } catch {
    // Si el navegador ni siquiera acepta un objeto de opciones y lanza una excepción
    // síncrona, caemos directamente al respaldo estándar.
    requestStandard();
  }
}

/**
 * Calcula la nueva dirección de la mirada tras mover el mouse (`movementX`/`Y` en píxeles).
 * Mover a la derecha gira a la derecha; mover hacia abajo inclina hacia abajo.
 * Devuelve un `THREE.Vector3` unitario (longitud 1) nuevo sin modificar el vector `dir` original.
 *
 * ¿Cómo funcionan las matemáticas aquí?
 * Pensamos en la dirección de la mirada como un punto sobre una esfera de radio 1:
 * - `yaw` (guiñada): ángulo horizontal alrededor del eje vertical Y (como decir "no" con la cabeza).
 * - `pitch` (cabeceo): ángulo vertical de elevación (como decir "sí" con la cabeza).
 */
export function rotateLookDirection(dir, movementX, movementY, cfg = POINTER_LOOK) {
  // Clonamos `dir` para no mutar el vector de entrada y lo normalizamos (longitud = 1).
  const d = dir.clone().normalize();
  // Convertimos el vector cartesiano (x, y, z) a ángulos esféricos (yaw, pitch):
  // - `Math.atan2(d.x, d.z)` obtiene el ángulo horizontal en radianes.
  let yaw = Math.atan2(d.x, d.z);
  // - `Math.asin(d.y)` obtiene el ángulo vertical. Usamos `clamp(..., -1, 1)` antes
  //   porque imprecisiones de punto flotante (ej. 1.0000001) harían que `asin` diera `NaN`.
  let pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
  // Aplicamos el movimiento horizontal: restamos porque en el sistema de coordenadas
  // derecho de Three.js, girar la vista a la derecha reduce el ángulo en `atan2(x, z)`.
  yaw -= movementX * cfg.sensitivity;
  // Aplicamos el movimiento vertical y lo encerramos entre `-maxPitch` y `+maxPitch`
  // para que el visitante no pueda girar la cabeza al revés.
  pitch = THREE.MathUtils.clamp(pitch - movementY * cfg.sensitivity, -cfg.maxPitch, cfg.maxPitch);
  // Reconstruimos el nuevo vector unitario (x, y, z) desde los ángulos actualizados:
  // `cp = cos(pitch)` proyecta el radio sobre el plano horizontal XZ.
  const cp = Math.cos(pitch);
  return new THREE.Vector3(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
}

// ----------------------------------------------------------------------------
// 4. COMPONENTE REACT THREE FIBER: PointerLockLook
// ----------------------------------------------------------------------------

/**
 * Experiencia 2D con mouse "como en un juego":
 * - Un clic directo sobre un objeto interactivo lo selecciona. Un clic en el fondo captura el cursor.
 * - Mover el mouse gira la vista en primera persona (la cámara no se desplaza).
 * - Los clics se disparan en el punto central (lo resuelve GazeReticle).
 * - Cualquier tecla (o Esc) libera el cursor para usar los botones de la barra superior.
 * La vista gira moviendo el objetivo de OrbitControls alrededor de la cámara, así que la
 * navegación a salas y el arrastre con el cursor libre siguen funcionando igual.
 *
 * Props:
 * - `enabled`: booleano; `true` en Experiencia 2D, `false` en modo VR o cuando está deshabilitado.
 * - `orbitRef`: ref de React que apunta a la instancia de `OrbitControls` de la escena.
 * - `onUserLook`: callback opcional `(dx, dy)` que se invoca cada vez que el usuario gira la vista.
 * - `getInteractiveObjects`: función que devuelve los objetos 3D clicables en ese momento.
 */
export function PointerLockLook({ enabled, orbitRef, onUserLook, getInteractiveObjects }) {
  // Extraemos de React Three Fiber:
  // - `gl`: el renderizador WebGL (`gl.domElement` es el `<canvas>` real en la página).
  // - `camera`: la cámara 3D de la escena.
  const { gl, camera } = useThree();

  // Patrón "Ref Espejo": guardamos `enabled` en un ref y lo actualizamos en cada render.
  // ¿Por qué? Así los listeners del `useEffect` siempre leen el valor más reciente
  // (`enabledRef.current`) sin necesidad de desmontar y volver a registrar listeners.
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  // Mismo patrón "Ref Espejo" para el callback `onUserLook`.
  const onUserLookRef = useRef(onUserLook);
  onUserLookRef.current = onUserLook;

  // `armedRef`: indica si el control está "armado" (listo para girar la cámara con el mouse).
  // Solo se arma al hacer clic en el canvas y se desarma al instante al pulsar cualquier tecla.
  const armedRef = useRef(false);

  // `justLockedRef`: bandera que se activa justo en el instante en que Pointer Lock entra.
  // Sirve para descartar un posible primer salto brusco del navegador al ocultar el cursor.
  const justLockedRef = useRef(false);

  // --------------------------------------------------------------------------
  // EFECTO 1: Registro principal de eventos de mouse, teclado y Pointer Lock
  // --------------------------------------------------------------------------
  useEffect(() => {
    // Referencia directa al elemento `<canvas>` de WebGL.
    const el = gl.domElement;
    // Vector 3D reutilizable para calcular la dirección actual de la cámara sin crear
    // objetos nuevos en cada movimiento del mouse (mejor rendimiento / menos basura en memoria).
    const dir = new THREE.Vector3();

    // "Armado": la vista solo sigue al mouse después de un clic en la escena. Cualquier tecla lo
    // desarma al instante (aunque el navegador tarde en soltar el cursor o no lo suelte), y
    // también al soltar el cursor por cualquier motivo. Volver a mirar requiere otro clic.
    const onPointerDown = (e) => {
      // Solo reaccionamos si el modo está habilitado, el dispositivo es un mouse (no dedo táctil)
      // y el botón pulsado es el izquierdo (`e.button === 0`).
      if (!enabledRef.current || e.pointerType !== 'mouse' || e.button !== 0) return;
      // Si el cursor YA estaba capturado por nuestro canvas, simplemente aseguramos
      // que el control siga armado y dejamos que `GazeReticle` procese el clic central.
      if (isPointerLockedTo(el)) {
        armedRef.current = true;
        return;
      }
      // Si el clic fue sobre un botón HTML, menú flotante o ventana superpuesta (no sobre
      // el `<canvas>` directamente), no capturamos el mouse.
      if (e.target !== el) return; // clics en botones o ventanas HTML no activan el control
      // Si este navegador no soporta la API de Pointer Lock, no hacemos nada.
      if (typeof el.requestPointerLock !== 'function') return;
      // Lanzamos un rayo en el píxel del clic: si el usuario hizo clic directamente sobre
      // una obra o botón 3D, NO capturamos el cursor para que el clic llegue a ese objeto.
      if (pointerHitsInteractiveObject(e, el, camera, getInteractiveObjects())) return;
      // El clic cayó en el fondo del museo: armamos el control de mirada...
      armedRef.current = true;
      // Este clic solo captura el cursor: no debe llegar a OrbitControls (empezaría un arrastre
      // cuyo "soltar" se bloquea con el cursor capturado; al liberarlo con una tecla, el arrastre
      // seguía activo y la vista se movía sin hacer clic) ni a los objetos de la escena.
      e.stopPropagation();
      // Pedimos al navegador capturar el cursor (preferiblemente en modo crudo sin aceleración).
      requestPointerLockUnadjusted(el);
    };

    // Handler que se dispara cada vez que el mouse se mueve mientras está capturado.
    const onMouseMove = (e) => {
      // Obtenemos la instancia actual de OrbitControls desde su ref.
      const controls = orbitRef?.current;
      // Solo giramos la cámara si: está habilitado, está armado, existe OrbitControls
      // y el cursor sigue efectivamente capturado por nuestro `<canvas>`.
      if (!enabledRef.current || !armedRef.current || !controls || !isPointerLockedTo(el)) return;
      // Si no hubo desplazamiento real ni en X ni en Y, salimos de inmediato.
      if (!e.movementX && !e.movementY) return;
      // Primer evento justo después de entrar a Pointer Lock: algunos navegadores envían
      // un salto fantasma al centrar el cursor; si supera 40 px lo descartamos.
      if (justLockedRef.current) {
        justLockedRef.current = false;
        if (Math.abs(e.movementX) > 40 || Math.abs(e.movementY) > 40) return;
      }
      // Pasamos el delta por nuestro filtro antipicos y recorte suave (`maxDelta`).
      const { x: dx, y: dy } = sanitizeMouseDelta(e.movementX, e.movementY);
      // Si tras sanitizar quedó en (0, 0), no hay nada que rotar.
      if (!dx && !dy) return;
      // Notificamos al componente padre (si proporcionó `onUserLook`) cuánto se giró la vista.
      onUserLookRef.current?.(dx, dy);
      // Calculamos el vector actual desde la cámara hacia el objetivo de OrbitControls:
      // `dir = controls.target - camera.position`.
      dir.copy(controls.target).sub(camera.position);
      // Guardamos la distancia actual cámara -> objetivo (o 1 si fuera 0) para mantenerla constante.
      const dist = dir.length() || 1;
      // Calculamos el nuevo vector unitario de mirada tras aplicar `(dx, dy)`.
      const next = rotateLookDirection(dir, dx, dy);
      // Recolocamos `controls.target` en la nueva dirección a la misma distancia `dist`:
      // `target = camera.position + next * dist`. Así la cámara gira sobre su propio eje.
      controls.target.copy(camera.position).addScaledVector(next, dist);
      // Indicamos a OrbitControls que aplique el nuevo objetivo a la cámara inmediatamente.
      controls.update();
    };

    // Cualquier tecla desactiva el control del mouse y libera el cursor (Esc lo hace el navegador)
    const onKeyDown = () => {
      // Si ya estaba desarmado y sin Pointer Lock, no hacemos nada.
      if (!armedRef.current && !isPointerLockedTo(el)) return;
      // Desarmamos al instante para detener cualquier giro inmediato.
      armedRef.current = false;
      // Pedimos al navegador que libere el cursor si todavía está capturado.
      if (isPointerLockedTo(el)) document.exitPointerLock?.();
    };

    // Escucha oficial del navegador cuando entra o sale del estado Pointer Lock
    // (por ejemplo, si el usuario presiona Esc, cambia de ventana o hace Alt+Tab).
    const onLockChange = () => {
      const locked = isPointerLockedTo(el);
      if (!locked) {
        // Al salir de Pointer Lock, desarmamos todo para que el usuario deba hacer clic de nuevo.
        armedRef.current = false;
        justLockedRef.current = false;
      } else {
        // Al entrar a Pointer Lock, activamos la protección para el primer `mousemove`.
        justLockedRef.current = true;
      }
    };

    // Suscribimos todos los eventos del DOM:
    // - El tercer parámetro `true` indica fase de CAPTURA (se ejecuta de arriba hacia abajo,
    //   antes de llegar al canvas o a otros listeners).
    // En fase de captura sobre window: llega aunque la retícula detenga la propagación del clic
    window.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('mousemove', onMouseMove);
    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('pointerlockchange', onLockChange);

    // Función de limpieza ("cleanup"): React la llama al desmontar el componente o si
    // cambian las dependencias, evitando fugas de memoria y listeners duplicados.
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('pointerlockchange', onLockChange);
    };
  }, [gl, camera, orbitRef, getInteractiveObjects]);

  // --------------------------------------------------------------------------
  // EFECTO 2: Liberar el cursor automáticamente si se desactiva el control
  // --------------------------------------------------------------------------
  // Al entrar a VR (o desactivarse) se libera el cursor
  useEffect(() => {
    if (!enabled && isPointerLockedTo(gl.domElement)) document.exitPointerLock?.();
  }, [enabled, gl]);

  // --------------------------------------------------------------------------
  // EFECTO 3: Coordinar `OrbitControls.enableRotate` con Pointer Lock
  // --------------------------------------------------------------------------
  // Mientras el cursor está capturado, el arrastre de OrbitControls no aplica
  // (nosotros controlamos la rotación en `onMouseMove`). Al soltar el cursor,
  // `enableRotate` vuelve a `true` para que el arrastre tradicional siga activo.
  useEffect(() => {
    const el = gl.domElement;
    const onChange = () => {
      const controls = orbitRef?.current;
      if (controls) controls.enableRotate = !isPointerLockedTo(el);
    };
    document.addEventListener('pointerlockchange', onChange);
    return () => document.removeEventListener('pointerlockchange', onChange);
  }, [gl, orbitRef]);

  // Este componente es puramente lógico ("headless"): no dibuja ninguna geometría 3D
  // ni elemento HTML, por eso devuelve `null`.
  return null;
}

// Exportación por defecto además de la nombrada (`export function PointerLockLook`)
// para mayor flexibilidad al importarlo en otros módulos.
export default PointerLockLook;
