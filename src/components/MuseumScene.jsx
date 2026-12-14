/*
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: MuseumScene.jsx — El Escenario 3D Principal de BiblioVR
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este recorrido línea por línea por el corazón 3D del
 * Museo Virtual Wixárika (BiblioVR)!
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Imagina que el museo es una obra de teatro en 3D: este archivo es el
 * "director de escena" que monta el escenario entero dentro del navegador.
 * Aquí creamos el lienzo WebGL (<Canvas>), colocamos la cámara en el centro
 * exacto de la sala, encendemos todas las luces museográficas, cargamos el
 * edificio 3D del museo (GLB), mostramos los menús y fichas de obras frente al
 * visitante, y conectamos TODOS los sistemas de control:
 *   1. Experiencia 2D en computadora (arrastrar con mouse o modo "tipo juego"
 *      capturando el cursor).
 *   2. Experiencia VR en celular con visor tipo Homido/Cardboard (giroscopio
 *      + pantalla dividida estereoscópica).
 *   3. Experiencia VR nativa con WebXR (visores compatibles y navegadores XR).
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER EN ESTE ARCHIVO:
 *   - React: useState (estado reactivo), useRef (referencias mutables sin
 *     re-renderizar), useEffect (efectos secundarios), useCallback (funciones
 *     memorizadas), Suspense (carga asíncrona de recursos 3D) y Context API.
 *   - Three.js: vectores 3D (THREE.Vector3), coordenadas [x, y, z], rotación en
 *     radianes (Math.PI), iluminación (ambient, directional, point, hemisphere),
 *     interpolación lineal (lerp) y actualización de matrices de mundo.
 *   - React Three Fiber (R3F): <Canvas>, useFrame (bucle a 60 FPS), useThree
 *     (acceso directo a la cámara) y filtrado personalizado de eventos raycast.
 *   - @react-three/drei: OrbitControls y PerspectiveCamera listos para usar.
 *   - WebXR y VR móvil: cómo convivir entre WebXR nativo, giroscopio móvil y
 *     controles de escritorio sin que se peleen entre sí.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 *   - Lo renderiza App.jsx, pasándole si estamos en modo VR (vrMode), banderas
 *     del menú/tutorial y referencias para disparar WebXR o recentrar la vista.
 *   - Carga el edificio 3D y sus obras desde MuseumModel.jsx y los botones de
 *     pared desde wixarika/WixarikaWallButtons.jsx.
 *   - Muestra los paneles 3D flotantes desde wixarika/index.js (menú principal,
 *     ficha de obra y tutorial VR) envueltos en DrawOnTop.jsx para que siempre
 *     se vean encima y reciban clics primero.
 *   - Conecta la mira central (GazeReticle.jsx), el contorno azul al apuntar
 *     (HoverOutline.jsx), el control de mouse tipo juego (PointerLockLook.jsx),
 *     y los gestores VR (WebXRManager.jsx, VRDeviceOrientation.jsx,
 *     StereoVRManager.jsx).
 *   - Usa utilidades matemáticas de viewerCenter.js y vrNavigation.js, detección
 *     de iOS de vrSupport.js, y audio ambiental de audioService.js.
 * ============================================================================
 */

// --- IMPORTACIONES DE REACT ---
// React: librería base para construir interfaces declarativas con JSX.
// useRef: guarda un valor o referencia a un objeto 3D que sobrevive entre renders
//         sin provocar que el componente vuelva a dibujarse cuando cambia.
// useState: guarda estado reactivo; cuando cambia, React vuelve a renderizar.
// useCallback: memoriza una función para que conserve la misma referencia entre
//              renders y no dispare efectos innecesarios en componentes hijos.
// useEffect: ejecuta lógica "secundaria" cuando el componente se monta o cuando
//            cambian ciertas dependencias (por ejemplo, al cambiar de sala).
// Suspense: permite pausar solo una parte del árbol 3D mientras carga un archivo
//           GLB, una textura o una fuente, sin ocultar toda la escena.
import React, { useRef, useState, useCallback, useEffect, Suspense } from 'react';

// --- IMPORTACIONES DE REACT THREE FIBER (R3F) ---
// Canvas: el lienzo <canvas> de WebGL que crea automáticamente la escena, el
//         renderizador y el bucle de animación de Three.js.
// useFrame: hook que se ejecuta en CADA fotograma (normalmente 60 veces por
//           segundo) para animar suavemente cámara, rotaciones o posiciones.
// useThree: hook que da acceso al estado interno de Three.js (cámara, escena, gl).
// events (renombrado a createPointerEvents): fábrica del sistema de eventos de
//         puntero/raycasting de R3F que personalizaremos para dar prioridad a paneles.
import { Canvas, useFrame, useThree, events as createPointerEvents } from '@react-three/fiber';

// --- IMPORTACIONES DE @REACT-THREE/DREI ---
// OrbitControls: control clásico de cámara para arrastrar con mouse/dedo en 2D.
// PerspectiveCamera: cámara con perspectiva realista (como el ojo humano: lo lejano
//                    se ve más pequeño y lo cercano más grande).
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';

// --- IMPORTACIÓN DE THREE.JS ---
// Importamos todo el núcleo matemático y 3D de Three.js bajo el alias THREE
// (lo usaremos para Vector3 y funciones matemáticas como MathUtils.lerp).
import * as THREE from 'three';

// --- COMPONENTES 3D PROPIOS DEL PROYECTO ---
// Botones físicos en el muro de bienvenida ("Referencias" y "Menú").
import { WixarikaWallButtons } from './wixarika/WixarikaWallButtons.jsx';
// Componente que carga el modelo GLB del museo y hace clicables los 9 cuadros/platillos.
import { MuseumModel } from './MuseumModel.jsx';
// Conecta la sesión nativa de WebXR (visores VR compatibles con el estándar web).
import { WebXRManager } from './WebXRManager.jsx';
// Lee el giroscopio/orientación del teléfono para mirar alrededor en modo visor VR.
import { VRDeviceOrientation } from './VRDeviceOrientation.jsx';
// Divide la pantalla en ojo izquierdo y ojo derecho (estereoscopía) para Cardboard/Homido.
import { StereoVRManager } from './StereoVRManager.jsx';
// Permite girar la vista con el mouse en modo "tipo videojuego" (Pointer Lock).
import { PointerLockLook } from './PointerLockLook.jsx';
// Punto/retícula central en la mirada con temporizador de selección (Gaze Fuse de 2 s).
import { GazeReticle } from './GazeReticle.jsx';
// Dibuja un marco/contorno azul sobre el objeto 3D al que apunta la mira central.
import { HoverOutline, findOutlineRoot } from './HoverOutline.jsx';
// DrawOnTop fuerza a que los paneles 3D se dibujen encima de las paredes;
// prioritizeOnTopHits hace que el puntero golpee primero los paneles flotantes.
import { DrawOnTop, prioritizeOnTopHits } from './DrawOnTop.jsx';

