/*
 * ============================================================================
 * EPISODIO: PANEL FLOTANTE DE TUTORIAL EN REALIDAD VIRTUAL (WixarikaVRTutorialPanel.jsx)
 * ============================================================================
 * ¡Hola! En este episodio construimos la primera pantalla de bienvenida que ve
 * un visitante cuando se pone el visor VR en la biblioteca: un panel 3D grande,
 * calmado y con solo 3 pasos cortísimos para aprender a usar el museo en segundos.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Muchos visitantes de la biblioteca (incluyendo adultos mayores) nunca han
 * usado un visor VR (como Cardboard o Homido Grab). Si el tutorial apareciera
 * fijo en una pared detrás de ellos, ¡ni siquiera lo verían!
 * Por eso este componente hace algo muy inteligente:
 * 1. Al entrar a VR, espera 0.35 segundos a que el giroscopio / WebXR entregue
 *    la dirección REAL hacia donde está mirando la cabeza del usuario.
 * 2. Coloca el panel exactamente a 2.4 metros frente a su mirada (un tamaño de
 *    letra cómodo de ~2.7° de altura angular).
 * 3. Si el visitante gira la cabeza más de 50 grados hacia otro lado, el panel
 *    se desliza suavemente (`lerp`) de vuelta frente a sus ojos, y siempre rota
 *    (`lookAt`) para mirarlo de frente.
 * 4. Registra su propio fondo como "bloqueador" (`isBlocker: true`) para que la
 *    mirada no abra por accidente una obra del museo que esté detrás del panel.
 * 5. Se cierra cuando el visitante activa el botón naranja "Comenzar".
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - `useThree` (`@react-three/fiber`): cómo acceder a la cámara 3D activa (`camera`).
 * - `useFrame`: el bucle de animación que corre en cada fotograma (~60-90 FPS)
 *   recibiendo `delta` (segundos transcurridos desde el fotograma anterior).
 * - Optimización de memoria en VR con `useRef(new THREE.Vector3())`: por qué
 *   reutilizamos vectores en lugar de hacer `new THREE.Vector3()` dentro de
 *   `useFrame` (evita pausas del Garbage Collector que marean en VR).
 * - Álgebra vectorial 3D: proyectar la dirección de la mirada al plano horizontal
 *   (`y = 0`), calcular ángulos entre vectores (`angleTo`), interpolación lineal
 *   suave (`lerp`) y orientación hacia la cámara (`lookAt`).
 * - Convención del proyecto para texto 3D: usar `Text` de `./VRText.jsx` (NO el
 *   de `@react-three/drei`) y solo caracteres Latin-1 para que Troika no pierda
 *   el texto dentro del visor VR.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Usa `Text` de `./VRText.jsx` para texto 3D legible en el visor.
 * - Usa `LucideVRIcon` de `./LucideVRIcon.jsx` para ilustrar los 3 pasos.
 * - Usa `WixarikaVRButton` de `./WixarikaVRButton.jsx` para el botón "Comenzar".
 * - Recibe `onClose`, `registerMesh` y `unregisterMesh` desde el controlador
 *   principal de la experiencia VR del museo.
 * ============================================================================
 */

// Importamos React y los hooks `useEffect` (registrar el fondo bloqueador) y
// `useRef` (guardar referencias al grupo/malla 3D y variables de animación sin disparar re-renders).
import React, { useEffect, useRef } from 'react';
// Importamos hooks de React Three Fiber:
// - `useFrame`: ejecuta una función en cada fotograma del motor 3D.
// - `useThree`: nos da acceso al estado interno de Three.js (como la `camera` activa).
import { useFrame, useThree } from '@react-three/fiber';
// Importamos `Text` desde nuestro wrapper local `VRText.jsx` (convención obligatoria del
// proyecto: garantiza contraste adecuado en el visor VR y evita problemas con fuentes).
import { Text } from './VRText.jsx';
// Importamos Three.js para crear vectores 3D (`Vector3`) y convertir grados a radianes (`degToRad`).
import * as THREE from 'three';
// Importamos el botón estándar interactivo VR para el botón "Comenzar".
import { WixarikaVRButton } from './WixarikaVRButton.jsx';
// Importamos el renderizador de íconos SVG vectoriales para acompañar cada instrucción.
import { LucideVRIcon } from './LucideVRIcon.jsx';

