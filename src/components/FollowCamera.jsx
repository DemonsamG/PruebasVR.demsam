/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Cámara de Seguimiento Suave y Vistas Fijas en 2D y WebXR
 * Archivo: src/components/FollowCamera.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Bienvenidos a este episodio! Hoy vamos a programar un "camarógrafo virtual"
 * inteligente capaz de perseguir a un vehículo 3D en movimiento desde tres ángulos
 * distintos (persecución, lateral y techo) o colocarse en tres vistas fijas, y todo
 * funcionando tanto en pantalla 2D normal como dentro de un visor de Realidad Virtual.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * - Pertenece a la escena interactiva del vehículo (`BochoModel` en `Scene.jsx`),
 *   que forma parte de las experiencias 3D/VR del proyecto.
 * - Calcula en cada fotograma hacia dónde debe moverse la cámara (`targetCamPos`)
 *   y hacia dónde debe mirar (`lookTarget`), tanto en modo seguimiento activo como
 *   en vistas fijas (`origin`, `center`, `aerial`).
 * - Aplica el movimiento de forma distinta según el modo:
 *   * En 2D (monitor o celular normal): mueve directamente `camera` con `lerp` y
 *     `lookAt`, y actualiza `OrbitControls` para que no pelee con la cámara.
 *   * En VR (`vrMode = true`): mueve y rota el "Camera Rig" (un `<group>` padre tipo
 *     carrito o dolly), manteniendo el horizonte completamente nivelado (`y = 0`)
 *     para evitar mareos (motion sickness) mientras el visitante puede girar la cabeza
 *     libremente con el visor.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Objetos matemáticos reutilizables fuera del componente (`_targetDir`, `_targetQuat`,
 *    `_forwardZ`): truco esencial de rendimiento en Three.js para no crear basura en
 *    memoria (Garbage Collection) 60 veces por segundo dentro de `useFrame`.
 * 2. Interpolación lineal (`Vector3.lerp`) e interpolación esférica (`Quaternion.slerp`)
 *    independientes de los FPS usando `delta` (`Math.min(1.0, delta * 12)`).
 * 3. Patrón Camera Rig / Dolly en WebXR: por qué en VR movemos al padre de la cámara
 *    y nunca inclinamos arriba/abajo el rig (`_targetDir.y = 0`).
 * 4. Detección de transiciones de estado con `useRef` (`prevVrMode`) + `useEffect`
 *    para teletransportar el rig justo en el instante de entrar a VR.
 * 5. Coordinación con `OrbitControls`: actualizar `.target` y llamar a `.update()`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Se renderiza dentro de `src/components/Scene.jsx` y se re-exporta en
 *   `src/components/index.js`.
 * - Recibe `carObj` (el nodo `'cubo'` reportado por `src/components/BochoModel.jsx`),
 *   `orbitControlsRef`, `cameraRigRef` y los flags de modo (`followActive`, `followType`,
 *   `fixedView`, `vrMode`).
 * ============================================================================
 */

// Importamos `useRef` (para guardar vectores temporales y recordar el valor previo de `vrMode`
// sin disparar re-renders) y `useEffect` (para reaccionar cuando entramos a modo VR).
import { useRef, useEffect } from 'react';

// Importamos `useFrame` (ejecuta nuestra lógica en cada fotograma) y `useThree`
// (para obtener acceso a la cámara activa de la escena) desde React Three Fiber.
import { useFrame, useThree } from '@react-three/fiber';

// Importamos Three.js para operar con vectores 3D (`Vector3`) y cuaterniones (`Quaternion`).
import * as THREE from 'three';

// Objetos auxiliares pre-asignados a nivel de módulo (se crean una sola vez en memoria).
// Reutilizarlos dentro de `useFrame` evita reservar miles de objetos por minuto y previene
// pequeños tirones (stuttering) causados por el recolector de basura de JavaScript.
// `_targetDir`: vector de dirección horizontal desde la cámara hacia el punto objetivo.
const _targetDir = new THREE.Vector3();
// `_targetQuat`: rotación objetivo (cuaternión) para orientar suavemente el Camera Rig en VR.
const _targetQuat = new THREE.Quaternion();
// `_forwardZ`: dirección "hacia adelante" por defecto de cualquier cámara en Three.js es `-Z` (`[0, 0, -1]`).
const _forwardZ = new THREE.Vector3(0, 0, -1);