// --- PANELES Y UTILIDADES WIXÁRIKA (BARREL FILE) ---
// WixarikaWelcomeDashboard: menú principal flotante (salas, audio, recentrar, acerca de).
// WixarikaArtworkModal: ficha cultural ampliada que se abre al elegir una obra.
// WixarikaVRTutorialPanel: pantalla de bienvenida/instrucciones en letra grande para VR.
// VRModeContext: contexto de React para que cualquier componente hijo sepa si está en VR.
// calculateArtworkModalTransform: calcula posición [x,y,z] y rotación óptimas de la ficha.
import {
  WixarikaWelcomeDashboard,
  WixarikaArtworkModal,
  WixarikaVRTutorialPanel,
  VRModeContext,
  calculateArtworkModalTransform
} from './wixarika/index.js';

// Servicio de sonido para encender/apagar la música ambiental cultural.
import { SoundFX } from '../services/audioService.js';
// Detector de dispositivos Apple iOS (iPhone/iPad) para optimizar resolución (DPR).
import { isIOSDevice } from '../utils/vrSupport.js';
// Direcciones cardinales de cada sala en el mundo 3D y cálculo del giro más corto en VR.
import { STATION_WORLD_DIRECTIONS, computeShortestYawDelta } from '../utils/vrNavigation.js';
// Funciones matemáticas del "centro del visitante":
// - VIEWER_CENTER: coordenadas [x, y, z] donde siempre está parado el visitante.
// - initialLookTarget: punto inicial hacia donde mira al entrar (muro Bienvenida).
// - lookTargetFromAngles: convierte ángulos (yaw, pitch) a un punto 3D de mirada.
// - stationLookAngles: devuelve los ángulos exactos para mirar a cada sala.
// - anglesFromDirection: convierte un vector dirección 3D en ángulos (yaw, pitch).
// - shortestAngle: calcula la diferencia angular más corta evitando vueltas de 360°.
import {
  VIEWER_CENTER,
  initialLookTarget,
  lookTargetFromAngles,
  stationLookAngles,
  anglesFromDirection,
  shortestAngle
} from '../utils/viewerCenter.js';

// --- CONSTANTES GLOBALES DEL ESCENARIO ---
// Calculamos una sola vez el punto [x, y, z] al que apunta la cámara al iniciar.
const INITIAL_LOOK_TARGET = initialLookTarget();
// Eventos de puntero de R3F con prioridad para los paneles dibujados encima (menú, fichas).
// Explicación: cuando haces clic, Three.js lanza un "rayo" invisible (raycaster) desde tu
// cursor y devuelve una lista `hits` con todos los objetos atravesados. Aquí conservamos el
// sistema estándar de R3F (...createPointerEvents(store)) pero agregamos un `filter` que
// reordena los impactos para que los menús/fichas flotantes siempre ganen sobre las paredes.
const panelFirstEvents = (store) => ({ ...createPointerEvents(store), filter: (hits) => prioritizeOnTopHits(hits) });
// Píxeles de movimiento del mouse (cursor capturado) que cancelan el giro automático.
// Si la cámara está girando sola hacia una sala y el visitante mueve más de 12 px, asumimos
// que quiere tomar el control manual y detenemos la animación automática.
const USER_LOOK_CANCEL_PX = 12;
// Vector 3D reutilizable con la posición fija del centro del visitante.
// Crear el Vector3 fuera de los componentes evita crear basura en memoria en cada fotograma.
const _center = new THREE.Vector3(...VIEWER_CENTER);

// --- CATÁLOGO DE ESTACIONES CULTURALES ---
// Estaciones Culturales del Museo Wixarika (HU-03, HU-06 ISO 9241-210).
// Posicionadas a distancias y alturas ergonómicas (Y=1.35-1.40m a la vista del usuario).
// Este arreglo se exporta para que el menú flotante (WixarikaWelcomeDashboard) y posibles
// pruebas/otros módulos conozcan las 3 salas temáticas principales:
//   - id: identificador interno usado para navegar hacia la sala.
//   - name / subtitle: título y subtítulo mostrados al visitante.
//   - position: coordenadas [X, Y, Z] en metros dentro de la escena 3D.
//   - rotation: rotación [rotX, rotY, rotZ] en radianes (Math.PI / 2 = 90 grados).
//   - variant / iconName: estilo visual y nombre de ícono del pabellón.
//   - description: resumen de los contenidos culturales de esa sala.
//   - book / bookId: referencia al libro físico disponible en la Biblioteca Solón Argüello.
export const CULTURAL_STATIONS = [
  // Sala 1: Pabellón de Deidades, ubicado hacia el fondo (-Z).
  {
    id: 'deidades',
    name: 'Pabellón de Deidades',
    subtitle: 'Cosmovisión y Panteón Sagrado',
    position: [0, 1.40, -2.6],
    rotation: [0, 0, 0],
    variant: 'cantera',
    iconName: 'sun',
    description: '• Tatewari: Abuelo Fuego Sagrado\n• Tayau: Padre Sol y Fuerza Creadora\n• Kauyumari: Venado Azul y Guía Espiritual',
    book: 'Libro disponible: "El Fuego Sagrado y los Cantos del Mara\'akame" (Biblioteca Solón Argüello)',
    bookId: 'book-1'
  },
  // Sala 2: Pabellón Gastronómico, ubicado a la derecha (+X), rotado -90° (-Math.PI / 2) en Y.
  {
    id: 'gastronomia',
    name: 'Pabellón Gastronómico',
    subtitle: 'Alimentos Tradicionales de Nayarit',
    position: [2.6, 1.40, 0],
    rotation: [0, -Math.PI / 2, 0],
    variant: 'cantera',
    iconName: 'utensils',
    description: '• Maíz Criollo Sagrado y Tortillas de Comal\n• Caldo de Toro Ceremonial y Tamales Totomoxtle\n• Tejuino Ritual y Perruri de Semillas',
    book: 'Libro disponible: "Sabores del Nayar: Etnobotánica y Cocina Tradicional" (Biblioteca Solón Argüello)',
    bookId: 'book-2'
  },
  // Sala 3: Pabellón de Fiestas y Ritos, ubicado a la izquierda (-X), rotado +90° (+Math.PI / 2) en Y.
  {
    id: 'fiestas',
    name: 'Pabellón de Fiestas y Ritos',
    subtitle: 'Ceremonias de la Sierra',
    position: [-2.6, 1.40, 0],
    rotation: [0, Math.PI / 2, 0],
    variant: 'cantera',
    iconName: 'sparkles',
    description: '• Fiesta del Tambor: Protección de la Niñez\n• Tatei Neixa: Bendición de Primeros Frutos\n• Hikuri Neixa: Danza Sagrada del Peyote',
    book: 'Libro disponible: "Fiestas Sagradas de la Sierra Wixárika" (Biblioteca Solón Argüello)',
    bookId: 'book-3'
  }
];