// Ancho del panel de tutorial en metros 3D (3.4 m).
const PANEL_W = 3.4;
// Alto del panel de tutorial en metros 3D (2.1 m).
const PANEL_H = 2.1;
// Distancia en metros a la que flota el panel frente a los ojos del visitante.
// A 2.4 m, una letra de 0.135 m subtiende ~2.7° de campo visual: muy cómoda de leer en VR.
const DISTANCE = 2.4; // m frente al visitante (letra de ~2.7° de alto: se lee sin esfuerzo en el visor)
// Ángulo máximo (50 grados convertidos a radianes) que el usuario puede apartar la vista
// antes de que el panel vuelva suavemente a colocarse frente a su mirada.
const REFOLLOW_ANGLE = THREE.MathUtils.degToRad(50); // si se aleja más, el panel vuelve al frente

/**
 * Tutorial VR mínimo: frases cortas, letra grande y sin íconos (los íconos parecían botones).
 * Incluye que también se puede usar el botón del visor (Homido Grab / Cardboard).
 */
// Lista exportada con las 3 instrucciones ultra-breves en español (solo caracteres Latin-1).
// Se exporta para que las pruebas unitarias puedan verificar el contenido y accesibilidad.
export const VR_TUTORIAL_STEPS = [
  'Mueve la cabeza para mirar.',
  'Mira una imagen 2 segundos para abrirla.',
  'O pulsa el botón del visor.'
];

/** Ícono de Lucide de cada paso (mismo orden que VR_TUTORIAL_STEPS): mirar, esperar, pulsar. */
// Arreglo paralelo a `VR_TUTORIAL_STEPS`: el índice 0 corresponde al paso 0, etc.
export const VR_TUTORIAL_ICONS = ['eye', 'timer', 'hand-pointer'];

/**
 * Tutorial inicial de la Experiencia VR (panel 3D frente al visitante).
 * Se coloca frente a la mirada al iniciar y, si el visitante gira mucho, vuelve suavemente
 * al frente para que siempre pueda leerse. Se cierra con el botón "Comenzar" (mirada o botón del visor).
 */
