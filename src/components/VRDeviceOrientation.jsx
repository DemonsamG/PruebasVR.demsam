/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Giroscopio de Celular a Cámara 3D en VR (Cuaterniones y Calibración)
 * Archivo: src/components/VRDeviceOrientation.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! Hoy vamos a resolver uno de los retos más
 * fascinantes (y delicados) de la Realidad Virtual en la web: convertir los ángulos
 * del giroscopio de un celular (`alpha`, `beta`, `gamma`) en la rotación exacta de
 * una cámara 3D de Three.js, sin bloqueos de cardán (gimbal lock) y calibrando
 * automáticamente hacia dónde mira el visitante al ponerse el visor.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * - En iPhone (Safari/iOS) y navegadores que NO soportan WebXR nativo, BiblioVR usa
 *   un modo visor Cardboard propio compuesto por dos piezas:
 *   1. `StereoVRManager.jsx` (divide la pantalla en ojo izquierdo y ojo derecho con
 *      distorsión de lentes).
 *   2. Este archivo, `VRDeviceOrientation.jsx`, que lee el giroscopio del teléfono
 *      para que al girar la cabeza en la vida real gires la vista dentro del Museo
 *      Virtual Wixárika.
 * - Incluye auto-calibración al recibir la primera lectura válida y una función
 *   `recenter()` expuesta mediante `onRecenterRef`: sin importar si el usuario está
 *   mirando al norte, sur, este u oeste en la biblioteca física, su vista inicial
 *   apunta exactamente hacia el muro de "Bienvenida" (+Z en el mundo), tomando en
 *   cuenta incluso el giro del `Camera Rig` padre.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Eventos del sensor de orientación del navegador: `deviceorientation` y
 *    `deviceorientationabsolute` (`alpha` = brújula/yaw, `beta` = inclinación/pitch,
 *    `gamma` = ladeado/roll) más el ángulo de pantalla (`portrait` vs `landscape`).
 * 2. Ángulos de Euler (`'YXZ'`) y Cuaterniones (`THREE.Quaternion`): por qué se
 *    combinan con un giro fijo de `-90°` en X (`_q1`) y `-screenAngle` en Z (`_q0`)
 *    para pasar del sistema de coordenadas del teléfono al sistema 3D de Three.js.
 * 3. Trigonometría para recentrado: `Math.atan2` para calcular el ángulo horizontal
 *    (yaw) real de la cámara y normalizar ángulos al rango `[-π, +π]` (`wrapAngle`).
 * 4. Jerarquía de transformaciones (`camera.parent.getWorldQuaternion`): cómo sumar
 *    la rotación del grupo padre (rig) al calibrar el frente real en el mundo.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Se monta en `src/components/MuseumScene.jsx` (y en `src/components/Scene.jsx`)
 *   cuando el usuario activa el modo visor sin sesión WebXR nativa.
 * - Expone su acción `recenter` al exterior a través de `onRecenterRef`, para que
 *   el menú VR o un botón de la interfaz pueda recentrar la mirada en cualquier momento.
 * - Trabaja en equipo con `StereoVRManager.jsx`, que toma la cámara rotada por este
 *   componente y renderiza las imágenes estereoscópicas de ambos ojos.
 * ============================================================================
 */

// Importamos `useEffect` (para suscribir y limpiar los eventos del giroscopio y pantalla)
// y `useRef` (para guardar datos del sensor y banderas de calibración sin provocar re-renders).
import { useEffect, useRef } from 'react';

// Importamos `useFrame` (actualiza la rotación de la cámara en cada fotograma) y
// `useThree` (obtiene la cámara principal) desde React Three Fiber.
import { useFrame, useThree } from '@react-three/fiber';

// Importamos Three.js para matemáticas 3D (vectores, ángulos de Euler, cuaterniones y conversión de grados a radianes).
import * as THREE from 'three';

// Objetos matemáticos reutilizables a nivel de módulo para evitar asignaciones de memoria
// dentro del bucle de 60+ FPS (`useFrame`):
// `_zee`: eje Z unitario `[0, 0, 1]`, usado para rotar según la orientación de la pantalla.
const _zee = new THREE.Vector3(0, 0, 1);
// `_euler`: contenedor temporal para los ángulos `(beta, alpha, -gamma)` en orden `'YXZ'`.
const _euler = new THREE.Euler();
// `_q0`: cuaternión temporal para compensar la rotación de la pantalla (vertical u horizontal).
const _q0 = new THREE.Quaternion();
// `_q1`: cuaternión constante de rotación `-90°` (`-PI/2`) alrededor del eje X.
// Recuerda que un cuaternión de ángulo `θ` en X es `(sin(θ/2), 0, 0, cos(θ/2))`; para `-90°`,
// `θ/2 = -45°`, así que `sin(-45°) = -√0.5` y `cos(-45°) = +√0.5`.
// Esto alinea la cámara (que mira por la parte trasera del teléfono) con el eje `-Z` de Three.js.
const _q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -PI/2 en eje X
// `_fwd`: vector auxiliar para calcular hacia dónde apunta el frente de la cámara al recentrar.
const _fwd = new THREE.Vector3();
// `_parentQuat`: cuaternión mundial del nodo padre de la cámara (por ejemplo, el Camera Rig).
const _parentQuat = new THREE.Quaternion();
// `_parentEuler`: ángulos de Euler extraídos del padre para leer su giro horizontal (`y`).
const _parentEuler = new THREE.Euler();