// ============================================================================
// COMPONENTE INTERNO 1: StaticMuseum (La arquitectura fija del museo)
// ============================================================================
// Pabellón ceremonial del museo con arquitectura e iluminación estática (no gira el museo).
// ¿Por qué "estático"? En VR nunca debemos girar el edificio alrededor del usuario porque
// eso produce mareo; en su lugar, el edificio se queda quieto en [0, 0, 0] y lo que gira es
// la cámara o el rig del espectador.
// Recibe props para manejar clics en obras/botones, registrar mallas interactivas en el
// raycaster y saber qué botón tiene el puntero encima (hoveredId).
function StaticMuseum({
  onSelectArtwork,
  onOpenAbout,
  onOpenMenu,
  registerMesh,
  unregisterMesh,
  hoveredId
}) {
  return (
    // <group> en Three.js es como un <div> en HTML: agrupa objetos 3D en el origen [0, 0, 0]
    // sin ninguna rotación [0, 0, 0].
    <group position={[0, 0, 0]} rotation={[0, 0, 0]}>
      {/* Luces de relleno para los 4 cuadrantes cardinales:
          Una directionalLight emite rayos paralelos (como el sol). Colocamos una apuntando
          desde cada lado a 3.5 m de altura e intensidad 0.6 para que los 4 muros se lean claros. */}
      <directionalLight position={[0, 3.5, -4.5]} intensity={0.6} color="#ffffff" /> {/* Deidades (-Z) */}
      <directionalLight position={[4.5, 3.5, 0]} intensity={0.6} color="#ffffff" />  {/* Gastronomía (+X) */}
      <directionalLight position={[0, 3.5, 4.5]} intensity={0.6} color="#ffffff" />  {/* Bienvenida (+Z) */}
      <directionalLight position={[-4.5, 3.5, 0]} intensity={0.6} color="#ffffff" /> {/* Fiestas (-X) */}

      {/* Modelo 3D del Museo Wixarika v16 con detección e interactividad en los 9 cuadros y botones GLB de bienvenida.
          Lo envolvemos en <Suspense fallback={null}> porque el archivo .glb se descarga de forma
          asíncrona; mientras llega, React no muestra nada en este hueco sin bloquear el resto. */}
      <Suspense fallback={null}>
        <MuseumModel
          onSelectArtwork={onSelectArtwork}
          registerMesh={registerMesh}
          unregisterMesh={unregisterMesh}
        />
      </Suspense>

      {/* Botones de pared "Referencias" y "Menú": el mismo botón que el resto de menús, sobre las anclas del GLB.
          También tiene su propio <Suspense> porque los textos 3D cargan tipografías de forma asíncrona. */}
      <Suspense fallback={null}>
        <WixarikaWallButtons
          onOpenAbout={onOpenAbout}
          onOpenMenu={onOpenMenu}
          registerMesh={registerMesh}
          unregisterMesh={unregisterMesh}
          hoveredId={hoveredId}
        />
      </Suspense>
    </group>
  );
}

// ============================================================================
// COMPONENTE 2 (EXPORTADO): KeepViewerCentered (El "ancla" del visitante)
// ============================================================================
/**
 * Mantiene al espectador exactamente en el centro del museo.
 * - Experiencia 2D: OrbitControls gira la cámara alrededor de un objetivo a 10 cm; después de cada
 *   actualización se trasladan cámara y objetivo juntos de regreso al centro (se conserva la dirección
 *   de la mirada), así que arrastrar o mover el mouse solo gira la vista en su lugar.
 * - Modo visor VR (giroscopio): la cámara vuelve al centro; con WebXR la posición la da el visor.
 *
 * Nota didáctica: este componente devuelve `null` (no dibuja nada en pantalla); solo corre
 * lógica de cámara dentro del bucle `useFrame` de React Three Fiber.
 */
export function KeepViewerCentered({ orbitRef, vrMode, isWebXRSession }) {
  // useThree() nos entrega la cámara activa de la escena 3D.
  const { camera } = useThree();
  // Vector temporal reutilizable para calcular cuánto se movió la cámara respecto al centro.
  // Usamos useRef para no crear un `new THREE.Vector3()` nuevo 60 veces por segundo.
  const offset = useRef(new THREE.Vector3());
  // useFrame se ejecuta automáticamente antes de dibujar cada fotograma (~60 FPS).
  useFrame(() => {
    // Si hay una sesión WebXR real (por ejemplo, unas gafas Meta Quest), el casco controla
    // la posición física de la cabeza; nunca debemos sobrescribirla.
    if (isWebXRSession) return;
    // Calculamos el vector de corrección: centro deseado MENOS posición actual de la cámara.
    offset.current.copy(_center).sub(camera.position);
    // lengthSq() es la distancia al cuadrado (más rápida que sacar raíz cuadrada).
    // Si el desplazamiento es prácticamente cero (< 1e-12), no hace falta tocar nada.
    if (offset.current.lengthSq() < 1e-12) return;
    // Regresamos la cámara exactamente al centro sumándole la diferencia calculada.
    camera.position.add(offset.current);
    // En modo 2D (no VR), trasladamos también el objetivo (`target`) de OrbitControls en la
    // misma cantidad para que la dirección hacia donde miras NO cambie al re-centrar.
    if (!vrMode && orbitRef.current) orbitRef.current.target.add(offset.current);
  });
  // No renderiza geometría 3D visible; es un componente puramente de comportamiento.
  return null;
}

