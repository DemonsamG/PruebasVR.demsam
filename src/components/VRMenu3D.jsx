/* ============================================================================
 * 🎬 TUTORIAL BIBLIOVR — EPISODIO: MENÚ ESPACIAL 3D Y APUNTADOR VR (`VRMenu3D.jsx`)
 * ============================================================================
 *
 * ¡Hola y bienvenido/a! En este archivo vamos a construir paso a paso uno de
 * los componentes más geniales de todo el proyecto Museo Virtual Wixárika
 * (BiblioVR): el **Menú Flotante 3D para Realidad Virtual** junto con su
 * **retícula (mira/apuntador) interactiva**.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Cuando una persona visitante de la biblioteca (incluyendo adultos mayores)
 * se coloca un visor de Realidad Virtual (como Meta Quest, Google Cardboard o
 * un Homido Grab con celular), YA NO puede hacer clic en los botones HTML 2D
 * tradicionales de la pantalla. Por eso existe `VRMenu3D.jsx`:
 *   1. Dibuja una retícula (mira circular) fija en el centro de la vista.
 *   2. Lanza un "rayo invisible" (Raycaster) desde la cámara hacia donde mira
 *      el usuario 60 veces por segundo para detectar qué botón 3D está mirando.
 *   3. Permite activar cualquier botón de DOS formas súper accesibles:
 *      - **Gaze Fuse (activación por mirada)**: miras un botón durante 1.2 s
 *        y un circulito cian se llena hasta disparar el clic automáticamente
 *        (ideal si el visor no tiene controles de mano).
 *      - **Gatillo / Toque**: presionar el botón del control WebXR, el gatillo
 *        del visor Homido Grab o tocar la pantalla dispara el botón al instante.
 *   4. Presenta un panel flotante con estética ceremonial Wixárika (obsidiana,
 *      chaquira y diamantes Tsikuri / Ojo de Dios) para controlar el recorrido
 *      del Bocho, las cámaras, la iluminación del cielo y abrir el Catálogo de
 *      Libros Wixárika de la Biblioteca Solón Argüello.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ DESDE CERO:
 *   - **React Hooks**: `useState` (estado visual), `useRef` (valores que no
 *     disparan re-render y referencias a objetos 3D), `useEffect` (eventos del
 *     navegador/WebXR y limpieza), `useCallback` (memorizar funciones).
 *   - **React Three Fiber (R3F)**: `useThree` (acceder a la cámara y al
 *     renderizador WebGL/XR), `useFrame` (bucle de animación 60 FPS) y
 *     `createPortal` (pegar objetos 3D directamente a la cámara).
 *   - **Three.js**: `THREE.Raycaster` (detección de colisiones de un rayo con
 *     mallas 3D), `THREE.Vector3` (posiciones y direcciones [x, y, z]),
 *     `Quaternion` (rotaciones 3D sin bloqueo de cardán) y optimización de
 *     memoria reutilizando vectores para evitar tirones del Garbage Collector.
 *   - **WebXR & Accesibilidad VR**: controladores XR (`select`), eventos DOM
 *     táctiles (`pointerdown`/`touchstart`), antirrebote (*debounce*) y
 *     `renderOrder` + `depthTest={false}` para que la mira nunca quede tapada.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 *   - Lo renderiza `src/components/Scene.jsx` únicamente cuando `vrMode` es
 *     `true`, pasándole el estado y los setters del recorrido del auto,
 *     cámaras, iluminación y las referencias `cameraRigRef` y `onRecenterRef`.
 *   - Se re-exporta desde `src/components/index.js`.
 *   - Controla indirectamente el escenario y el vehículo (`BochoModel.jsx`).
 *   - Consume piezas visuales reutilizables de `src/components/wixarika/index.js`:
 *     `WixarikaVRButton`, `TsikuriDiamond` y `WixarikaVRBookPanel`.
 *   - Reproduce retroalimentación auditiva mediante `SoundFX` (`src/utils/sound.js`).
 * ============================================================================ */

// Importamos React y cuatro hooks fundamentales:
// - `useRef`: guarda referencias mutables (como nodos 3D, temporizadores o el Raycaster)
//   sin provocar que React vuelva a pintar el componente cada vez que cambian.
// - `useState`: guarda estados reactivos que SÍ actualizan la interfaz 3D al cambiar.
// - `useEffect`: ejecuta efectos secundarios (como suscribirse a eventos de WebXR o DOM).
// - `useCallback`: memoriza una función para que mantenga la misma referencia entre renders.
import React, { useRef, useState, useEffect, useCallback } from 'react';

// Importamos utilidades de React Three Fiber (el puente entre React y Three.js):
// - `useFrame`: ejecuta una función en cada fotograma de la animación (~60 a 90 veces/seg).
// - `useThree`: nos da acceso al estado interno de Three.js (`camera`, `gl`, `scene`, etc.).
// - `createPortal`: permite renderizar un árbol 3D como hijo directo de otro objeto 3D
//   (aquí lo usaremos para pegar la retícula/mira directamente a la `camera`).
import { useFrame, useThree, createPortal } from '@react-three/fiber';

// Importamos `Text` de `@react-three/drei` (basado en troika-three-text) para renderizar
// tipografía nítida en espacio 3D (títulos y subtítulos de las secciones del panel).
import { Text } from '@react-three/drei';

// Importamos toda la librería Three.js bajo el alias `THREE` para crear objetos matemáticos
// y de raycasting (`THREE.Raycaster`, `THREE.Vector3`) y constantes como `THREE.DoubleSide`.
import * as THREE from 'three';

// Importamos nuestro módulo de efectos de sonido sintetizados (`playHover`, `playClick`)
// para que el visitante escuche una respuesta suave al mirar o activar un botón en VR.
import { SoundFX } from '../utils/sound.js';

// Importamos los componentes visuales con identidad artesanal Wixárika desde el barril `wixarika/index.js`:
// - `WixarikaVRButton`: el botón 3D real con borde luminoso, ícono y barra de progreso.
// - `TsikuriDiamond`: el rombo ceremonial "Ojo de Dios" usado como adorno del encabezado.
// - `WixarikaVRBookPanel`: sub-panel completo del catálogo de libros de la biblioteca.
import { WixarikaVRButton, TsikuriDiamond, WixarikaVRBookPanel } from './wixarika/index.js';