/** Ángulo horizontal (yaw) de una dirección: 0 = mirando a +Z (Bienvenida). */
// `Math.atan2(v.x, v.z)` devuelve el ángulo en radianes respecto al eje `+Z`:
// si `v = (0, 0, 1)` devuelve `0`; si `v = (1, 0, 0)` (+X) devuelve `+π/2` (90°).
const yawOf = (v) => Math.atan2(v.x, v.z);
// Envuelve cualquier ángulo en radianes `a` al rango equivalente más corto `[-π, +π]`,
// evitando saltos bruscos al cruzar los 360° (2π).
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Orientación de la cámara a partir del sensor (sin aplicar todavía el ajuste de calibración). */
// Convierte la lectura bruta `dev` (`alpha`, `beta`, `gamma` en grados), más un desplazamiento
// horizontal `alphaOffset` (en radianes) y el ángulo de pantalla `screenAngleDeg` (en grados),
// en un cuaternión de Three.js escrito directamente sobre `target`.
function deviceQuaternion(target, dev, alphaOffset, screenAngleDeg) {
  // `alpha`: giro sobre el eje vertical (brújula, 0° a 360°), sumado a nuestro offset de calibración.
  const alpha = dev.alpha ? THREE.MathUtils.degToRad(dev.alpha) + alphaOffset : alphaOffset;
  // `beta`: inclinación adelante/atrás del teléfono (-180° a 180°).
  const beta = dev.beta ? THREE.MathUtils.degToRad(dev.beta) : 0;
  // `gamma`: inclinación izquierda/derecha (-90° a 90°).
  const gamma = dev.gamma ? THREE.MathUtils.degToRad(dev.gamma) : 0;
  // `orient`: ángulo de la pantalla (0° vertical, 90° o -90° horizontal en modo visor Cardboard).
  const orient = THREE.MathUtils.degToRad(screenAngleDeg);
  // Cargamos los ángulos en orden `'YXZ'` (estándar W3C para `DeviceOrientationControls`:
  // primero giro horizontal Y, luego cabeceo X, finalmente alabeo -Z).
  _euler.set(beta, alpha, -gamma, 'YXZ');
  // Convertimos los ángulos de Euler al cuaternión `target`.
  target.setFromEuler(_euler);
  // Multiplicamos por `_q1` (-90° en X) para orientar la cámara desde la parte trasera del celular hacia la escena.
  target.multiply(_q1);
  // Multiplicamos por `_q0` (-orient en Z) para compensar cómo está girada la pantalla (ej. teléfono acostado en el visor).
  target.multiply(_q0.setFromAxisAngle(_zee, -orient));
  // Devolvemos el cuaternión resultante.
  return target;
}