// ============================================================================
// COMPONENTE INTERNO 3: StationCameraController (Piloto automático hacia salas)
// ============================================================================
// Controlador de cámara para navegación suave hacia las salas tanto en PC (OrbitControls)
// como en visor VR móvil (WebXR nativo y modo estereoscópico + giroscopio rotando cameraRigRef).
// Cuando el usuario hace clic en "Deidades", "Gastronomía", "Fiestas" o "Menú", este
// componente gira suavemente la mirada hacia ese muro sin saltos bruscos.
function StationCameraController({ targetStation, setTargetStation, orbitRef, cameraRigRef, vrMode }) {
  // Obtenemos la cámara activa de Three.js.
  const { camera } = useThree();
  // --- Refs para la navegación en modo PC (2D) ---
  // Ángulos objetivo { yaw, pitch } (giro horizontal y vertical) hacia la sala destino.
  const targetLook = useRef(null);
  // Bandera booleana: `true` mientras la cámara 2D está girando automáticamente.
  const isNavigatingPC = useRef(false);
  // Vector reutilizable para leer hacia dónde apunta actualmente la cámara en PC.
  const lookDir = useRef(new THREE.Vector3());

  // --- Refs para la navegación en modo VR móvil ---
  // Ángulo horizontal objetivo (en radianes sobre el eje Y) para el rig padre de la cámara.
  const vrTargetYaw = useRef(null);
  // Bandera booleana: `true` mientras el rig VR está rotando suavemente hacia la sala.
  const isNavigatingVR = useRef(false);
  // Vector temporal reutilizable para leer la dirección real de la mirada en el mundo 3D.
  const tempDir = useRef(new THREE.Vector3());

  // --- EFECTO 1: Inicialización del rig al cambiar entre modo PC y modo VR ---
  // Inicializar la orientación del rig SOLO al cambiar de modo PC <-> VR
  // (evitando que re-renders de React reseteen el giro elegido en VR).
  useEffect(() => {
    // Si el <group ref={cameraRigRef}> aún no se montó, salimos de forma segura.
    if (!cameraRigRef?.current) return;
    // En VR rotamos el rig 180° (Math.PI radianes) en Y para que el visitante arranque mirando
    // hacia el muro de Bienvenida (+Z); en PC el rig queda en 0 porque OrbitControls maneja la vista.
    cameraRigRef.current.rotation.set(0, vrMode ? Math.PI : 0, 0);
    // updateMatrixWorld(true) avisa a Three.js que recalcule de inmediato las matrices 3D del rig y sus hijos.
    cameraRigRef.current.updateMatrixWorld(true);
    // Cancelamos cualquier giro automático pendiente del modo anterior.
    isNavigatingVR.current = false;
    vrTargetYaw.current = null;
  }, [vrMode, cameraRigRef]);

  // --- EFECTO 2: Calcular destino cada vez que el visitante elige una sala ---
  useEffect(() => {
    // targetStation puede venir como string ('deidades') o como objeto ({ id: 'deidades', ts: ... }).
    // Usar un objeto con timestamp (`ts`) permite volver a disparar el efecto aunque el usuario
    // vuelva a elegir la misma sala dos veces seguidas.
    const stationId = typeof targetStation === 'string' ? targetStation : targetStation?.id;
    // Si no hay sala destino (null), significa que la navegación terminó o fue cancelada.
    if (!stationId) {
      // Navegación cancelada (el visitante movió la vista) o terminada: en 2D se deja de girar
      // de inmediato para que el giro automático no "jale" la vista de regreso.
      if (!vrMode) {
        isNavigatingPC.current = false;
        targetLook.current = null;
      }
      return;
    }

    // 1. MODO VISOR VR (Celular WebXR o Estereoscópico con Giroscopio):
    //    Calcula el giro mínimo en Y del cameraRig para dejar la sección seleccionada justo al frente.
    if (vrMode) {
      const rig = cameraRigRef?.current;
      // Buscamos el vector dirección [x, y, z] de la sala en el mapa de direcciones mundiales.
      const desiredArr = STATION_WORLD_DIRECTIONS[stationId];
      // Si falta el rig o la sala no existe en el diccionario, abortamos sin errores.
      if (!rig || !desiredArr) return;

      // Actualizamos matrices mundiales antes de leer hacia dónde está mirando realmente la cabeza.
      rig.updateMatrixWorld(true);
      camera.updateWorldMatrix(true, false);
      // getWorldDirection guarda en tempDir.current un vector unitario de hacia dónde mira la cámara.
      camera.getWorldDirection(tempDir.current);
      // Aplanamos el componente Y a 0 para quedarnos solo con la dirección horizontal (brújula 360°).
      tempDir.current.y = 0;

      // Caso borde: si el visitante miraba justo al techo o al suelo, el vector horizontal mide ~0.
      // En ese caso usamos (0, 0, 1) por defecto; si no, lo normalizamos a longitud 1.
      if (tempDir.current.lengthSq() < 1e-4) {
        tempDir.current.set(0, 0, 1);
      } else {
        tempDir.current.normalize();
      }

      // Vector horizontal deseado hacia la sala elegida.
      const desiredDir = new THREE.Vector3(desiredArr[0], 0, desiredArr[2]);
      // Calculamos el ángulo más corto (en radianes, entre -PI y +PI) para girar sin dar vueltas largas.
      const deltaYaw = computeShortestYawDelta(tempDir.current, desiredDir);

      // Sumamos ese delta a la rotación actual del rig y activamos la animación VR.
      vrTargetYaw.current = rig.rotation.y + deltaYaw;
      isNavigatingVR.current = true;
      return;
    }

    // 2. MODO COMPUTADORA / 2D: el espectador se queda en el centro y solo gira la vista hacia la sala.
    // Obtenemos los ángulos objetivo { yaw, pitch } calculados para esa estación.
    const angles = stationLookAngles(stationId);
    if (angles) {
      targetLook.current = angles;
      isNavigatingPC.current = true;
    }
  }, [targetStation, vrMode, camera, cameraRigRef]);

  // --- BUCLE FRAME A FRAME: Animación suave de la rotación ---
  // El primer parámetro `_` es el estado de R3F (no lo usamos aquí); `delta` es el tiempo
  // en segundos transcurrido desde el último fotograma (~0.016 s a 60 FPS), que garantiza
  // que la velocidad del giro sea igual en pantallas de 60 Hz y de 120 Hz.
  useFrame((_, delta) => {
    // --- RAMA A: Giro suave y ágil del rig en modo VR móvil ---
    if (vrMode && isNavigatingVR.current && vrTargetYaw.current !== null && cameraRigRef?.current) {
      const rig = cameraRigRef.current;
      // Diferencia restante entre el ángulo deseado y el actual.
      const diff = vrTargetYaw.current - rig.rotation.y;
      // Si ya estamos a menos de 0.004 radianes (~0.2°), encajamos en el ángulo exacto y terminamos.
      if (Math.abs(diff) < 0.004) {
        rig.rotation.y = vrTargetYaw.current;
        rig.updateMatrixWorld(true);
        isNavigatingVR.current = false;
        vrTargetYaw.current = null;
        // Avisamos al estado de React que ya llegamos a la sala.
        setTargetStation(null);
      } else {
        // lerp (interpolación lineal): avanza suavemente una fracción hacia el destino cada frame.
        // Math.min(1, delta * 8.5) evita pasarse del destino si hubo un lag grande en un fotograma.
        rig.rotation.y = THREE.MathUtils.lerp(rig.rotation.y, vrTargetYaw.current, Math.min(1, delta * 8.5));
        rig.updateMatrixWorld(true);
      }
      return;
    }

    // --- RAMA B: Giro suave de OrbitControls en modo PC (2D) ---
    const controls = orbitRef.current;
    // Si estamos en VR, no hay navegación activa, falta destino o aún no existen controles, salimos.
    if (vrMode || !isNavigatingPC.current || !targetLook.current || !controls) return;

    // Giro suave (yaw/pitch) desde el centro hacia la sala elegida.
    // Calculamos el vector actual de mirada: objetivo de OrbitControls menos posición de cámara.
    lookDir.current.copy(controls.target).sub(camera.position);
    // Convertimos ese vector dirección a ángulos actuales { yaw, pitch }.
    const now = anglesFromDirection(lookDir.current);
    // Diferencia horizontal tomando el camino más corto (evita girar 350° en lugar de -10°).
    const dYaw = shortestAngle(now.yaw, targetLook.current.yaw);
    // Diferencia vertical (inclinación arriba/abajo).
    const dPitch = targetLook.current.pitch - now.pitch;
    // Factor de suavizado proporcional a `delta` (velocidad 5, tope 1).
    const k = Math.min(1, delta * 5);
    // Consideramos terminado el giro cuando ambos errores son menores a 0.003 radianes.
    const done = Math.abs(dYaw) < 0.003 && Math.abs(dPitch) < 0.003;
    // Si terminó, fijamos exactamente el ángulo destino; si no, avanzamos una fracción `k`.
    const yaw = done ? targetLook.current.yaw : now.yaw + dYaw * k;
    const pitch = done ? targetLook.current.pitch : now.pitch + dPitch * k;

    // Mantenemos la cámara clavada en el centro y movemos el punto objetivo `controls.target`.
    camera.position.copy(_center);
    controls.target.set(...lookTargetFromAngles(yaw, pitch));
    // Aplicamos los cambios internos de OrbitControls para este fotograma.
    controls.update();

    // Al llegar al destino, limpiamos banderas y avisamos a React limpiando `targetStation`.
    if (done) {
      isNavigatingPC.current = false;
      targetLook.current = null;
      setTargetStation(null);
    }
  });

  // Este controlador tampoco pinta nada en pantalla; solo mueve cámara y rig.
  return null;
}