// Componente funcional principal del panel de tutorial VR.
// Props:
// - `onClose`: callback que oculta/cierra el tutorial al pulsar "Comenzar".
// - `registerMesh` / `unregisterMesh`: registro de mallas en el raycaster VR.
export function WixarikaVRTutorialPanel({ onClose, registerMesh, unregisterMesh }) {
  // Extraemos la cámara activa de la escena 3D (en VR es la cámara estereoscópica del visor).
  const { camera } = useThree();
  // Referencia al `<group>` raíz del panel para moverlo y rotarlo directamente a 60-90 FPS.
  const groupRef = useRef();
  // Referencia a la malla del fondo crema para registrarla como bloqueador del raycaster.
  const bgRef = useRef();
  // Bandera mutable que indica si el panel ya se ubicó por primera vez frente a la mirada.
  const placed = useRef(false);
  // Acumulador del tiempo transcurrido (en segundos) desde que se montó el tutorial.
  const elapsed = useRef(0);
  // Vectores 3D pre-asignados UNA sola vez en `useRef` para reutilizarlos en cada fotograma
  // dentro de `useFrame` sin crear basura en memoria:
  // - `goal`: posición objetivo `[x, y, z]` hacia donde se deslizará el panel.
  const goal = useRef(new THREE.Vector3());
  // - `camPos`: posición actual en el mundo de los ojos/cámara del visitante.
  const camPos = useRef(new THREE.Vector3());
  // - `camDir`: vector unitario hacia donde está mirando la cámara (proyectado en horizontal).
  const camDir = useRef(new THREE.Vector3());
  // - `toPanel`: vector horizontal desde la cámara hacia la posición actual del panel.
  const toPanel = useRef(new THREE.Vector3());

  // El fondo bloquea la retícula para no seleccionar cuadros que queden detrás del panel.
  // Al montar el panel, registramos el plano de fondo con `isBlocker: true` en el raycaster VR,
  // y al cerrarlo (cleanup del `useEffect`) lo desregistramos.
  useEffect(() => {
    const mesh = bgRef.current;
    if (mesh) {
      // `isBlocker: true` le avisa al sistema de raycasting que el rayo se detiene aquí
      // pero no debe disparar clic ni hover como si fuera un botón.
      mesh.userData = { id: 'vr-tutorial-backdrop-blocker', isBlocker: true };
      registerMesh?.(mesh);
    }
    // Limpieza al desmontar el panel de tutorial.
    return () => {
      if (mesh) unregisterMesh?.(mesh);
    };
  }, [registerMesh, unregisterMesh]);

  // Bucle por fotograma de React Three Fiber.
  // El primer parámetro `_` es el estado de Three (no lo usamos) y `delta` son los segundos
  // transcurridos desde el frame anterior (ej. ~0.016 s a 60 FPS), útil para animaciones suaves
  // e independientes de la velocidad de refresco del dispositivo.
  useFrame((_, delta) => {
    // Obtenemos el grupo 3D real; si aún no existe, salimos de este frame.
    const group = groupRef.current;
    if (!group) return;
    // Sumamos el tiempo de este fotograma al reloj interno del componente.
    elapsed.current += delta;

    // Actualizamos la matriz global de la cámara para asegurarnos de leer su postura más reciente.
    camera.updateWorldMatrix(true, false);
    // Leemos la posición actual de la cabeza/cámara en coordenadas del mundo.
    camera.getWorldPosition(camPos.current);
    // Leemos el vector dirección hacia donde apunta el centro de la mirada.
    camera.getWorldDirection(camDir.current);
    // Aplanamos la componente vertical (`y = 0`) para que el panel siempre flote a la altura
    // de los ojos y no se hunda en el suelo ni se pegue al techo si el usuario mira abajo o arriba.
    camDir.current.y = 0;
    // Si el visitante está mirando casi verticalmente hacia arriba o abajo, el vector horizontal
    // tendría longitud ~0 (normalizarlo daría NaN), así que salimos seguros este frame.
    if (camDir.current.lengthSq() < 1e-4) return;
    // Normalizamos el vector horizontal para que su longitud sea exactamente `1` metro.
    camDir.current.normalize();

    // Función auxiliar que calcula el punto objetivo exactamente a `DISTANCE` metros (2.4 m)
    // frente a la mirada horizontal del visitante, a la misma altura `Y` de sus ojos.
    const frontOfGaze = () =>
      goal.current.copy(camPos.current).addScaledVector(camDir.current, DISTANCE).setY(camPos.current.y);

    // Esperar un instante (0.35 s) a que el giroscopio / WebXR entregue la orientación real
    // al iniciar la sesión, evitando que el panel nazca en una dirección equivocada (0,0,-1).
    if (!placed.current) {
      if (elapsed.current < 0.35) {
        // Mientras esperamos la estabilización del sensor, mantenemos el panel invisible.
        group.visible = false;
        return;
      }
      // Calculamos el punto frente a la mirada real del visitante.
      frontOfGaze();
      // Colocamos el panel instantáneamente en ese punto objetivo (sin deslizar desde el origen).
      group.position.copy(goal.current);
      // Hacemos visible el panel ahora que ya está bien posicionado.
      group.visible = true;
      // Marcamos que la colocación inicial ya ocurrió para pasar al modo de seguimiento suave.
      placed.current = true;
    } else {
      // Ya está colocado: calculamos el vector horizontal que va desde la cámara hasta el panel.
      toPanel.current.copy(group.position).sub(camPos.current).setY(0).normalize();
      // Medimos el ángulo entre donde está el panel y donde mira el visitante ahora.
      // Si se desvió más de 50° (`REFOLLOW_ANGLE`), actualizamos `goal` al nuevo frente de su mirada.
      if (toPanel.current.angleTo(camDir.current) > REFOLLOW_ANGLE) frontOfGaze();
      // Interpolación lineal (`lerp`): movemos suavemente el panel hacia `goal` en cada frame.
      // `Math.min(1, delta * 3)` asegura que nunca nos pasemos del destino incluso si hubo un tirón de FPS.
      group.position.lerp(goal.current, Math.min(1, delta * 3));
    }
    // Rotamos el panel para que siempre mire de frente a la cámara en el plano horizontal
    // (manteniendo `group.position.y` en `lookAt` evitamos que el panel se incline hacia arriba/abajo).
    group.lookAt(camPos.current.x, group.position.y, camPos.current.z);
  });

  return (
    // El grupo arranca con `visible={false}` hasta que `useFrame` confirme la orientación inicial.
    <group ref={groupRef} visible={false}>
      {/* Marco exterior café madera (`z = -0.003`, 6 cm más grande que el fondo) */}
      {/* Marco y fondo */}
      <mesh position={[0, 0, -0.003]}>
        <planeGeometry args={[PANEL_W + 0.06, PANEL_H + 0.06]} />
        <meshBasicMaterial color="#5c381e" />
      </mesh>
      {/* Filete interior dorado (`z = -0.002`, 2.5 cm más grande que el fondo) */}
      <mesh position={[0, 0, -0.002]}>
        <planeGeometry args={[PANEL_W + 0.025, PANEL_H + 0.025]} />
        <meshBasicMaterial color="#c69214" />
      </mesh>
      {/* Fondo principal color cantera/papel crema (`z = 0`), enlazado a `bgRef` para bloquear raycasts detrás */}
      <mesh ref={bgRef}>
        <planeGeometry args={[PANEL_W, PANEL_H]} />
        <meshBasicMaterial color="#faf6eb" />
      </mesh>

      {/* Renderizamos las 3 filas de instrucciones recorriendo `VR_TUTORIAL_STEPS`.
          Cada fila baja 0.38 m respecto a la anterior (`0.62 - i * 0.38`), alineada a la izquierda
          del panel (`-PANEL_W / 2 + 0.36`) y 5 milímetros al frente (`z = 0.005`) */}
      {VR_TUTORIAL_STEPS.map((line, i) => (
        <group key={line} position={[-PANEL_W / 2 + 0.36, 0.62 - i * 0.38, 0.005]}>
          {/* Ícono vectorial de Lucide correspondiente al paso `i` (ojo, cronómetro o mano) */}
          <LucideVRIcon
            name={VR_TUTORIAL_ICONS[i] || 'eye'}
            size={0.2}
            color="#b45309"
            position={[0, 0, 0.001]}
            strokeWidth={2.4}
          />
          {/* Texto 3D grande y de alto contraste (`#1c1917` sobre crema `#faf6eb`),
              ubicado 22 cm a la derecha del ícono, alineado a la izquierda y centrado verticalmente */}
          <Text
            position={[0.22, 0, 0]}
            fontSize={0.135}
            color="#1c1917"
            anchorX="left"
            anchorY="middle"
            maxWidth={PANEL_W - 0.85}
          >
            {line}
          </Text>
        </group>
      ))}

      {/* Botón grande "Comenzar" en la parte inferior del panel (`-PANEL_H / 2 + 0.36`),
          1 cm al frente (`z = 0.01`). Al mirarlo 2 s o pulsar el botón del visor llama a `onClose`.
          `showDiamonds={false}` mantiene el diseño limpio y sin distracciones en este primer paso */}
      <WixarikaVRButton
        id="btn-vr-tutorial-start"
        label="Comenzar"
        variant="cantera"
        width={1.3}
        height={0.34}
        position={[0, -PANEL_H / 2 + 0.36, 0.01]}
        onClick={onClose}
        registerMesh={registerMesh}
        unregisterMesh={unregisterMesh}
        showDiamonds={false}
      />
    </group>
  );
}

// Exportación por defecto del panel de tutorial VR.
export default WixarikaVRTutorialPanel;
