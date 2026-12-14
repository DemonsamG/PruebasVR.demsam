/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Construyendo la Escena 3D y WebXR Completa con React Three Fiber
 * Archivo: src/components/Scene.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Bienvenidos a este episodio! Hoy vamos a armar el "escenario principal" 3D
 * (la escena completa) que une cámara, cielo, luces, modelo 3D animado, controles
 * orbitales y soporte de Realidad Virtual (tanto WebXR nativo como modo Cardboard).
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * - Monta el `<Canvas>` de React Three Fiber, que crea el lienzo WebGL donde Three.js
 *   dibuja todos los objetos 3D a 60+ cuadros por segundo.
 * - Administra la iluminación dinámica en tres horarios del día (`day`, `sunset`, `night`).
 * - Crea un "Camera Rig" (un grupo contenedor tipo carrito o dolly) que sostiene la cámara
 *   para poder teletransportarla o moverla suavemente en VR sin pelearse con el tracking
 *   de la cabeza del visor.
 * - Orquesta los distintos sistemas de cámara y VR: seguimiento al vehículo (`FollowCamera`),
 *   control manual con ratón/táctil (`OrbitControls`), sesión nativa (`WebXRManager`),
 *   menú espacial 3D (`VRMenu3D`) y respaldo estereoscópico con giroscopio para celulares
 *   sin WebXR nativo (`VRDeviceOrientation` + `StereoVRManager`).
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. `<Canvas>` de `@react-three/fiber`: configuración del contexto WebGL (`antialias`,
 *    `powerPreference`, `dpr` adaptativo).
 * 2. Patrón Camera Rig (`<group ref={cameraRigRef}>` + `<PerspectiveCamera>`): por qué en
 *    WebXR nunca mueves directamente la cámara sino el grupo padre que la contiene.
 * 3. Sistema de iluminación 3D en Three.js: `Sky` atmosférico (turbidez y dispersión Rayleigh),
 *    `ambientLight`, `directionalLight` y `hemisphereLight`.
 * 4. Renderizado condicional en JSX (`vrMode && ...`, `vrMode && !navigator.xr && ...`) para
 *    activar herramientas de Realidad Virtual solo cuando el usuario está dentro de VR.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Recibe todo el estado reactivo (reproducción, velocidad, cámara, luz, modo VR, coche)
 *   desde el componente contenedor de la experiencia.
 * - Coordina a sus 6 componentes hijos especializados: `BochoModel`, `FollowCamera`,
 *   `WebXRManager`, `VRMenu3D`, `VRDeviceOrientation` y `StereoVRManager`.
 * ============================================================================
 */

// Importamos React y `useRef` para mantener referencias mutables hacia los controles
// orbitales (OrbitControls) y hacia el grupo contenedor de la cámara (Camera Rig).
import React, { useRef } from 'react';

// Importamos `Canvas` de React Three Fiber: es el puente entre el DOM de React
// y el motor gráfico WebGL de Three.js. Todo lo que va adentro vive en el mundo 3D.
import { Canvas } from '@react-three/fiber';

// Importamos componentes 3D listos para usar desde `@react-three/drei`:
// - OrbitControls: permite rotar, hacer zoom y mover la cámara con el mouse o dedo.
// - Sky: cielo procedural físicamente basado (simula atmósfera y posición del sol).
// - PerspectiveCamera: cámara con perspectiva realista (lo lejano se ve más pequeño).
import { OrbitControls, Sky, PerspectiveCamera } from '@react-three/drei';

// Importamos el modelo 3D animado del Bocho y su recorrido.
import { BochoModel } from './BochoModel.jsx';

// Importamos el controlador de cámara que sigue al vehículo o coloca vistas fijas.
import { FollowCamera } from './FollowCamera.jsx';

// Importamos el renderizador estereoscópico (pantalla dividida ojo izquierdo/derecho)
// usado como respaldo cuando el dispositivo no soporta WebXR nativo (ej. Cardboard).
import { StereoVRManager } from './StereoVRManager.jsx';

// Importamos el lector de giroscopio/orientación del teléfono para mover la vista en VR de respaldo.
import { VRDeviceOrientation } from './VRDeviceOrientation.jsx';

// Importamos el gestor de sesiones WebXR nativas (Meta Quest, Pico, navegadores con WebXR).
import { WebXRManager } from './WebXRManager.jsx';

// Importamos el menú flotante 3D interactivo que el visitante usa dentro del visor VR.
import { VRMenu3D } from './VRMenu3D.jsx';