// Exportamos el componente `FollowCamera`. Sus props son:
// - `carObj`: objeto 3D del vehículo (Bocho) cuya posición mundial vamos a seguir.
// - `followActive`: booleano; si es `true` seguimos al coche, si es `false` usamos `fixedView`.
// - `followType`: ángulo de seguimiento (`'chase'` detrás, `'side'` lateral, `'roof'` techo/cofre).
// - `fixedView`: cámara fija elegida cuando no seguimos al auto (`'origin'`, `'center'`, `'aerial'` o `null`).
// - `orbitControlsRef`: referencia a los controles orbitales de ratón/táctil (solo en 2D).
// - `cameraRigRef`: referencia al `<group>` contenedor de la cámara (el "carrito" usado en VR).
// - `vrMode`: indica si estamos en Realidad Virtual (por defecto `false`).
export function FollowCamera({
  carObj,
  followActive,
  followType, // 'chase' | 'side' | 'roof'
  fixedView, // 'origin' | 'center' | 'aerial' | null
  orbitControlsRef,
  cameraRigRef,
  vrMode = false
}) {
  // Extraemos la cámara principal de React Three Fiber.
  const { camera } = useThree();
  // Vector temporal reutilizable para leer la posición mundial del auto (`getWorldPosition`).
  const tempVec = useRef(new THREE.Vector3());
  // Posición objetivo hacia la que se deslizará suavemente la cámara (inicia en la vista 'origin').
  const targetCamPos = useRef(new THREE.Vector3(-445, 4.5, 32));
  // Punto 3D `[x, y, z]` al que debe apuntar la mirada de la cámara (inicia mirando a la salida).
  const lookTarget = useRef(new THREE.Vector3(-470, 4.5, 32));
  // Guardamos el valor anterior de `vrMode` para detectar exactamente el instante del cambio `false -> true`.
  const prevVrMode = useRef(vrMode);

  // Inicializar suavemente la posicion del Camera Rig al entrar a WebXR.
  // Cuando el usuario pasa de 2D a VR, colocamos el rig inmediatamente en `targetCamPos`
  // y reiniciamos la posición local de `camera` a `[0, 0, 0]` para que la cabeza del visor
  // parta justo desde el centro del rig sin un salto brusco a través del mapa.
  useEffect(() => {
    if (vrMode && !prevVrMode.current && cameraRigRef?.current) {
      cameraRigRef.current.position.copy(targetCamPos.current);
      camera.position.set(0, 0, 0);
    }
    // Actualizamos el registro del estado anterior para la próxima vez que cambie `vrMode`.
    prevVrMode.current = vrMode;
  }, [vrMode, camera, cameraRigRef]);

  // Bucle principal de animación: se ejecuta en cada fotograma antes de dibujar.
  // `state` contiene el estado de R3F y `delta` son los segundos transcurridos desde el último cuadro
  // (por ejemplo ~0.016 s a 60 FPS).
  useFrame((state, delta) => {
    // 1. Calcular posicion deseada de camara y objetivo de mirada segun el modo.
    // Si el seguimiento está activo y ya tenemos la referencia del objeto del vehículo:
    if (followActive && carObj) {
      // Leemos las coordenadas reales `[x, y, z]` del auto en el mundo y las guardamos en `tempVec.current`.
      carObj.getWorldPosition(tempVec.current);
      const carPos = tempVec.current;
      // Ajuste de desplazamiento en el eje Z (-13.2) para compensar el origen del modelo del Bocho
      // y centrar exactamente la cámara respecto al carril del coche.
      const carCenterZ = carPos.z - 13.2;

      if (followType === 'chase') {
        // Detras de la defensa trasera del Bocho: 52 unidades atrás en X, a 9.5 de altura,
        // mirando hacia el centro del auto a 5.0 de altura.
        targetCamPos.current.set(carPos.x - 52, 9.5, carCenterZ);
        lookTarget.current.set(carPos.x, 5.0, carCenterZ);
      } else if (followType === 'side') {
        // Vista lateral en acera/ventanilla mirando al auto: desplazada +25 unidades en Z
        // a un costado del vehículo para acompañar su perfil mientras avanza.
        targetCamPos.current.set(carPos.x - 16, 5.5, carCenterZ + 25);
        lookTarget.current.set(carPos.x - 16, 4.5, carCenterZ);
      } else {
        // Vista techo / cofre mirando al frente de la marcha: colocada sobre el techo
        // y mirando 30 unidades hacia adelante (`carPos.x + 30`) en la dirección del camino.
        targetCamPos.current.set(carPos.x - 12, 8.5, carCenterZ);
        lookTarget.current.set(carPos.x + 30, 4.0, carCenterZ);
      }
    } else {
      // VISTAS FIJAS (Salida, Acera, Aerea) - Operativas 100% en WebXR y 2D.
      // Cuando no seguimos al coche, elegimos una de las tres coordenadas predefinidas:
      if (fixedView === 'origin') {
        // Vista de la zona de salida del recorrido.
        targetCamPos.current.set(-445, 4.5, 32);
        lookTarget.current.set(-470, 4.5, 32);
      } else if (fixedView === 'center') {
        // Vista desde el centro / acera observando el origen del escenario `[0, 3, 0]`.
        targetCamPos.current.set(0, 4, 38);
        lookTarget.current.set(0, 3, 0);
      } else if (fixedView === 'aerial') {
        // Vista aérea panorámica elevada a 60 unidades de altura y 120 de distancia en Z.
        targetCamPos.current.set(0, 60, 120);
        lookTarget.current.set(0, 0, 0);
      }
    }

    // Factor de suavizado proporcional a `delta`: limita a `1.0` como máximo con `Math.min`
    // para que, aunque haya un bajón momentáneo de FPS (un `delta` grande), la interpolación
    // nunca se pase de largo del destino.
    const factor = Math.min(1.0, delta * 12);
    // Obtenemos el objeto 3D actual del Camera Rig (si existe).
    const rig = cameraRigRef?.current;

    // 2. Mover segun el modo: WebXR opera sobre el Camera Rig (Dolly), 2D sobre camera directamente.
    if (vrMode && rig) {
      // Deslizamos suavemente la posición del rig hacia `targetCamPos` (interpolación lineal).
      rig.position.lerp(targetCamPos.current, factor);

      // Orientar el rig en el plano horizontal para que el frente del visor (WebXR) mire a la accion.
      // Restamos `lookTarget - targetCamPos` para obtener el vector de dirección hacia el objetivo.
      _targetDir.subVectors(lookTarget.current, targetCamPos.current);
      _targetDir.y = 0; // Mantener nivelado con el horizonte en VR para evitar mareos (sin pitch ni roll).
      // Solo rotamos si existe una distancia horizontal significativa (evita dividir por cero).
      if (_targetDir.lengthSq() > 0.001) {
        // Convertimos la dirección en vector unitario (longitud 1).
        _targetDir.normalize();
        // Calculamos el cuaternión que rota el frente estándar `-Z` (`_forwardZ`) hacia `_targetDir`.
        _targetQuat.setFromUnitVectors(_forwardZ, _targetDir);
        // Aplicamos una rotación esférica suave (`slerp`) al rig para girar sin sacudidas.
        rig.quaternion.slerp(_targetQuat, Math.min(1.0, delta * 8));
      }
    } else {
      // En modo 2D (no VR): mantener rig neutral y mover la camara directamente.
      if (rig) {
        // Reiniciamos el rig al origen y sin rotación (`identity`) para que no sume transformaciones a la cámara.
        rig.position.set(0, 0, 0);
        rig.quaternion.identity();
      }
      // Acercamos suavemente la cámara hacia la posición objetivo.
      camera.position.lerp(targetCamPos.current, factor);
      // Apuntamos la cámara directamente hacia el punto de interés.
      camera.lookAt(lookTarget.current);

      // Si existen controles orbitales activos, también suavizamos su punto de pivote (`target`)
      // y llamamos a `.update()` para mantenerlos sincronizados con la cámara.
      if (orbitControlsRef?.current) {
        orbitControlsRef.current.target.lerp(lookTarget.current, Math.min(1.0, delta * 8));
        orbitControlsRef.current.update();
      }
    }
  });

  // Componente puramente lógico (no dibuja geometría visible en la escena 3D).
  return null;
}