// ============================================================================
// COMPONENTE AUXILIAR: `VRButton3D` (Adaptador retrocompatible de botones 3D)
// ============================================================================
// ¿Por qué existe este componente envoltorio ("wrapper") si ya tenemos `WixarikaVRButton`?
// Porque en versiones anteriores del menú los botones recibían colores hexadecimales
// sueltos (`activeColor`, `idleColor`, etc.). Al migrar a la paleta temática Wixárika
// (`solar`, `water`, `hikuri`, `kauyumari`, `danger`, `obsidian`), este adaptador traduce
// automáticamente cualquier color antiguo a su variante ceremonial equivalente sin romper
// código previo.
//
// Componente de Boton 3D interactivo para VR con estética ceremonial Wixárika
function VRButton3D({
  position,             // Coordenadas [x, y, z] locales dentro del panel 3D (en metros)
  width = 1.4,          // Ancho del botón en metros (por defecto 1.4m)
  height = 0.22,        // Alto del botón en metros (por defecto 0.22m)
  label,                // Texto principal visible sobre el botón
  sublabel,             // Texto secundario opcional debajo del título
  icon,                 // Carácter o símbolo Unicode opcional (ej. '▶', '⏸', '↺')
  iconName,             // Nombre de ícono vectorial Lucide 3D (ej. 'sun', 'book-open')
  active = false,       // Indica si el botón representa una opción actualmente encendida
  variant = 'solar',    // Tema de color Wixárika ('solar', 'water', 'hikuri', 'kauyumari', 'danger', 'obsidian')
  activeColor,          // (Legado) Color hexadecimal cuando el botón estaba activo
  idleColor,            // (Legado) Color hexadecimal cuando el botón estaba inactivo
  _hoverColor,          // (Legado, prefijo `_` indica que no se usa para que ESLint no advierta)
  _textColor,           // (Legado, sin uso directo tras migrar a la paleta Wixárika)
  onClick,              // Función que se ejecuta al activar el botón (por mirada o gatillo)
  onRegister,           // Callback para registrar la malla 3D del botón en el Raycaster del menú
  onUnregister,         // Callback para eliminar el botón del Raycaster al desmontarse
  hoveredId,            // ID del botón que el usuario está mirando ahora mismo (para iluminarlo)
  fuseProgress = 0,     // Progreso de carga por mirada de 0.0 a 1.0 (para animar el botón)
  showDiamonds = true,  // Si es `true`, muestra pequeños rombos Tsikuri decorativos a los lados
  id                    // Identificador único del botón (ej. 'btn-play-pause') para el Raycaster
}) {
  // Mapeo retrocompatible de colores a variantes Wixárika:
  // Partimos de la variante recibida por props.
  let resolvedVariant = variant;

  // Si no se pasó variante explícita o quedó el valor por defecto `'solar'`,
  // revisamos si alguien pasó colores antiguos y los convertimos a su equivalente temático:
  if (!variant || variant === 'solar') {
    // Azules cielo/rey -> variante 'water' (Tatei Haramara, el mar sagrado)
    if (activeColor === '#0284c7' || activeColor === '#2563eb') resolvedVariant = 'water';
    // Verde esmeralda -> variante 'hikuri' (verde ceremonial del peyote sagrado)
    else if (activeColor === '#10b981') resolvedVariant = 'hikuri';
    // Amarillo/ámbar -> variante 'solar' (Tau, el Padre Sol)
    else if (activeColor === '#eab308' || activeColor === '#f59e0b') resolvedVariant = 'solar';
    // Índigo/violeta -> variante 'kauyumari' (el Venado Azul, guía espiritual)
    else if (activeColor === '#6366f1') resolvedVariant = 'kauyumari';
    // Rojo intenso -> variante 'danger' (acciones de alerta u ocultar menú)
    else if (activeColor === '#ef4444' || idleColor === '#7f1d1d') resolvedVariant = 'danger';
  }

  // Delegamos el renderizado final al componente estilizado `WixarikaVRButton`,
  // reenviándole todas las propiedades ya normalizadas.
  return (
    <WixarikaVRButton
      id={id}
      position={position}
      width={width}
      height={height}
      label={label}
      sublabel={sublabel}
      icon={icon}
      iconName={iconName}
      active={active}
      variant={resolvedVariant}
      onClick={onClick}
      onRegister={onRegister}
      onUnregister={onUnregister}
      hoveredId={hoveredId}
      fuseProgress={fuseProgress}
      showDiamonds={showDiamonds}
    />
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL EXPORTADO: `VRMenu3D`
// ============================================================================
// Este es el "cerebro" y la "carcasa" del menú espacial 3D en Realidad Virtual.
// Recibe desde `Scene.jsx` todas las props de estado (y sus funciones `set...`)
// para leer y modificar en vivo la simulación del escenario sin quitarse el visor.
export function VRMenu3D({
  isPlaying,      // Boolean: `true` si el Bocho está avanzando, `false` si está en pausa
  setIsPlaying,   // Setter para pausar o reanudar el recorrido del Bocho
  speed,          // Número: multiplicador de velocidad actual del recorrido (0.5, 1.0 o 2.0)
  setSpeed,       // Setter para cambiar la velocidad del recorrido
  followActive,   // Boolean: `true` si la cámara sigue al auto automáticamente
  setFollowActive,// Setter para activar o desactivar el modo seguimiento
  followType,     // String: ángulo de seguimiento ('chase' atrás, 'side' lateral, 'roof' techo)
  setFollowType,  // Setter para cambiar el ángulo de cámara cuando sigue al auto
  fixedView,      // String: punto de observación fijo ('origin', 'center' o 'aerial')
  setFixedView,   // Setter para teletransportar la cámara a una vista fija
  lightMode,      // String: ambiente de iluminación actual ('day', 'sunset' o 'night')
  setLightMode,   // Setter para alternar entre Día, Tarde y Noche
  onRestart,      // Callback que reinicia el Bocho a su punto de salida inicial
  onRecenterRef,  // Ref compartida con la UI para que al pulsar "Recentrar" también se acomode el menú
  cameraRigRef    // Ref al grupo "rig" (plataforma) que mueve al jugador/visor por el mundo 3D
}) {
  // Extraemos de React Three Fiber:
  // - `camera`: la cámara 3D activa (desde donde salen la vista y el rayo del apuntador).
  // - `gl`: el WebGLRenderer de Three.js, que contiene `gl.xr` para escuchar eventos WebXR.
  const { camera, gl } = useThree();

  // --- ESTADOS LOCALES DE REACT (`useState`) ---
  // `minimized`: controla si el panel grande está oculto ("Modo Libre") mostrando solo
  // un botón flotante abajo para reabrirlo y disfrutar la escena sin obstáculos.
  const [minimized, setMinimized] = useState(false);

  // `hoveredId`: almacena el `id` (string) del botón que la mirada está tocando ahora mismo,
  // o `null` si el usuario mira al vacío. Sirve para pintar de cian la retícula y resaltar el botón.
  const [hoveredId, setHoveredId] = useState(null);

  // `fuseProgress`: número entre `0` y `1` que indica qué porcentaje del tiempo de espera
  // por mirada (1.2 segundos) lleva acumulado el botón actual.
  const [fuseProgress, setFuseProgress] = useState(0);

  // `showBookPanel`: si es `true`, reemplaza el panel de controles del escenario por el
  // catálogo interactivo de libros Wixárika (`WixarikaVRBookPanel`).
  const [showBookPanel, setShowBookPanel] = useState(false);

  // --- REFERENCIAS A NODOS 3D (`useRef`) ---
  // `menuGroupRef`: apunta al `<group>` contenedor de todo el panel flotante para moverlo
  // y rotarlo en cada frame (con `position.copy` y `lookAt`) sin re-renderizar React.
  const menuGroupRef = useRef();

  // `progressMeshRef`: apunta al disco cian interior de la retícula para escalarlo de 0 a 1
  // directamente en Three.js conforme el usuario mantiene la mirada sobre un botón.
  const progressMeshRef = useRef();

  // --- REGISTRO DE BOTONES Y RAYCASTER (EL "RADAR" DE LA MIRADA) ---
  // ¿Qué es un `Map`? Es un diccionario clave -> valor súper rápido en JavaScript.
  // Aquí guardamos: `idDelBoton => { mesh: objeto3DColisionable, onClick: funcion }`.
  // Cada vez que nace un `WixarikaVRButton`, se apunta en esta lista; al desmontarse, se borra.
  // Registro de botones interactivos para el raycaster
  const buttonsRegistry = useRef(new Map());

  // `raycaster`: herramienta de Three.js que dispara un rayo matemático desde un origen
  // en una dirección y devuelve qué mallas 3D atraviesa, ordenadas de más cercana a más lejana.
  const raycaster = useRef(new THREE.Raycaster());

  // `rayOrigin` y `rayDir`: vectores [x, y, z] reutilizables donde guardaremos en cada frame
  // la posición exacta de la cámara y la dirección hacia la que está mirando.
  const rayOrigin = useRef(new THREE.Vector3());
  const rayDir = useRef(new THREE.Vector3());

  // --- TEMPORIZADORES Y MEMORIA INSTANTÁNEA (SIN CAUSAR RE-RENDERS) ---
  // `fuseTimer`: acumula los segundos (`delta`) que llevamos mirando el mismo botón.
  const fuseTimer = useRef(0);

  // `lastHoveredRef`: espejo síncrono de `hoveredId` para leerlo dentro de `useFrame` y
  // de los listeners de WebXR/DOM sin sufrir valores desactualizados (*stale closures*).
  const lastHoveredRef = useRef(null);

  // `lastTriggerTime`: marca de tiempo en milisegundos (`Date.now()`) del último clic
  // disparado, usada para aplicar un antirrebote (debounce) de 250 ms.
  const lastTriggerTime = useRef(0);

  // --- VECTORES TEMPORALES REUTILIZABLES (BUENA PRÁCTICA PRO DE THREE.JS) ---
  // 💡 TRUCO DE RENDIMIENTO: En Realidad Virtual corremos a 60-90 FPS. Si hiciéramos
  // `new THREE.Vector3()` dentro de `useFrame`, crearíamos cientos de objetos por segundo
  // y el Garbage Collector del navegador causaría micro-tirones (mareo en VR).
  // Por eso los creamos UNA sola vez aquí y los sobrescribimos con `.set()` / `.copy()`.
  const tempPos = useRef(new THREE.Vector3());      // Posición mundial temporal de la cámara
  const tempForward = useRef(new THREE.Vector3());  // Dirección horizontal "hacia adelante"
  const tempTarget = useRef(new THREE.Vector3());   // Punto destino calculado frente al usuario
  const tempOffset = useRef(new THREE.Vector3());   // Desplazamiento relativo respecto al Camera Rig
  const tempMenuPos = useRef(new THREE.Vector3());  // Posición final calculada para el menú 3D

  // --- FUNCIONES DE REGISTRO PARA LOS BOTONES HIJOS ---
  // Registrar y desregistrar botones:
  // Cuando cualquier botón 3D se monta en escena, llama a `registerButton` entregando
  // su `id`, su `mesh` invisible/visible de colisión y la función `onClick` a ejecutar.
  const registerButton = (id, mesh, onClick) => {
    buttonsRegistry.current.set(id, { mesh, onClick });
  };

  // Cuando un botón se oculta o desmonta (por ejemplo, al abrir el catálogo de libros o
  // minimizar el menú), llama a `unregisterButton` para que el rayo no golpee botones fantasma.
  const unregisterButton = (id) => {
    buttonsRegistry.current.delete(id);
  };

  // ============================================================================
  // POSICIONAMIENTO Y RECENTRADO DEL MENÚ EN EL ESPACIO 3D
  // ============================================================================
  // `useCallback` memoriza esta función para que solo se recree si cambian `cameraRigRef`
  // o `camera`, evitando ejecuciones innecesarias en los `useEffect` que dependen de ella.
  // Posicionar el menu relativo al Camera Rig o al frente del usuario
  const recenterMenu = useCallback(() => {
    // Si la referencia al grupo 3D del menú aún no existe en el grafo de escena, salimos.
    if (!menuGroupRef.current) return;

    // Leemos el "Camera Rig" (plataforma padre que mueve al usuario por el recorrido del Bocho).
    const rig = cameraRigRef?.current;

    if (rig) {
      // --- CAMINO A: TENEMOS CAMERA RIG ---
      // En Three.js el eje `-Z` apunta "hacia adelante". Colocamos un desplazamiento de
      // 2.2 metros frente al rig: [x=0, y=0, z=-2.2].
      tempOffset.current.set(0, 0, -2.2);

      // Rotamos ese vector de desplazamiento usando el `quaternion` (rotación 3D) del rig,
      // para que "adelante" coincida con la orientación real del vehículo/rig en el mundo.
      tempOffset.current.applyQuaternion(rig.quaternion);

      // Sumamos la posición actual del rig + el desplazamiento rotado para hallar dónde poner el menú.
      tempMenuPos.current.copy(rig.position).add(tempOffset.current);

      // Aplicamos esa posición final al grupo 3D del menú.
      menuGroupRef.current.position.copy(tempMenuPos.current);

      // Hacemos que el menú gire para mirar hacia el rig, pero manteniendo su misma altura `Y`
      // (`tempMenuPos.current.y`) para que el panel quede perfectamente vertical y cómodo de leer.
      menuGroupRef.current.lookAt(rig.position.x, tempMenuPos.current.y, rig.position.z);
    } else if (camera) {
      // --- CAMINO B (RESPALDO): SIN CAMERA RIG, USAMOS LA CÁMARA DIRECTAMENTE ---
      // Obtenemos la posición global (en coordenadas del mundo) y la dirección hacia la que mira la cámara.
      camera.getWorldPosition(tempPos.current);
      camera.getWorldDirection(tempForward.current);

      // Aplanamos la componente vertical `y = 0` para proyectar la mirada sobre el horizonte
      // (así el menú no aparece flotando en el techo ni enterrado en el suelo si miras arriba/abajo).
      tempForward.current.y = 0;

      // Si el usuario miraba casi 100% hacia arriba o abajo, `tempForward` quedaría casi en (0, 0, 0)
      // y normalizar un vector cero da `NaN`. Por seguridad, si su longitud al cuadrado es < 0.001,
      // usamos una dirección por defecto hacia el norte del mundo `(0, 0, -1)`.
      if (tempForward.current.lengthSq() < 0.001) {
        tempForward.current.set(0, 0, -1);
      } else {
        // `normalize()` ajusta la longitud del vector exactamente a 1 metro (vector unitario).
        tempForward.current.normalize();
      }

      // Avanzamos exactamente 2.2 metros desde la posición de la cámara en esa dirección horizontal.
      tempTarget.current.copy(tempPos.current).addScaledVector(tempForward.current, 2.2);

      // Colocamos el panel en ese punto y lo orientamos hacia los ojos del usuario (en horizontal).
      menuGroupRef.current.position.copy(tempTarget.current);
      menuGroupRef.current.lookAt(tempPos.current.x, tempTarget.current.y, tempPos.current.z);
    }
  }, [cameraRigRef, camera]);

  // Efecto 1: Al montar `VRMenu3D` (justo al entrar en modo VR), colocamos el menú
  // inmediatamente frente al usuario para que lo vea sin tener que buscarlo alrededor.
  // Posicionar inicialmente al entrar en VR
  useEffect(() => {
    recenterMenu();
  }, [recenterMenu]);

  // Efecto 2: Encadenamiento con el botón global de "Recentrar" de la aplicación.
  // Si otro componente (como `VRDeviceOrientation` o la UI) ya registró una función en
  // `onRecenterRef.current`, la guardamos en `prevRecenter` y la envolvemos para que al
  // recentrar la vista también se vuelva a acomodar este menú 3D.
  // Si se solicita recentrado desde la interfaz, recentrar tambien el menu frente al usuario
  useEffect(() => {
    if (onRecenterRef) {
      const prevRecenter = onRecenterRef.current;
      onRecenterRef.current = () => {
        if (prevRecenter) prevRecenter();
        recenterMenu();
      };
    }
  }, [onRecenterRef, recenterMenu]);

  // ============================================================================
  // DISPARO MANUAL DE BOTONES (GATILLO WEBXR / HOMIDO GRAB / TOQUE DE PANTALLA)
  // ============================================================================
  // Esta función ejecuta el `onClick` del botón al que el usuario esté apuntando en ese instante.
  // Disparar accion en el boton enfocado (soporte gatillo Homido Grab / toque de pantalla / WebXR select)
  const triggerCurrentButton = useCallback(() => {
    // Obtenemos la hora actual en milisegundos.
    const now = Date.now();

    // Debounce de 250ms para evitar doble disparo por eventos consecutivos:
    // En móviles con visor Cardboard/Homido, un solo toque puede disparar `touchstart`,
    // `pointerdown` y `select` casi al mismo tiempo. Ignorar disparos menores a 250 ms
    // evita que un botón se prenda y se apague dos veces seguidas.
    if (now - lastTriggerTime.current < 250) return;
    lastTriggerTime.current = now;

    // Primero consultamos el último botón que nuestro bucle `useFrame` ya detectó bajo la mirada.
    let targetId = lastHoveredRef.current;

    // Respaldo de precisión: si el usuario apretó el gatillo justo antes del siguiente frame
    // y `lastHoveredRef` aún era `null`, lanzamos un raycast inmediato desde la cámara ahora mismo.
    // Si por timing de frame no estaba registrado en lastHovered, raycast inmediato desde la camara
    if (!targetId && camera) {
      // Actualizamos origen y dirección del rayo con la pose actual de la cámara.
      camera.getWorldPosition(rayOrigin.current);
      camera.getWorldDirection(rayDir.current);
      raycaster.current.set(rayOrigin.current, rayDir.current);

      // Extraemos todas las mallas 3D registradas en el `Map` de botones activos.
      const meshes = Array.from(buttonsRegistry.current.values()).map((v) => v.mesh);

      // `intersectObjects(meshes, false)` verifica colisiones solo con esas mallas (no recursivo).
      const intersects = raycaster.current.intersectObjects(meshes, false);

      // Si el rayo golpeó al menos un botón (`intersects[0]` es siempre el más cercano):
      if (intersects.length > 0) {
        const hitMesh = intersects[0].object;
        // Buscamos a qué `id` de botón pertenece la malla impactada.
        for (const [id, val] of buttonsRegistry.current.entries()) {
          if (val.mesh === hitMesh) {
            targetId = id;
            break;
          }
        }
      }
    }

    // Si identificamos un botón válido bajo el apuntador, ejecutamos su acción:
    if (targetId) {
      const item = buttonsRegistry.current.get(targetId);
      if (item && item.onClick) {
        // Reproducimos el sonido de confirmación ("clic") para feedback inmediato.
        SoundFX.playClick();
        // Ejecutamos la lógica propia del botón (pausar, cambiar vista, abrir libros, etc.).
        item.onClick();
        // Reiniciamos el temporizador y la animación visual del Gaze Fuse a 0
        // para que no vuelva a dispararse por mirada inmediatamente después.
        fuseTimer.current = 0;
        setFuseProgress(0);
        if (progressMeshRef.current) {
          progressMeshRef.current.scale.set(0, 0, 1);
        }
      }
    }
  }, [camera]);

  // ============================================================================
  // SUSCRIPCIÓN A EVENTOS DE ENTRADA: WEBXR NATIVO + PANTALLA TÁCTIL / MOUSE
  // ============================================================================
  // Escuchar eventos de WebXR (select) y DOM (touch/pointerdown) para el gatillo del visor Homido Grab
  useEffect(() => {
    // 1. WebXR Controllers (Cardboard, WebXR Polyfill, sesion nativa WebXR):
    // En WebXR estándar, el controlador 0 (mano/gatillo principal) y el 1 (mano secundaria)
    // emiten el evento `'select'` cuando el usuario aprieta el gatillo o botón magnético.
    const controller0 = gl.xr?.getController ? gl.xr.getController(0) : null;
    const controller1 = gl.xr?.getController ? gl.xr.getController(1) : null;

    if (controller0) controller0.addEventListener('select', triggerCurrentButton);
    if (controller1) controller1.addEventListener('select', triggerCurrentButton);

    // También escuchamos `'select'` directamente en la sesión XR cuando inicia, porque
    // ciertos navegadores móviles y polyfills de Cardboard disparan el evento a nivel de sesión.
    const onSessionStart = () => {
      const session = gl.xr?.getSession ? gl.xr.getSession() : null;
      if (session) {
        session.addEventListener('select', triggerCurrentButton);
      }
    };

    // Si el renderizador soporta XR, nos suscribimos al inicio de futuras sesiones y, además,
    // nos enganchamos a la sesión que ya esté corriendo en este momento (`existingSession`).
    if (gl.xr) {
      gl.xr.addEventListener('sessionstart', onSessionStart);
      const existingSession = gl.xr.getSession ? gl.xr.getSession() : null;
      if (existingSession) {
        existingSession.addEventListener('select', triggerCurrentButton);
      }
    }

    // 2. DOM Events (Para visores Homido Grab que tocan la pantalla tactil, fallback y split-screen):
    // Los visores económicos tipo Homido Grab tienen un gatillo mecánico que literalmente
    // presiona la pantalla táctil del celular con una almohadilla conductiva.
    const handleDomClick = (e) => {
      // Si el usuario tocó un botón HTML 2D superpuesto (como "Salir de VR"), ignoramos
      // el evento aquí para no disparar un botón 3D detrás por accidente.
      if (e.target && e.target.closest && e.target.closest('button')) return;
      triggerCurrentButton();
    };

    // Escuchamos `pointerdown` (ratón/lápiz/táctil unificado) y `touchstart` (móviles antiguos).
    // `{ passive: true }` avisa al navegador que no llamaremos `preventDefault()`, mejorando fluidez.
    window.addEventListener('pointerdown', handleDomClick, { passive: true });
    window.addEventListener('touchstart', handleDomClick, { passive: true });

    // Función de limpieza de `useEffect`: ¡fundamental en React!
    // Cuando el usuario sale de VR y `VRMenu3D` se desmonta, quitamos TODOS los listeners
    // para evitar fugas de memoria y disparos duplicados al volver a entrar.
    return () => {
      if (controller0) controller0.removeEventListener('select', triggerCurrentButton);
      if (controller1) controller1.removeEventListener('select', triggerCurrentButton);
      if (gl.xr) {
        gl.xr.removeEventListener('sessionstart', onSessionStart);
        const session = gl.xr.getSession ? gl.xr.getSession() : null;
        if (session) session.removeEventListener('select', triggerCurrentButton);
      }
      window.removeEventListener('pointerdown', handleDomClick);
      window.removeEventListener('touchstart', handleDomClick);
    };
  }, [gl, triggerCurrentButton]);

  // ============================================================================
  // BUCLE PRINCIPAL 60 FPS (`useFrame`): RAYCASTING + ANCLAJE + GAZE FUSE
  // ============================================================================
  // `useFrame` corre automáticamente antes de cada dibujo en pantalla.
  // Recibe `state` (estado de R3F) y `delta` (segundos transcurridos desde el frame anterior,
  // por ejemplo ~0.016s a 60 FPS), lo que hace que los temporizadores sean independientes
  // de la velocidad de refresco de cada dispositivo.
  // Frame a frame: Raycasting continuo para el apuntador y actualizacion de menu
  useFrame((state, delta) => {
    // Sin cámara activa no podemos calcular hacia dónde mira el usuario.
    if (!camera) return;

    // 1. Raycasting continuo desde el visor hacia el frente para detectar botones bajo el apuntador:
    // Copiamos la posición y dirección mundial actuales de la cámara hacia nuestros vectores reusables
    // y configuramos el rayo que sale justo desde el centro de la retícula.
    camera.getWorldPosition(rayOrigin.current);
    camera.getWorldDirection(rayDir.current);
    raycaster.current.set(rayOrigin.current, rayDir.current);

    // 2. Anclar el menu al Camera Rig: acompana el desplazamiento del usuario en WebXR
    // Posicionado 1.15m a la izquierda para NO obstruir la vision frontal del Bocho:
    // Mientras el auto avanza o cambiamos de vista, el panel viaja suavemente a nuestra izquierda
    // (`x = -1.15m`, ligeramente abajo `y = -0.05m`, y a `z = -2.1m` de distancia cómoda de lectura).
    const rig = cameraRigRef?.current;
    if (menuGroupRef.current) {
      if (rig) {
        tempOffset.current.set(-1.15, -0.05, -2.1);
        // Rotamos el desplazamiento con la orientación actual del rig.
        tempOffset.current.applyQuaternion(rig.quaternion);
        // Calculamos la posición mundial final del panel y la aplicamos.
        tempMenuPos.current.copy(rig.position).add(tempOffset.current);
        menuGroupRef.current.position.copy(tempMenuPos.current);
        // Orientamos la cara frontal del panel hacia el rig manteniendo el panel erguido (eje Y plano).
        menuGroupRef.current.lookAt(rig.position.x, tempMenuPos.current.y, rig.position.z);
      }
    }

    // 3. Evaluar colision del apuntador con los botones:
    // Recolectamos las mallas 3D de todos los botones actualmente visibles y registrados.
    const meshes = Array.from(buttonsRegistry.current.values()).map((v) => v.mesh);
    // Comprobamos contra cuáles choca el rayo de la mirada.
    const intersects = raycaster.current.intersectObjects(meshes, false);

    if (intersects.length > 0) {
      // Tomamos el primer impacto (`intersects[0]`), que es el botón más cercano a los ojos.
      const hitMesh = intersects[0].object;
      let foundId = null;

      // Recorremos el registro para averiguar el `id` correspondiente a esa malla.
      for (const [id, val] of buttonsRegistry.current.entries()) {
        if (val.mesh === hitMesh) {
          foundId = id;
          break;
        }
      }

      if (foundId) {
        // Si acabamos de posar la mirada sobre un botón NUEVO (distinto al del frame anterior):
        if (lastHoveredRef.current !== foundId) {
          SoundFX.playHover();           // Sonidito sutil de "hover" al tocar el botón
          lastHoveredRef.current = foundId;
          setHoveredId(foundId);         // Actualizamos React para iluminar el botón y la mira
          fuseTimer.current = 0;         // Reiniciamos el contador de mirada desde cero
        }

        // Incrementar temporizador de mirada (1.2 segundos para activar automaticamente):
        // Sumamos `delta` (tiempo real del último frame) y calculamos el porcentaje [0.0 .. 1.0].
        fuseTimer.current += delta;
        const progress = Math.min(1.0, fuseTimer.current / 1.2);
        setFuseProgress(progress);

        // Escalamos el disco cian dentro de la retícula en X y Y según `progress`
        // para que el visitante vea claramente cuánto falta para que se active el botón.
        if (progressMeshRef.current) {
          progressMeshRef.current.scale.set(progress, progress, 1);
        }

        // Gaze fuse completado: disparar accion automáticamente al llegar a 1.2 segundos.
        if (fuseTimer.current >= 1.2) {
          const item = buttonsRegistry.current.get(foundId);
          if (item && item.onClick) {
            SoundFX.playClick();
            item.onClick();
          }
          // Reseteamos el temporizador y el anillo visual para preparar una nueva interacción.
          fuseTimer.current = 0;
          setFuseProgress(0);
          if (progressMeshRef.current) {
            progressMeshRef.current.scale.set(0, 0, 1);
          }
        }
        // Salimos temprano del frame porque ya manejamos el estado "apuntando a un botón".
        return;
      }
    }

    // Si el apuntador sale de cualquier boton (el rayo ya no toca ninguno) y antes sí tocaba uno,
    // limpiamos todo el estado de hover y regresamos la retícula a su apariencia en reposo.
    if (lastHoveredRef.current !== null) {
      lastHoveredRef.current = null;
      setHoveredId(null);
      fuseTimer.current = 0;
      setFuseProgress(0);
      if (progressMeshRef.current) {
        progressMeshRef.current.scale.set(0, 0, 1);
      }
    }
  });

  // ============================================================================
  // RENDERIZADO 3D (JSX DE REACT THREE FIBER)
  // ============================================================================
  // Usamos un Fragmento de React (`<>...</>`) para devolver dos árboles 3D hermanos:
  //   1. La retícula (mira), inyectada dentro de `camera` usando `createPortal`.
  //   2. El grupo flotante del menú (`menuGroupRef`), colocado en el mundo 3D junto al usuario.
  return (
    <>
      {/* ==================================================== */}
      {/* RETICULA / APUNTADOR VR 100% FIJO EN LA CAMARA       */}
      {/* ==================================================== */}
      {/* ¿Qué hace `createPortal(jsx3D, camera)` aquí?
          En lugar de dejar este `<group>` quieto en la escena, lo "monta" como hijo directo
          de la cámara 3D. Así, a donde sea que gires la cabeza con el visor, la mira viaja
          pegada exactamente 1.2 metros delante de tus ojos (`position={[0, 0, -1.2]}`).
          `renderOrder={9999}` garantiza que Three.js la dibuje AL FINAL, encima de todo lo demás. */}
      {camera && createPortal(
        <group position={[0, 0, -1.2]} renderOrder={9999}>
          {/* 1) Punto central sólido blanco: marca con precisión el píxel exacto por donde sale el Raycaster.
              - `circleGeometry args={[0.007, 24]}`: disco de radio 7 mm construido con 24 segmentos.
              - `meshBasicMaterial`: material autoiluminado (no depende de luces ni sombras de la escena).
              - `depthTest={false}` y `depthWrite={false}`: desactivan el Z-buffer para que la mira
                NUNCA sea tapada por paredes, el auto ni el propio panel.
              - `side={THREE.DoubleSide}`: visible por ambas caras.
              - `toneMapped={false}`: conserva su blanco puro sin oscurecerse por el tone mapping HDR. */}
          {/* Punto central solido para maxima precision del apuntador */}
          <mesh renderOrder={9999}>
            <circleGeometry args={[0.007, 24]} />
            <meshBasicMaterial
              color="#ffffff"
              transparent
              opacity={0.95}
              depthTest={false}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>

          {/* 2) Anillo de contraste exterior negro semitransparente (`opacity={0.5}`):
              Actúa como sombra/halo detrás del anillo blanco (`z = -0.001` y `renderOrder={9998}`)
              para que la retícula siga siendo 100% legible incluso cuando miras al cielo brillante de día.
              `ringGeometry args={[0.015, 0.026, 32]}`: aro hueco con radio interior 1.5 cm y exterior 2.6 cm. */}
          {/* Anillo de contraste exterior oscuro para que resalte en cielos brillantes */}
          <mesh position={[0, 0, -0.001]} renderOrder={9998}>
            <ringGeometry args={[0.015, 0.026, 32]} />
            <meshBasicMaterial
              color="#000000"
              transparent
              opacity={0.5}
              depthTest={false}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>

          {/* 3) Anillo interactivo principal:
              Cambia dinámicamente de color blanco (`#ffffff`) a azul cian brillante (`#38bdf8`)
              y sube su opacidad a `1.0` en cuanto `hoveredId` detecta que estás mirando un botón. */}
          {/* Anillo interactivo brillante que resalta en cian al apuntar a un boton */}
          <mesh renderOrder={9999}>
            <ringGeometry args={[0.016, 0.024, 32]} />
            <meshBasicMaterial
              color={hoveredId ? '#38bdf8' : '#ffffff'}
              transparent
              opacity={hoveredId ? 1.0 : 0.75}
              depthTest={false}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>

          {/* 4) Disco interior de progreso del Gaze Fuse (activación por mirada):
              Empieza invisible con `scale={[0, 0, 1]}`. Dentro de `useFrame`, su ref `progressMeshRef`
              lo va agrandando suavemente hasta `scale={[1, 1, 1]}` (radio 1.6 cm) a lo largo de 1.2 s. */}
          {/* Disco interior de progreso de mirada (se expande al mirar) */}
          <mesh ref={progressMeshRef} scale={[0, 0, 1]} renderOrder={9999}>
            <circleGeometry args={[0.016, 32]} />
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={0.85}
              depthTest={false}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>
        </group>,
        camera
      )}

      {/* ==================================================== */}
      {/* PANEL FLOTANTE EN ESPACIO 3D                         */}
      {/* ==================================================== */}
      {/* Este `<group ref={menuGroupRef}>` es el contenedor maestro cuya posición y rotación
          controlamos desde `recenterMenu()` y `useFrame()`. Dentro muestra UNA de tres vistas
          mutuamente excluyentes según el estado (`minimized` y `showBookPanel`). */}
      <group ref={menuGroupRef}>
        {/* VISTA 1: MODO MINIMIZADO ("Modo Libre")
            Cuando el usuario oculta el menú grande para ver el paisaje despejado, dejamos solo
            este botón flotando más abajo (`y = -0.80`) para poder reabrir los controles cuando quiera. */}
        {/* BOTON MINIMIZADO FLOTANTE ABAJO CUANDO EL MENU ESTA OCULTO */}
        {minimized && (
          <group position={[0, -0.80, 0]}>
            {/* Al activarlo, `setMinimized(false)` vuelve a mostrar el panel completo. */}
            <VRButton3D
              id="btn-reopen-menu"
              position={[0, 0, 0]}
              width={1.20}
              height={0.22}
              label="Mostrar Botones / Menú"
              iconName="sun"
              variant="solar"
              onClick={() => setMinimized(false)}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
          </group>
        )}

        {/* VISTA 2: SUB-PANEL DEL CATÁLOGO DE LIBROS WIXÁRIKA
            Si el menú no está minimizado y el usuario pulsó "Catálogo de Libros Wixárika",
            reemplazamos el panel principal por `WixarikaVRBookPanel`, compartiéndole el mismo
            sistema de Raycaster (`registerButton` / `unregisterButton`), `hoveredId` y `fuseProgress`. */}
        {/* MODULO CATÁLOGO DE LIBROS WIXÁRIKA (Para Eddie y Luis Carlos) */}
        {!minimized && showBookPanel && (
          <group position={[0, 0, 0]}>
            <WixarikaVRBookPanel
              onClose={() => setShowBookPanel(false)}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
          </group>
        )}

        {/* VISTA 3: PANEL PRINCIPAL COMPLETO DE CONTROLES DEL ESCENARIO
            Solo se renderiza cuando NO está minimizado y NO está abierto el catálogo de libros.
            Todas las coordenadas [x, y, z] de aquí dentro son locales al centro del panel (0, 0, 0):
            - X negativo = izquierda, X positivo = derecha.
            - Y positivo = arriba, Y negativo = abajo.
            - Z ligeramente negativo (-0.015, -0.01, -0.005) = capas de fondo apiladas atrás
              para evitar *Z-fighting* (parpadeo entre dos planos en la misma profundidad). */}
        {/* PANEL PRINCIPAL COMPLETO CON IDENTIDAD WIXÁRIKA */}
        {!minimized && !showBookPanel && (
          <group position={[0, 0, 0]}>
            {/* Capa de fondo 1 (más atrás, z = -0.015): Marco exterior dorado ámbar resplandeciente.
                Es ligeramente más grande (1.88m x 2.15m) que la placa negra para sobresalir como borde. */}
            {/* 1. Marco exterior resplandeciente */}
            <mesh position={[0, 0, -0.015]}>
              <planeGeometry args={[1.88, 2.15]} />
              <meshBasicMaterial color="#f59e0b" transparent opacity={0.65} />
            </mesh>

            {/* Capa de fondo 2 (z = -0.01): Placa base color obsidiana muy oscura (`#070a14`, opacidad 96%).
                Ofrece altísimo contraste (estándar de accesibilidad WCAG AAA) para que visitantes de
                cualquier edad lean los botones sin fatiga visual en Realidad Virtual. */}
            {/* 2. Placa base de Obsidiana Sagrada translúcida (WCAG AAA) */}
            <mesh position={[0, 0, -0.01]}>
              <planeGeometry args={[1.84, 2.11]} />
              <meshBasicMaterial color="#070a14" transparent opacity={0.96} />
            </mesh>

            {/* Capa de fondo 3 (z = -0.005): Franja horizontal decorativa turquesa en la parte superior
                (`y = 1.01`) inspirada en los tejidos de chaquira Wixárika. */}
            {/* 3. Cenefa superior decorativa de Chaquira */}
            <mesh position={[0, 1.01, -0.005]}>
              <planeGeometry args={[1.76, 0.03]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.9} />
            </mesh>

            {/* Decoración superior: Tres símbolos ceremoniales `TsikuriDiamond` (Ojo de Dios Wixárika).
                Uno grande (`size={0.16}`) coronando el centro arriba (`y = 1.08`) y dos pequeños
                (`size={0.08}`) simétricos en las esquinas izquierda (`x = -0.82`) y derecha (`x = 0.82`). */}
            {/* 4. Cresta Sagrada Tsikuri (Ojo de Dios) en el encabezado */}
            <TsikuriDiamond
              size={0.16}
              position={[0, 1.08, 0.01]}
              colors={['#f59e0b', '#ef4444', '#38bdf8', '#ffffff']}
            />
            <TsikuriDiamond
              size={0.08}
              position={[-0.82, 0.96, 0.01]}
              colors={['#f59e0b', '#38bdf8', '#ffffff', '#ef4444']}
            />
            <TsikuriDiamond
              size={0.08}
              position={[0.82, 0.96, 0.01]}
              colors={['#f59e0b', '#38bdf8', '#ffffff', '#ef4444']}
            />

            {/* Título principal del panel en amarillo dorado con borde oscuro (`outlineWidth={0.002}`)
                centrado horizontalmente (`anchorX="center"`) a z = +0.01 para flotar delante del fondo. */}
            {/* 5. Encabezado Monumental */}
            <Text position={[0, 0.91, 0.01]} fontSize={0.075} color="#fde047" anchorX="center" outlineWidth={0.002} outlineColor="#040711">
              CONTROL DE ESCENARIO VR
            </Text>
            {/* Subtítulo institucional en azul cielo justo debajo del título principal (`y = 0.83`). */}
            <Text position={[0, 0.83, 0.01]} fontSize={0.042} color="#38bdf8" anchorX="center">
              Museo Wixárika • Biblioteca Solón Argüello
            </Text>

            {/* --- SECCIÓN BIBLIOTECA: ACCESO AL CATÁLOGO DE LIBROS ---
                Etiqueta alineada a la izquierda (`anchorX="left"`, `x = -0.78`) seguida de un botón
                ancho (`width={1.60}`) que activa `showBookPanel = true` para abrir la vista del catálogo. */}
            {/* SECCION LIBROS: BIBLIOTECA SOLÓN ARGÜELLO (Módulo Reutilizable) */}
            <Text position={[-0.78, 0.72, 0.01]} fontSize={0.038} color="#fde047" anchorX="left">
              FONDO BIBLIOTECA SOLÓN ARGÜELLO
            </Text>
            <VRButton3D
              id="btn-open-books"
              position={[0, 0.60, 0]}
              width={1.60}
              height={0.16}
              label="Catálogo de Libros Wixárika"
              iconName="book-open"
              variant="solar"
              onClick={() => setShowBookPanel(true)}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />

            {/* --- SECCIÓN 1: MODO SEGUIMIENTO DE CÁMARA ---
                Permite encender/apagar el seguimiento automático del Bocho y elegir el ángulo. */}
            {/* SECCION 1: MODO SEGUIMIENTO */}
            <Text position={[-0.78, 0.46, 0.01]} fontSize={0.038} color="#94a3b8" anchorX="left">
              MODO SEGUIMIENTO
            </Text>
            {/* Botón interruptor principal: cambia texto y color (`water` vs `obsidian`) según `followActive`. */}
            <VRButton3D
              id="btn-toggle-follow"
              position={[0, 0.35, 0]}
              width={1.60}
              height={0.15}
              label={followActive ? 'Seguimiento: ACTIVO' : 'Seguir Auto en Marcha'}
              icon="◈"
              active={followActive}
              variant={followActive ? 'water' : 'obsidian'}
              onClick={() => setFollowActive(!followActive)}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />

            {/* Fila de 3 sub-botones en `y = 0.19` (izquierda `-0.54`, centro `0`, derecha `+0.54`,
                cada uno de ancho `0.49m`). Al elegir cualquier ángulo, activa automáticamente el
                seguimiento (`setFollowActive(true)`) y selecciona el tipo de cámara correspondiente.
                Llevan `showDiamonds={false}` para que el texto quepa holgado en botones compactos. */}
            {/* Sub-botones de tipo de seguimiento */}
            {/* Opción 1: Cámara de persecución detrás del Bocho (`chase`). */}
            <VRButton3D
              id="btn-cam-chase"
              position={[-0.54, 0.19, 0]}
              width={0.49}
              height={0.13}
              label="Atrás"
              active={followActive && followType === 'chase'}
              variant={followActive && followType === 'chase' ? 'water' : 'obsidian'}
              onClick={() => {
                setFollowActive(true);
                setFollowType('chase');
              }}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Opción 2: Cámara lateral viajando en paralelo al costado del auto (`side`). */}
            <VRButton3D
              id="btn-cam-side"
              position={[0, 0.19, 0]}
              width={0.49}
              height={0.13}
              label="Lateral"
              active={followActive && followType === 'side'}
              variant={followActive && followType === 'side' ? 'water' : 'obsidian'}
              onClick={() => {
                setFollowActive(true);
                setFollowType('side');
              }}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Opción 3: Cámara montada sobre el techo del vehículo (`roof`). */}
            <VRButton3D
              id="btn-cam-roof"
              position={[0.54, 0.19, 0]}
              width={0.49}
              height={0.13}
              label="Techo"
              active={followActive && followType === 'roof'}
              variant={followActive && followType === 'roof' ? 'water' : 'obsidian'}
              onClick={() => {
                setFollowActive(true);
                setFollowType('roof');
              }}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            {/* --- SECCIÓN 2: CONTROL DEL RECORRIDO DEL AUTO (BOCHO) ---
                Controles tipo reproductor multimedia (Pausar/Reanudar, Reiniciar y velocidad)
                colocados en dos filas horizontales a `y = -0.04` y `y = -0.19`. */}
            {/* SECCION 2: CONTROL DEL AUTO */}
            <Text position={[-0.78, 0.07, 0.01]} fontSize={0.038} color="#94a3b8" anchorX="left">
              RECORRIDO DEL AUTO
            </Text>
            {/* Botón izquierdo (`x = -0.42`): alterna `isPlaying` entre pausado y en marcha,
                cambiando dinámicamente etiqueta, ícono (`⏸` / `▶`) y color (`water` / `solar`). */}
            <VRButton3D
              id="btn-play-pause"
              position={[-0.42, -0.04, 0]}
              width={0.76}
              height={0.14}
              label={isPlaying ? 'Pausar' : 'Reanudar'}
              icon={isPlaying ? '⏸' : '▶'}
              active={isPlaying}
              variant={isPlaying ? 'water' : 'solar'}
              onClick={() => setIsPlaying(!isPlaying)}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Botón derecho (`x = +0.42`): llama a `onRestart` para regresar el Bocho al inicio de la ruta. */}
            <VRButton3D
              id="btn-restart"
              position={[0.42, -0.04, 0]}
              width={0.76}
              height={0.14}
              label="Reiniciar"
              icon="↺"
              variant="hikuri"
              onClick={onRestart}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            {/* Fila de selector de velocidad (`y = -0.19`):
                El botón cuyo valor coincida con `speed` se resalta con la variante dorada `'solar'`. */}
            {/* Selector de velocidad */}
            {/* Velocidad normal 1.0x */}
            <VRButton3D
              id="btn-spd-1"
              position={[-0.54, -0.19, 0]}
              width={0.49}
              height={0.12}
              label="1.0x"
              active={speed === 1.0}
              variant={speed === 1.0 ? 'solar' : 'obsidian'}
              onClick={() => setSpeed(1.0)}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Velocidad rápida 2.0x */}
            <VRButton3D
              id="btn-spd-2"
              position={[0, -0.19, 0]}
              width={0.49}
              height={0.12}
              label="2.0x"
              active={speed === 2.0}
              variant={speed === 2.0 ? 'solar' : 'obsidian'}
              onClick={() => setSpeed(2.0)}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Velocidad lenta / cámara lenta 0.5x (ideal para observar detalles con calma) */}
            <VRButton3D
              id="btn-spd-05"
              position={[0.54, -0.19, 0]}
              width={0.49}
              height={0.12}
              label="0.5x"
              active={speed === 0.5}
              variant={speed === 0.5 ? 'solar' : 'obsidian'}
              onClick={() => setSpeed(0.5)}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            {/* --- SECCIÓN 3: PUNTOS DE VISTA FIJOS (TELETRANSPORTE DE CÁMARA) ---
                Al elegir cualquiera de estos 3 miradores fijos (`y = -0.40`), desactivamos el
                seguimiento del auto (`setFollowActive(false)`) y fijamos `fixedView`.
                Se resaltan con la variante `'kauyumari'` (índigo/venado azul) solo si el seguimiento está apagado. */}
            {/* SECCION 3: PUNTOS DE VISTA FIJOS */}
            <Text position={[-0.78, -0.30, 0.01]} fontSize={0.038} color="#94a3b8" anchorX="left">
              PUNTOS DE VISTA FIJOS
            </Text>
            {/* Mirador 1: Punto de salida del recorrido (`origin`). */}
            <VRButton3D
              id="btn-view-origin"
              position={[-0.54, -0.40, 0]}
              width={0.49}
              height={0.12}
              label="Salida"
              active={!followActive && fixedView === 'origin'}
              variant={!followActive && fixedView === 'origin' ? 'kauyumari' : 'obsidian'}
              onClick={() => {
                setFollowActive(false);
                setFixedView('origin');
              }}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Mirador 2: Desde la acera/centro observando pasar el Bocho (`center`). */}
            <VRButton3D
              id="btn-view-center"
              position={[0, -0.40, 0]}
              width={0.49}
              height={0.12}
              label="Acera"
              active={!followActive && fixedView === 'center'}
              variant={!followActive && fixedView === 'center' ? 'kauyumari' : 'obsidian'}
              onClick={() => {
                setFollowActive(false);
                setFixedView('center');
              }}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Mirador 3: Vista panorámica aérea desde las alturas (`aerial`). */}
            <VRButton3D
              id="btn-view-aerial"
              position={[0.54, -0.40, 0]}
              width={0.49}
              height={0.12}
              label="Aérea"
              active={!followActive && fixedView === 'aerial'}
              variant={!followActive && fixedView === 'aerial' ? 'kauyumari' : 'obsidian'}
              onClick={() => {
                setFollowActive(false);
                setFixedView('aerial');
              }}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            {/* --- SECCIÓN 4: ILUMINACIÓN SAGRADA (AMBIENTE Y CICLO DEL DÍA) ---
                Permite cambiar la atmósfera del cielo y las luces de `Scene.jsx` en tiempo real (`y = -0.61`). */}
            {/* SECCION 4: ILUMINACION */}
            <Text position={[-0.78, -0.51, 0.01]} fontSize={0.038} color="#94a3b8" anchorX="left">
              ILUMINACIÓN SAGRADA
            </Text>
            {/* Ambiente Día (`day`): luz solar brillante, variante dorada `'solar'`. */}
            <VRButton3D
              id="btn-light-day"
              position={[-0.54, -0.61, 0]}
              width={0.49}
              height={0.12}
              label="Día"
              iconName="sun"
              active={lightMode === 'day'}
              variant={lightMode === 'day' ? 'solar' : 'obsidian'}
              onClick={() => setLightMode('day')}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Ambiente Atardecer (`sunset`): tonos cálidos rojizos, variante `'danger'`. */}
            <VRButton3D
              id="btn-light-sunset"
              position={[0, -0.61, 0]}
              width={0.49}
              height={0.12}
              label="Tarde"
              iconName="sun"
              active={lightMode === 'sunset'}
              variant={lightMode === 'sunset' ? 'danger' : 'obsidian'}
              onClick={() => setLightMode('sunset')}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            {/* Ambiente Nocturno (`night`): cielo estrellado e iluminación mágica, variante `'kauyumari'`. */}
            <VRButton3D
              id="btn-light-night"
              position={[0.54, -0.61, 0]}
              width={0.49}
              height={0.12}
              label="Noche"
              iconName="sparkles"
              active={lightMode === 'night'}
              variant={lightMode === 'night' ? 'kauyumari' : 'obsidian'}
              onClick={() => setLightMode('night')}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            {/* --- BOTÓN INFERIOR: OCULTAR MENÚ ("MODO LIBRE") ---
                Situado al pie del panel (`y = -0.78`) en tono `'danger'` con ícono `eye-off`.
                Al activarlo cambia `minimized` a `true`, colapsando todo este tablero al botón
                pequeño inferior para disfrutar la experiencia VR con el campo de visión despejado. */}
            {/* BOTON OCULTAR MENU / BOTONES (ABAJO) */}
            <VRButton3D
              id="btn-hide-menu"
              position={[0, -0.78, 0]}
              width={1.60}
              height={0.14}
              label="Ocultar Botones / Menú (Modo Libre)"
              iconName="eye-off"
              variant="danger"
              onClick={() => setMinimized(true)}
              onRegister={registerButton}
              onUnregister={unregisterButton}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
          </group>
        )}
      </group>
    </>
  );
}