// ============================================================================
// COMPONENTE INTERNO 4: DynamicArtworkModal (Posicionador de ficha de obra)
// ============================================================================
// Modal dinámico monumental posicionado frente al cuadro seleccionado (Opción C mejorada).
// Su trabajo es calcular dónde colocar y cómo rotar la ficha informativa (`WixarikaArtworkModal`)
// según qué cuadro/platillo tocó el visitante y si está en modo 2D o VR.
function DynamicArtworkModal({
  artwork,
  onClose,
  registerMesh,
  unregisterMesh,
  hoveredId,
  vrMode = false
}) {
  // Inicialización perezosa (lazy initializer) en useState: pasamos una función `() => ...`
  // para que el cálculo inicial se ejecute solo la primera vez que se monta el componente.
  const [transform, setTransform] = useState(() => calculateArtworkModalTransform(artwork, { vrMode }));

  // Si el usuario selecciona otra obra o cambia de modo 2D <-> VR mientras la ficha está abierta,
  // recalculamos su posición y rotación 3D.
  useEffect(() => {
    if (!artwork) return;
    setTransform(calculateArtworkModalTransform(artwork, { vrMode }));
  }, [artwork, vrMode]);

  // Guarda defensiva: si no hay obra seleccionada, no renderizamos nada.
  if (!artwork) return null;

  // Renderizamos la tarjeta 3D monumental en la posición y rotación recién calculadas.
  return (
    <WixarikaArtworkModal
      artwork={artwork}
      position={transform.position}
      rotation={transform.rotation}
      onClose={onClose}
      registerMesh={registerMesh}
      unregisterMesh={unregisterMesh}
      hoveredId={hoveredId}
    />
  );
}

// --- RESOLUCIÓN MÁXIMA DEL LIENZO (DEVICE PIXEL RATIO / DPR) ---
// ¿Qué es DPR? Es cuántos píxeles físicos tiene la pantalla por cada píxel CSS.
// iPhone tiene DPR 3: renderizar a 2× ahorra ~45% de píxeles (y memoria) en el modo estéreo
// sin pérdida visible; en el resto se conserva el tope de 2.5×.
// También comprobamos `typeof window === 'undefined'` por seguridad en pruebas o entornos sin DOM.
const MAX_DPR =
  typeof window === 'undefined'
    ? 2
    : Math.min(isIOSDevice() ? 2 : 2.5, window.devicePixelRatio || 2);