// Exportamos el componente funcional `VRDeviceOrientation`.
// Props:
// - `onRecenterRef`: ref opcional donde exponemos la función `recenter()` para el menú/UI.
// - `carObj` y `followActive`: opcionales del prototipo del vehículo (en el museo no se pasan).
export function VRDeviceOrientation({ onRecenterRef, carObj, followActive }) {
  // Obtenemos la cámara principal de React Three Fiber.
  const { camera } = useThree();
  // Último evento de giroscopio recibido desde el navegador (empieza en `null` hasta tener datos).
  const orientationData = useRef(null);
  // Ángulo actual de rotación de la pantalla en grados (0, 90, -90 o 180).
  const screenAngle = useRef(0);
  // Desplazamiento horizontal en radianes que alinea el "frente físico" del usuario con el frente virtual.
  const alphaOffset = useRef(0);
  // Bandera que indica si ya hicimos la calibración inicial automática al recibir el primer dato del sensor.
  const hasCalibrated = useRef(false);

  // Funcion para recentrar la vista hacia el frente del escenario o del auto.
  // La calibración se hace en el siguiente cuadro, midiendo hacia dónde mira REALMENTE la cámara
  // (incluido el giro del rig padre, que en VR está a 180°). Antes se fijaba 180° solo con el
  // sensor y, sumado al giro del rig, la vista arrancaba en Deidades en vez de Bienvenida.
  const pendingRecenter = useRef(false);
  // Al invocar `recenter()`, solo encendemos la bandera `pendingRecenter` para que `useFrame`
  // calcule el nuevo `alphaOffset` en el siguiente fotograma con los matrices del mundo al día.
  const recenter = () => {
    pendingRecenter.current = true;
  };

  // Mantenemos sincronizado `onRecenterRef.current` con nuestra función `recenter`
  // para que cualquier botón externo pueda pedir recentrado cuando quiera.
  useEffect(() => {
    if (onRecenterRef) {
      onRecenterRef.current = recenter;
    }
  });

  // Efecto de montaje (dependencias `[]`): se suscribe a los eventos de pantalla y giroscopio
  // del navegador y los limpia al desmontar el componente.
  useEffect(() => {
    // Lee el ángulo actual de la pantalla de forma compatible con navegadores modernos
    // (`window.screen.orientation.angle`) y con Safari/iOS clásicos (`window.orientation`).
    const updateScreenAngle = () => {
      if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
        screenAngle.current = window.screen.orientation.angle;
      } else if (typeof window.orientation === 'number') {
        screenAngle.current = window.orientation;
      } else {
        screenAngle.current = 0;
      }
    };

    // Callback que se dispara decenas de veces por segundo con cada lectura del giroscopio.
    const handleOrientation = (event) => {
      // Verificar si hay datos validos del sensor (en PCs sin giroscopio suelen llegar como `null`).
      if (event.beta !== null && event.gamma !== null) {
        // Guardamos la lectura más reciente en el ref para consumirla en `useFrame`.
        orientationData.current = event;

        // La primera vez que recibimos un dato válido del giroscopio, disparamos automáticamente
        // un recentrado inicial para que el usuario empiece mirando hacia Bienvenida.
        if (!hasCalibrated.current) {
          pendingRecenter.current = true;
          hasCalibrated.current = true;
        }
      }
    };

    // Leemos el ángulo inicial de pantalla de inmediato.
    updateScreenAngle();
    // Escuchamos cambios de orientación o tamaño de ventana (cuando el usuario gira el celular a horizontal).
    window.addEventListener('orientationchange', updateScreenAngle);
    window.addEventListener('resize', updateScreenAngle);
    // Escuchamos tanto `deviceorientation` (estándar iOS/móvil) como `deviceorientationabsolute`
    // (usado por algunos navegadores Android); `true` usa fase de captura.
    window.addEventListener('deviceorientation', handleOrientation, true);
    window.addEventListener('deviceorientationabsolute', handleOrientation, true);

    // Función de limpieza: al salir del modo VR desmontamos los listeners y borramos la última lectura.
    return () => {
      window.removeEventListener('orientationchange', updateScreenAngle);
      window.removeEventListener('resize', updateScreenAngle);
      window.removeEventListener('deviceorientation', handleOrientation, true);
      window.removeEventListener('deviceorientationabsolute', handleOrientation, true);
      orientationData.current = null;
    };
  }, []);

  // En cada fotograma aplicamos la orientación del giroscopio directamente a `camera.quaternion`.
  useFrame(() => {
    // Si todavía no ha llegado ningún dato del giroscopio, no tocamos la cámara.
    if (!orientationData.current) return;
    const dev = orientationData.current;

    // Si hay un recentrado pendiente (al entrar por primera vez o al pulsar "Recentrar"):
    if (pendingRecenter.current) {
      // Bajamos la bandera para hacerlo una sola vez.
      pendingRecenter.current = false;
      // Mirada actual sin ajuste (`alphaOffset = 0`), para saber hacia dónde apunta el sensor puro.
      deviceQuaternion(camera.quaternion, dev, 0, screenAngle.current);
      // Tomamos el vector "frente de la cámara" `(0, 0, -1)` y le aplicamos el cuaternión calculado.
      _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      // Calculamos el ángulo horizontal (yaw) que aporta el grupo padre (el Camera Rig), si existe.
      let parentYaw = 0;
      if (camera.parent) {
        // Obtenemos la rotación acumulada del padre en coordenadas del mundo.
        camera.parent.getWorldQuaternion(_parentQuat);
        // Extraemos únicamente su componente de giro horizontal (`y` en orden `'YXZ'`).
        parentYaw = _parentEuler.setFromQuaternion(_parentQuat, 'YXZ').y;
      }
      // Objetivo en el mundo: Bienvenida (+Z, yaw = 0), o el frente del auto (+X, yaw = PI/2) en el prototipo anterior.
      const targetWorldYaw = followActive && carObj ? Math.PI / 2 : 0;
      // Calculamos el `alphaOffset` exacto que compensa tanto el giro del rig padre como
      // la dirección física actual del usuario, envuelto a `[-π, +π]`.
      alphaOffset.current = wrapAngle(targetWorldYaw - parentYaw - yawOf(_fwd));
    }

    // Aplicamos finalmente la orientación completa del giroscopio con el `alphaOffset` calibrado.
    deviceQuaternion(camera.quaternion, dev, alphaOffset.current, screenAngle.current);
  });

  // Componente lógico sin representación visual en la escena.
  return null;
}