// Definimos y exportamos el componente principal `Scene`.
// Recibe un conjunto amplio de props para sincronizar la interfaz 2D, el menú VR 3D y la escena:
// - isPlaying / setIsPlaying: pausa o reanuda la animación del coche.
// - speed / setSpeed: controla la velocidad del recorrido.
// - followActive / setFollowActive: activa o desactiva el seguimiento automático de cámara.
// - followType / setFollowType: elige el modo de seguimiento (ej. primera persona, trasera, etc.).
// - fixedView / setFixedView: selecciona una vista panorámica fija predefinida.
// - lightMode / setLightMode: alterna la iluminación entre 'day', 'sunset' y 'night'.
// - vrMode / setVrMode: indica si el usuario está actualmente en modo Realidad Virtual.
// - carObj / setCarObj: referencia al nodo 3D del coche ('cubo') obtenida desde BochoModel.
// - onRecenterRef: ref para disparar el recentrado de la vista VR desde afuera.
// - onWebXRTriggerRef: ref para iniciar/cerrar la sesión WebXR desde botones de la UI.
// - onRestart / restartKey: callback y disparador para reiniciar el recorrido al inicio.
export function Scene({
  isPlaying,
  setIsPlaying,
  speed,
  setSpeed,
  followActive,
  setFollowActive,
  followType,
  setFollowType,
  fixedView,
  setFixedView,
  lightMode,
  setLightMode,
  vrMode,
  setVrMode,
  carObj,
  setCarObj,
  onRecenterRef,
  onWebXRTriggerRef,
  onRestart,
  restartKey
}) {
  // Referencia al componente OrbitControls para que FollowCamera pueda leer o actualizar
  // su punto objetivo (target) sin conflictos.
  const orbitRef = useRef();

  // Referencia al "Camera Rig" (el <group> que envuelve a la PerspectiveCamera).
  // Mover este grupo desplaza al usuario en el espacio 3D respetando el movimiento de su cabeza en VR.
  const cameraRigRef = useRef();

  // Configuracion de iluminacion segun el modo de luz.
  // Creamos un objeto diccionario con tres perfiles ('day', 'sunset', 'night') y al final
  // accedemos directamente con `[lightMode]` para quedarnos solo con el preset activo.
  const lightSettings = {
    // Perfil de DÍA: sol alto, cielo azul claro y luz blanca intensa.
    day: {
      // `sunPosition: [x, y, z]` coloca el sol arriba; `turbidity` controla la bruma atmosférica
      // y `rayleigh` regula la dispersión azul del cielo.
      sky: { sunPosition: [100, 20, 100], turbidity: 8, rayleigh: 6 },
      // Luz direccional principal (simula el sol): color blanco puro e intensidad 1.5.
      sun: { color: '#ffffff', intensity: 1.5, position: [100, 200, 100] },
      // Luz ambiental general que rellena sombras suavemente para que nada quede totalmente negro.
      ambient: { color: '#ffffff', intensity: 0.8 },
      // Color de fondo de referencia (azul cielo).
      bg: '#60a5fa'
    },
    // Perfil de ATARDECER: sol muy cerca del horizonte (y = 2) y tonos cálidos anaranjados.
    sunset: {
      sky: { sunPosition: [100, 2, 100], turbidity: 10, rayleigh: 3 },
      sun: { color: '#ffedd5', intensity: 1.1, position: [80, 50, 80] },
      ambient: { color: '#fdba74', intensity: 0.6 },
      bg: '#fb923c'
    },
    // Perfil de NOCHE: sol bajo el horizonte (y = -10) y luz azulada tenue simulando la luna.
    night: {
      sky: { sunPosition: [0, -10, 0], turbidity: 2, rayleigh: 0.5 },
      sun: { color: '#60a5fa', intensity: 0.3, position: [50, 100, 50] },
      ambient: { color: '#3b82f6', intensity: 0.3 },
      bg: '#090d16'
    }
  }[lightMode];

  // Retornamos el lienzo WebGL de React Three Fiber ocupando el 100% de su contenedor.
  return (
    <Canvas
      style={{ width: '100%', height: '100%' }}
      // Opciones del renderizador WebGL:
      // - antialias: true suaviza bordes dentados ("dientes de sierra").
      // - alpha: false mejora rendimiento porque el cielo cubre todo el fondo (no necesitamos transparencia).
      // - powerPreference: 'high-performance' pide al sistema usar la GPU dedicada si está disponible.
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      // Device Pixel Ratio adaptativo entre 1x y 2x: se ve nítido en pantallas Retina/HiDPI
      // sin sacrificar demasiados FPS en pantallas 3x o 4x.
      dpr={[1, 2]}
    >
      {/* Camera Rig (Dolly) para navegacion espacial y vistas en WebXR.
          Posicionamos el grupo en [-445, 4.5, 32] (coordenadas [x, y, z] del punto de partida).
          Adentro vive la PerspectiveCamera en [0, 0, 0] relativo al rig:
          - makeDefault: la convierte en la cámara activa principal de la escena.
          - fov={80}: campo de visión vertical de 80 grados (amplio y cómodo para ver el entorno).
          - near={0.1} y far={50000}: rango de profundidad visible (hasta 50,000 unidades para ver el cielo y montañas). */}
      <group ref={cameraRigRef} position={[-445, 4.5, 32]}>
        <PerspectiveCamera makeDefault position={[0, 0, 0]} fov={80} near={0.1} far={50000} />
      </group>

      {/* Cielo e Iluminacion Dinamica:
          1) <Sky> genera la bóveda celeste procedural de radio 45,000 según el perfil `lightSettings.sky`. */}
      <Sky
        distance={45000}
        sunPosition={lightSettings.sky.sunPosition}
        turbidity={lightSettings.sky.turbidity}
        rayleigh={lightSettings.sky.rayleigh}
      />
      {/* 2) <ambientLight> ilumina todos los objetos por igual desde todas direcciones (luz de relleno). */}
      <ambientLight color={lightSettings.ambient.color} intensity={lightSettings.ambient.intensity} />
      {/* 3) <directionalLight> simula rayos paralelos como los del sol.
             `castShadow={false}` desactiva mapas de sombras dinámicas para mantener altos FPS en VR móvil. */}
      <directionalLight
        position={lightSettings.sun.position}
        color={lightSettings.sun.color}
        intensity={lightSettings.sun.intensity}
        castShadow={false}
      />
      {/* 4) <hemisphereLight> aporta un degradado natural de luz entre el cielo (color superior)
             y el rebote del suelo (groundColor), dando volumen suave sin costo pesado de GPU. */}
      <hemisphereLight groundColor="#334155" color="#94a3b8" intensity={0.6} />

      {/* Modelo 3D del Bocho y Entorno:
          Le pasamos el estado de reproducción, velocidad, reinicio y `setCarObj` para capturar el nodo 'cubo'. */}
      <BochoModel isPlaying={isPlaying} speed={speed} onCarRef={setCarObj} restartKey={restartKey} />

      {/* Control de Camara y Seguimiento:
          Actualiza la posición de `cameraRigRef` en cada fotograma para seguir a `carObj` o colocar vistas fijas. */}
      <FollowCamera
        carObj={carObj}
        followActive={followActive}
        followType={followType}
        fixedView={fixedView}
        orbitControlsRef={orbitRef}
        cameraRigRef={cameraRigRef}
        vrMode={vrMode}
      />

      {/* Controles orbitales: DESACTIVADOS en modo VR o cuando el seguimiento automático está activo.
          - enabled={!followActive && !vrMode}: evita que el mouse pelee contra FollowCamera o contra el visor VR.
          - enableDamping + dampingFactor={0.05}: agrega inercia suave al girar la cámara.
          - minDistance / maxDistance: limita cuánto se puede acercar o alejar el zoom. */}
      <OrbitControls
        ref={orbitRef}
        enabled={!followActive && !vrMode}
        enableDamping
        dampingFactor={0.05}
        maxDistance={5000}
        minDistance={1}
      />

      {/* Gestor Nativo WebXR con boton oficial y soporte Cardboard:
          Escucha cuando entra o sale una sesión inmersiva (notificando a `setVrMode`) y expone el disparador vía `onWebXRTriggerRef`. */}
      <WebXRManager onSessionChange={setVrMode} onTriggerRef={onWebXRTriggerRef} />

      {/* MENU ESPACIAL 3D CON MIRA/RETICULA INTERACTIVA EN VR:
          Renderizado condicional con `vrMode && (...)`: este menú 3D solo se monta cuando el usuario
          está dentro de Realidad Virtual, dándole control total sin quitarse el visor. */}
      {vrMode && (
        <VRMenu3D
          isPlaying={isPlaying}
          setIsPlaying={setIsPlaying}
          speed={speed}
          setSpeed={setSpeed}
          followActive={followActive}
          setFollowActive={setFollowActive}
          followType={followType}
          setFollowType={setFollowType}
          fixedView={fixedView}
          setFixedView={setFixedView}
          lightMode={lightMode}
          setLightMode={setLightMode}
          onRestart={onRestart}
          onRecenterRef={onRecenterRef}
          cameraRigRef={cameraRigRef}
        />
      )}

      {/* Giroscopio y Estereo de respaldo (cuando no hay sesion nativa WebXR activa):
          Si estamos en modo VR pero el navegador NO expone `navigator.xr` (por ejemplo, muchos navegadores
          móviles con lentes tipo Google Cardboard), activamos los sensores de orientación del teléfono. */}
      {vrMode && !navigator.xr && (
        <VRDeviceOrientation
          onRecenterRef={onRecenterRef}
          carObj={carObj}
          followActive={followActive}
        />
      )}

      {/* Gestor Estereoscopico de respaldo cuando no hay sesion WebXR nativa:
          Divide la pantalla en dos cámaras separadas por `eyeSep={0.064}` metros (6.4 cm, la distancia
          interpupilar promedio humana) para lograr efecto 3D estereoscópico en visores Cardboard. */}
      {vrMode && !navigator.xr && <StereoVRManager eyeSep={0.064} />}
    </Canvas>
  );
}