// ============================================================================
// COMPONENTE PRINCIPAL (EXPORTADO): MuseumScene
// ============================================================================
// Este es el componente estrella del archivo. Lo monta App.jsx y coordina toda
// la experiencia interactiva 3D del Museo Virtual Wixárika.
//
// Props que recibe:
// - vrMode / setVrMode: indica y actualiza si estamos en modo visor VR (true) o PC 2D (false).
// - onWebXRTriggerRef: ref donde WebXRManager guarda la función para arrancar sesión WebXR desde botones 2D.
// - onRecenterRef: ref donde VRDeviceOrientation guarda la función para recentrar el giroscopio.
// - showButtons / setShowButtons (renombradas a external*): permiten que App.jsx controle si el menú
//   flotante está abierto; si no se pasan, MuseumScene maneja su propio estado interno (patrón controlled/uncontrolled).
// - activeStation, onActiveStationChange, onOpenBooksPanel, isBooksOpen, onToggleBooksOpen:
//   se renombran con guion bajo (`_...`) porque se aceptan por compatibilidad de interfaz con App.jsx
//   aunque actualmente no se usen dentro de este componente (el prefijo `_` evita advertencias de ESLint).
// - showVRTutorial / onCloseVRTutorial: controlan el panel de instrucciones en letra grande al entrar a VR.
// - experienceStart: contador numérico que incrementa cada vez que el visitante entra o reinicia la experiencia
//   para devolver la cámara 2D exactamente a la vista de Bienvenida.
export function MuseumScene({
  vrMode,
  setVrMode,
  onWebXRTriggerRef,
  onRecenterRef,
  showButtons: externalShowButtons,
  setShowButtons: externalSetShowButtons,
  activeStation: _externalActiveStation,
  onActiveStationChange: _onActiveStationChange,
  onOpenBooksPanel: _onOpenBooksPanel,
  isBooksOpen: _externalIsBooksOpen,
  onToggleBooksOpen: _onToggleBooksOpen,
  showVRTutorial = false,
  onCloseVRTutorial,
  experienceStart = 0
}) {
  // --- REFERENCIAS A OBJETOS IMPERATIVOS DE THREE.JS ---
  // orbitRef apunta a la instancia de OrbitControls para leer/mover `target` y llamar `update()`.
  const orbitRef = useRef();
  // cameraRigRef apunta al <group> padre de la cámara, que se rota en Y durante la navegación VR.
  const cameraRigRef = useRef();

  // --- ESTADO CONTROLADO / NO CONTROLADO PARA EL MENÚ FLOTANTE ---
  // Estado interno de respaldo en caso de que el padre no pase `showButtons`.
  const [internalShowButtons, setInternalShowButtons] = useState(false);
  // Si el padre pasó `externalShowButtons`, manda el padre; si es `undefined`, usamos el estado interno.
  const showButtons =
    externalShowButtons !== undefined ? externalShowButtons : internalShowButtons;
  // Igual para el setter: usamos el del padre si existe, o el interno como respaldo.
  const setShowButtons = externalSetShowButtons || setInternalShowButtons;

  // --- ESTADOS DE INTERACCIÓN DEL MUSEO ---
  // activeArtwork: objeto de la obra/cuadro/platillo abierto en el modal monumental (o `null` si no hay ninguno).
  const [activeArtwork, setActiveArtwork] = useState(null);
  // dashboardView: qué pestaña del menú flotante abrir ('home' = menú principal, 'about' = referencias/acerca de).
  const [dashboardView, setDashboardView] = useState('home');
  // navTargetStation: destino actual del giro automático de cámara (`{ id, ts }` o `null`).
  const [navTargetStation, setNavTargetStation] = useState(null);

  // --- CANCELACIÓN INTELIGENTE DEL GIRO AUTOMÁTICO AL MOVER EL MOUSE ---
  // Si el visitante mueve la vista mientras la cámara gira sola hacia una sala o menú, se cancela
  // ese giro (antes lo "jalaba" de regreso mientras siguiera moviendo el mouse). Un umbral pequeño
  // evita cancelar por el temblor natural de la mano al hacer clic.
  // navActiveRef replica en un ref (lectura instantánea sin re-render) si hay una navegación en curso.
  const navActiveRef = useRef(false);
  // lookDuringNavRef acumula cuántos píxeles movió el mouse mientras la cámara giraba sola.
  const lookDuringNavRef = useRef(0);
  // Cada vez que cambia `navTargetStation`, sincronizamos la bandera y reiniciamos el contador de píxeles.
  useEffect(() => {
    navActiveRef.current = Boolean(navTargetStation);
    lookDuringNavRef.current = 0;
  }, [navTargetStation]);
  // Callback que llama PointerLockLook cada vez que el visitante mueve el mouse (dx horizontal, dy vertical).
  const handleUserLook = useCallback((dx, dy) => {
    // Si no estamos en medio de un giro automático, no hay nada que cancelar.
    if (!navActiveRef.current) return;
    // Sumamos la distancia Manhattan (|dx| + |dy|) recorrida por el mouse.
    lookDuringNavRef.current += Math.abs(dx) + Math.abs(dy);
    // Si superó el umbral de 12 píxeles, el visitante quiere mirar manualmente: cancelamos el piloto automático.
    if (lookDuringNavRef.current > USER_LOOK_CANCEL_PX) {
      navActiveRef.current = false;
      setNavTargetStation(null);
    }
  }, []);

  // --- ESTADO DE SESIÓN WEBXR Y RESALTADO (HOVER) DE LA MIRA CENTRAL ---
  // isWebXRSession: `true` únicamente cuando hay una sesión inmersiva WebXR real corriendo en el navegador.
  const [isWebXRSession, setIsWebXRSession] = useState(false);
  // Objeto del GLB bajo el punto central (se resalta con un marco azul mediante HoverOutline).
  const [outlineTarget, setOutlineTarget] = useState(null);
  // ID del botón de menú bajo el punto central (los botones leen `hoveredId` para iluminarse en azul).
  const [hoveredId, setHoveredId] = useState(null);
  // Callback que ejecuta GazeReticle cuando la mira central entra o sale de un objeto interactivo.
  const handleReticleHover = useCallback((target, isHovering) => {
    // findOutlineRoot sube por la jerarquía del GLB hasta hallar la raíz del cuadro/platillo a enmarcar.
    const root = findOutlineRoot(target);
    // Si está apuntando (`isHovering`), guardamos `root`; al salir, solo limpiamos si seguía siendo el mismo `root`
    // (así evitamos borrar por accidente el hover de otro objeto que ya entró antes).
    setOutlineTarget((prev) => (isHovering ? root : prev === root ? null : prev));
    // Leemos el identificador personalizado del botón guardado en `userData.id` de Three.js.
    const id = target?.userData?.id || null;
    // Misma protección segura al actualizar `hoveredId`.
    setHoveredId((prev) => (isHovering ? id : prev === id ? null : prev));
  }, []);

  // Callback que dispara WebXRManager al iniciar (`active = true`) o terminar (`active = false`) WebXR.
  const handleWebXRSessionChange = useCallback(
    (active) => {
      setIsWebXRSession(active);
      // Encadenamiento opcional `?.`: si el padre pasó `setVrMode`, sincronizamos también el modo VR global.
      setVrMode?.(active);
    },
    [setVrMode]
  );

  // --- HANDLERS DE NAVEGACIÓN Y PANELES DEL MUSEO ---
  // Manejador al seleccionar una sala cultural (Deidades, Gastronomía o Fiestas).
  // En lugar de rotar el museo, orienta la cámara (PC) o el cameraRig (VR móvil) hacia el muro seleccionado.
  const handleSelectStation = useCallback((stationId) => {
    // Incluimos `ts: Date.now()` para crear un objeto nuevo en cada clic y forzar la re-ejecución del efecto.
    setNavTargetStation({ id: stationId, ts: Date.now() });
    // Si eligió ir a 'home' o 'bienvenida', mostramos el menú; si fue a una sala de obras, cerramos el menú.
    if (stationId === 'home' || stationId === 'bienvenida') {
      setShowButtons(true);
    } else {
      setShowButtons(false);
    }
  }, [setShowButtons]);

  // Manejador para desplegar el Menú Principal (desde el botón MENÚ del muro).
  const handleOpenMenu = useCallback(() => {
    // Cerramos cualquier ficha de obra abierta para que no se encimen dos paneles.
    setActiveArtwork(null);
    // Elegimos la vista principal ('home') del tablero flotante.
    setDashboardView('home');
    // Hacemos visible el tablero flotante.
    setShowButtons(true);
    // Giramos la cámara suavemente hacia el muro de Bienvenida donde vive el menú.
    setNavTargetStation({ id: 'home', ts: Date.now() });
  }, [setShowButtons]);

  // Manejador para desplegar Información Institucional (desde el botón ACERCA DE / Referencias del muro).
  const handleOpenAbout = useCallback(() => {
    // Cerramos cualquier ficha de obra abierta.
    setActiveArtwork(null);
    // Cambiamos la vista inicial del tablero a 'about' (referencias e información institucional).
    setDashboardView('about');
    // Mostramos el tablero flotante.
    setShowButtons(true);
    // Orientamos la cámara al muro de Bienvenida.
    setNavTargetStation({ id: 'home', ts: Date.now() });
  }, [setShowButtons]);

  // Manejador al cerrar el menú principal o acerca de.
  const handleCloseDashboard = useCallback(() => {
    setShowButtons(false);
    // Dejamos reseteada la pestaña en 'home' para la próxima vez que se abra.
    setDashboardView('home');
  }, [setShowButtons]);

  // --- REINICIO DE CÁMARA AL ENTRAR A LA EXPERIENCIA 2D ---
  // Al entrar a una experiencia (también al volver desde "Menú principal") la vista 2D arranca en el
  // centro mirando a Bienvenida, aunque antes se hubiera dejado mirando a otra sala.
  useEffect(() => {
    // No hacemos nada en el render inicial (`experienceStart === 0`) ni en modo VR.
    if (!experienceStart || vrMode) return;
    // Detenemos cualquier giro automático y cerramos fichas abiertas.
    setNavTargetStation(null);
    setActiveArtwork(null);
    const controls = orbitRef.current;
    // Si OrbitControls ya está montado, reubicamos cámara y objetivo al estado inicial de Bienvenida.
    if (controls) {
      controls.object.position.set(...VIEWER_CENTER);
      controls.target.set(...INITIAL_LOOK_TARGET);
      controls.update();
    }
  }, [experienceStart]);

  // --- REGISTRO CENTRAL DE OBJETOS INTERACTIVOS (RAYCASTING) ---
  // Registro de objetos interactivos para el raycaster de Gaze Fuse y PointerLockLook.
  // Usamos un `Set` dentro de un `useRef` porque:
  //   1. Un Set evita duplicados automáticamente y permite agregar/quitar en tiempo O(1).
  //   2. Al vivir en un ref, registrar 20 botones al montar no causa 20 re-renders innecesarios.
  const interactiveRegistry = useRef(new Set());

  // Cada botón, cuadro o fondo bloqueador llama `registerMesh(mesh)` al montarse.
  const registerMesh = useCallback((mesh) => {
    if (mesh) interactiveRegistry.current.add(mesh);
  }, []);

  // Al desmontarse (por ejemplo al cerrar un menú), llama `unregisterMesh(mesh)` para dejar de interceptar rayos.
  const unregisterMesh = useCallback((mesh) => {
    if (mesh) interactiveRegistry.current.delete(mesh);
  }, []);

  // Todo lo interactivo que esté a la vista se puede seleccionar, aunque haya un menú o una ficha
  // abierta: elegir otro cuadro, platillo o botón del muro cierra el panel actual y abre el nuevo.
  // Lo que queda detrás de un panel no se puede seleccionar porque su fondo bloquea el rayo
  // (userData.isBlocker).
  // `Array.from(...)` convierte el Set a un arreglo normal, que es lo que espera `THREE.Raycaster.intersectObjects()`.
  const getInteractiveObjects = useCallback(() => Array.from(interactiveRegistry.current), []);

  // --- CONTROLES DE AUDIO, RECENTRADO Y SELECCIÓN DE OBRAS ---
  // Alternar audio cultural tradicional (prende o apaga la música de fondo).
  const handleToggleAudio = useCallback(() => {
    SoundFX.toggleAmbient();
  }, []);

  // Recentrar visor en VR o controles de órbita en computadora.
  const handleRecenter = useCallback(() => {
    // Disparamos también la navegación al muro de Bienvenida ('home').
    setNavTargetStation({ id: 'home', ts: Date.now() });
    // Si estamos en VR con giroscopio, llamamos la función registrada en `onRecenterRef`.
    if (onRecenterRef?.current) {
      onRecenterRef.current();
    } else if (orbitRef.current) {
      // Si estamos en PC 2D, devolvemos cámara y objetivo de OrbitControls al centro mirando Bienvenida.
      orbitRef.current.object.position.set(...VIEWER_CENTER);
      orbitRef.current.target.set(...INITIAL_LOOK_TARGET);
      orbitRef.current.update();
    }
  }, [onRecenterRef]);

  // Manejador al seleccionar una deidad, platillo o fiesta: abre su ficha y oculta el menú flotante.
  const handleSelectArtwork = useCallback((artwork) => {
    setActiveArtwork(artwork);
    setShowButtons(false);
  }, [setShowButtons]);

  // Manejador al cerrar el modal de la obra: limpia la obra activa y deja cerrado el menú.
  const handleCloseArtwork = useCallback(() => {
    setActiveArtwork(null);
    setShowButtons(false);
  }, [setShowButtons]);

  // ============================================================================
  // RENDERIZADO DEL LIENZO 3D (<Canvas> DE REACT THREE FIBER)
  // ============================================================================
  // Todo lo que devolvemos dentro de <Canvas> ya NO es HTML normal, sino objetos 3D
  // de Three.js administrados por React Three Fiber:
  //   - style: ocupa el 100% de ancho y alto del contenedor con fondo azul noche (#0a0f1d).
  //   - gl: configuración del motor WebGL (antialias suaviza bordes, alpha: false mejora
  //     rendimiento al no necesitar transparencia, powerPreference pide la GPU más potente).
  //   - dpr={[1, MAX_DPR]}: adapta la nitidez entre 1× y MAX_DPR según la pantalla del dispositivo.
  //   - events={panelFirstEvents}: conecta nuestro filtro de raycast para que los paneles
  //     flotantes siempre reciban clics antes que las paredes detrás de ellos.
  return (
    <Canvas
      style={{ width: '100%', height: '100%', background: '#0a0f1d' }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      dpr={[1, MAX_DPR]}
      events={panelFirstEvents}
    >
      {/* Proveedor de contexto React: comparte `vrMode` hacia abajo para que cualquier texto 3D
          (como VRText) o panel adapte colores, contrastes y tamaños automáticamente en modo visor VR. */}
      <VRModeContext.Provider value={vrMode}>
      {/* Rig de cámara para modo normal y modo VR:
          Este <group> envuelve a la cámara en el origen [0, 0, 0].
          Su rotación en Y se gestiona imperativamente en StationCameraController para que
          los re-renders de React nunca reseteen el giro hacia Deidades/Gastronomía/Fiestas en VR.
          Dentro colocamos la cámara principal (<PerspectiveCamera>):
            - makeDefault: le dice a R3F que esta es la cámara activa de la escena.
            - position={VIEWER_CENTER}: sitúa los ojos del visitante en el centro ergonómico.
            - fov={75}: campo de visión vertical de 75° (amplio y cómodo en interiores).
            - near={0.05} / far={1000}: plano cercano (5 cm) y lejano (1000 m) que la GPU dibuja. */}
      <group ref={cameraRigRef} position={[0, 0, 0]}>
        <PerspectiveCamera
          makeDefault
          position={VIEWER_CENTER}
          fov={75}
          near={0.05}
          far={1000}
        />
      </group>

      {/* Navegador suave de cámara para PC y giro de rig para visor VR móvil.
          Escucha `navTargetStation` y anima suavemente la vista hacia la sala seleccionada. */}
      <StationCameraController
        targetStation={navTargetStation}
        setTargetStation={setNavTargetStation}
        orbitRef={orbitRef}
        cameraRigRef={cameraRigRef}
        vrMode={vrMode}
      />

      {/* Iluminación Museográfica Integral:
          - ambientLight: luz base pareja en todas direcciones para que ninguna sombra sea negra total.
          - directionalLight (arriba a 8.5 m): luz cenital cálida (#fffcf5) sin sombras dinámicas (castShadow={false})
            para mantener altos FPS en celulares.
          - pointLight (arriba a 4.5 m): foco puntual cálido (#ffe8cc) con alcance de 16 metros en el centro.
          - hemisphereLight: simula cielo claro arriba (#ffffff) y rebote tierra oscuro abajo (#332a26)
            para dar volumen natural a las esculturas y cuadros. */}
      <ambientLight color="#ffffff" intensity={1.3} />
      <directionalLight position={[0, 8.5, 0]} intensity={1.2} color="#fffcf5" castShadow={false} />
      <pointLight position={[0, 4.5, 0]} intensity={1.0} distance={16} color="#ffe8cc" />
      <hemisphereLight skyColor="#ffffff" groundColor="#332a26" intensity={0.7} />

      {/* Pabellón Ceremonial Estático (el museo nunca gira; incluye las 4 luces cardinales,
          el modelo GLB del museo y los botones de pared Referencias y Menú sobre anclas del GLB). */}
      <StaticMuseum
        onSelectArtwork={handleSelectArtwork}
        onOpenAbout={handleOpenAbout}
        onOpenMenu={handleOpenMenu}
        registerMesh={registerMesh}
        unregisterMesh={unregisterMesh}
        hoveredId={hoveredId}
      />

      {/* Menú Principal Flotante ÚNICO del Museo (anclado en Bienvenida +Z en [0, 2.30, 3.75]
          y rotado 180° [0, Math.PI, 0] para mirar hacia el centro donde está el visitante).
          Solo se muestra cuando `showButtons` es true y NO hay una ficha de obra abierta.
          <DrawOnTop> asegura que siempre se dibuje por delante de la geometría del museo.
          Cada ventana tiene su propio <Suspense>: si algo dentro tarda en cargar (fuentes de texto,
          imágenes), solo se espera esa ventana. Sin esto React ocultaba TODA la escena un instante,
          la cámara principal se reasignaba y OrbitControls se recreaba mirando a Bienvenida
          (en 2D la ficha del platillo quedaba a la espalda del visitante). */}
      {showButtons && !activeArtwork && (
        <DrawOnTop>
        <Suspense fallback={null}>
        <WixarikaWelcomeDashboard
          position={[0, 2.30, 3.75]}
          rotation={[0, Math.PI, 0]}
          initialView={dashboardView}
          stations={CULTURAL_STATIONS}
          onToggleAudio={handleToggleAudio}
          onRecenter={handleRecenter}
          onSelectStation={handleSelectStation}
          onClose={handleCloseDashboard}
          registerMesh={registerMesh}
          unregisterMesh={unregisterMesh}
          vrMode={vrMode}
          hoveredId={hoveredId}
        />
        </Suspense>
        </DrawOnTop>
      )}

      {/* Tutorial inicial de la Experiencia VR (letra grande, frente al visitante).
          Solo aparece en modo VR cuando `showVRTutorial` está activo; envuelto en DrawOnTop + Suspense propio. */}
      {vrMode && showVRTutorial && (
        <DrawOnTop>
        <Suspense fallback={null}>
          <WixarikaVRTutorialPanel
            onClose={onCloseVRTutorial}
            registerMesh={registerMesh}
            unregisterMesh={unregisterMesh}
          />
        </Suspense>
        </DrawOnTop>
      )}

      {/* Marco azul sobre el cuadro / botón / platillo del GLB al que apunta el punto central.
          Cuando hay una ficha abierta (`activeArtwork`), pasamos `target={null}` para ocultar el marco
          y mantener limpia la lectura de la ficha. */}
      <Suspense fallback={null}>
        <HoverOutline target={activeArtwork ? null : outlineTarget} />
      </Suspense>

      {/* Ventana Modal Monumental del Cuadro Seleccionado (Opción C: frente a la mirada del usuario).
          Se renderiza solo cuando `activeArtwork` tiene una obra seleccionada, siempre encima con DrawOnTop
          y aislada en su propio Suspense. */}
      {activeArtwork && (
        <DrawOnTop>
        <Suspense fallback={null}>
          <DynamicArtworkModal
            artwork={activeArtwork}
            hoveredId={hoveredId}
            vrMode={vrMode}
            onClose={handleCloseArtwork}
            registerMesh={registerMesh}
            unregisterMesh={unregisterMesh}
          />
        </Suspense>
        </DrawOnTop>
      )}

      {/* Retícula Central con Gaze Fuse calibrado a 2.0 segundos + gatillo físico Homido Grab / WebXR:
          - interactiveObjects: función que devuelve las mallas registradas contra las que lanza el rayo.
          - onHoverChange: avisa a `handleReticleHover` qué objeto está bajo el punto central.
          - distance={1.2}: coloca la mira visual a 1.2 metros frente a la cámara.
          - enabled={true}: activa permanentemente (en 2D sirve de guía visual y clic central; en VR dispara Gaze Fuse). */}
      <GazeReticle
        interactiveObjects={getInteractiveObjects}
        onHoverChange={handleReticleHover}
        distance={1.2}
        enabled={true}
        vrMode={vrMode}
      />

      {/* Experiencia 2D: el espectador está fijo en el centro del museo y solo gira la vista
          (arrastre con mouse o dedo). Sin zoom ni desplazamiento para no salir del centro:
          - enabled={!vrMode}: se apaga por completo en VR para no chocar con el giroscopio/WebXR.
          - target={INITIAL_LOOK_TARGET}: punto inicial hacia el que apunta la cámara.
          - enableDamping / dampingFactor={0.08}: inercia suave al soltar el arrastre.
          - enableZoom={false} / enablePan={false}: bloquea acercar/alejar y mover la cámara lateralmente.
          - rotateSpeed={-0.35}: valor negativo para que arrastrar la escena se sienta natural "desde adentro"
            (como girar la cabeza en una foto 360°).
          - minPolarAngle / maxPolarAngle: limita mirar demasiado arriba/abajo para no voltear la cámara.
          - onStart: apenas el usuario empieza a arrastrar, cancelamos cualquier giro automático pendiente. */}
      <OrbitControls
        ref={orbitRef}
        enabled={!vrMode}
        target={INITIAL_LOOK_TARGET}
        enableDamping
        dampingFactor={0.08}
        enableZoom={false}
        enablePan={false}
        rotateSpeed={-0.35}
        maxPolarAngle={Math.PI * 0.82}
        minPolarAngle={Math.PI * 0.18}
        onStart={() => {
          setNavTargetStation(null);
        }}
      />

      {/* Experiencia 2D con mouse "tipo juego" (Pointer Lock):
          Clic captura el cursor, el mouse gira la vista libremente y los clics se disparan en el
          punto central (GazeReticle). Cualquier tecla libera el cursor.
          También reporta el movimiento en `onUserLook` para cancelar giros automáticos si el usuario mueve el mouse. */}
      <PointerLockLook
        enabled={!vrMode}
        orbitRef={orbitRef}
        onUserLook={handleUserLook}
        getInteractiveObjects={getInteractiveObjects}
      />
      {/* Ancla invisible que en cada fotograma devuelve la cámara al centro exacto del museo (salvo en WebXR). */}
      <KeepViewerCentered orbitRef={orbitRef} vrMode={vrMode} isWebXRSession={isWebXRSession} />

      {/* Gestor Nativo WebXR: escucha/inicia sesiones VR estándar del navegador y notifica cambios de sesión. */}
      <WebXRManager onSessionChange={handleWebXRSessionChange} onTriggerRef={onWebXRTriggerRef} />

      {/* Giroscopio y vista estéreo dual cuando estamos en modo VR pero NO hay sesión WebXR nativa activa
          (por ejemplo, teléfonos Android/iOS dentro de un visor Homido / Cardboard):
          - VRDeviceOrientation: traduce los sensores de rotación del teléfono al movimiento de la cámara.
          - StereoVRManager: renderiza ojo izquierdo y ojo derecho con separación interpupilar estándar de 6.4 cm (0.064 m). */}
      {vrMode && !isWebXRSession && (
        <VRDeviceOrientation onRecenterRef={onRecenterRef} />
      )}
      {vrMode && !isWebXRSession && <StereoVRManager eyeSep={0.064} />}
      </VRModeContext.Provider>
    </Canvas>
  );
}

// Exportación por defecto del componente para permitir tanto `import MuseumScene from ...`
// como la exportación nombrada `import { MuseumScene } from ...`.
export default MuseumScene;
