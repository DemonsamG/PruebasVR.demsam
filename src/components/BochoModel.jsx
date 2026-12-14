/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Cargando un Modelo 3D Animado con Draco en React Three Fiber
 * Archivo: src/components/BochoModel.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! En este archivo vamos a ver cómo cargar,
 * posicionar y controlar un modelo 3D animado en formato `.glb` dentro de
 * React Three Fiber (la librería que conecta React con Three.js).
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * - Carga la escena 3D del vehículo "Bocho" y su entorno (`./bocho_optimized.glb`),
 *   comprimido con Draco para pesar solo 8.84 MB y abrir rápido en el navegador y visores VR.
 * - Ubica el modelo en las coordenadas calibradas del mundo virtual y busca un nodo
 *   interno llamado `'cubo'` para pasárselo a la cámara de seguimiento (`FollowCamera`).
 * - Controla la animación del recorrido: reproducción en bucle infinito, pausa/play,
 *   velocidad (`timeScale`) y reinicio completo al presionar el botón Reiniciar.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. `useRef` en React: cómo guardar una referencia directa a un objeto 3D sin provocar
 *    re-renderizados innecesarios.
 * 2. `useGLTF` y `useGLTF.preload` de `@react-three/drei`: carga eficiente de modelos
 *    GLB/GLTF con soporte de descompresión Draco y precarga anticipada.
 * 3. `useAnimations`: cómo enlazar los clips de animación del archivo 3D con Three.js
 *    AnimationMixer y controlar `play()`, `reset()`, `paused`, `timeScale` y `setLoop`.
 * 4. `<primitive object={scene} />`: cómo insertar una escena entera de Three.js ya
 *    construida dentro del árbol JSX de React Three Fiber.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lo renderiza `src/components/Scene.jsx` dentro del `<Canvas>` 3D.
 * - Recibe props de control (`isPlaying`, `speed`, `restartKey`) que vienen de la interfaz
 *   o del menú VR (`VRMenu3D.jsx`).
 * - Entrega la referencia del coche (`carObj`) mediante el callback `onCarRef` para que
 *   `FollowCamera.jsx` y `VRDeviceOrientation.jsx` puedan seguir al vehículo en movimiento.
 * ============================================================================
 */

// Importamos React y dos hooks fundamentales:
// - useEffect: ejecuta efectos secundarios (como configurar la escena o controlar animaciones)
//   cuando el componente se monta o cuando cambian sus dependencias.
// - useRef: crea una "caja" mutable (.current) que apunta al objeto 3D real en Three.js.
import React, { useEffect, useRef } from 'react';

// Importamos dos hooks de @react-three/drei (la caja de herramientas oficial para R3F):
// - useGLTF: descarga, parsea y cachea modelos 3D en formato .gltf / .glb.
// - useAnimations: toma las animaciones del modelo y las conecta con un objeto/grupo 3D.
import { useGLTF, useAnimations } from '@react-three/drei';

// Importamos toda la librería Three.js bajo el alias THREE para usar constantes como THREE.LoopRepeat.
import * as THREE from 'three';

// Definimos y exportamos el componente funcional BochoModel.
// Recibe props desestructuradas con valores por defecto:
// - isPlaying = true: indica si la animación del recorrido está corriendo o en pausa.
// - speed = 1.0: multiplicador de velocidad de la animación (1.0 = velocidad normal).
// - onCarRef: función callback para entregar al padre el nodo 3D del coche ('cubo').
// - restartKey: contador o bandera que, cada vez que cambia, reinicia la animación desde el inicio.
export function BochoModel({ isPlaying = true, speed = 1.0, onCarRef, restartKey }) {
  // Creamos una referencia (ref) que luego enlazaremos al <primitive> para que
  // useAnimations sepa sobre qué raíz del grafo 3D aplicar las animaciones.
  const group = useRef();

  // Carga del modelo optimizado de 8.84 MB con Draco.
  // El segundo parámetro `true` activa el decodificador Draco de drei automáticamente.
  // Extraemos:
  // - scene: el árbol completo de mallas (meshes), materiales y nodos del archivo .glb.
  // - animations: arreglo de AnimationClips exportados desde Blender/editor 3D.
  const { scene, animations } = useGLTF('./bocho_optimized.glb', true);

  // Enlazamos los clips de `animations` a nuestra referencia `group`.
  // Nos devuelve `actions`, un diccionario { [nombreDeAnimacion]: AnimationAction }
  // listo para reproducir, pausar, acelerar o reiniciar cada animación.
  const { actions } = useAnimations(animations, group);

  // EFECTO 1: Posicionamiento inicial del mundo y búsqueda del nodo del vehículo.
  // Se ejecuta cuando `scene` ya está disponible o si cambia el callback `onCarRef`.
  useEffect(() => {
    // Verificamos que la escena 3D realmente haya terminado de cargarse.
    if (scene) {
      // Posicion calibrada en el mundo del proyecto (-28078.79).
      // En Three.js las posiciones usan coordenadas [x, y, z]:
      // aquí movemos el escenario en el eje X a -28078.79, dejando Y=0 y Z=0
      // para alinear el origen del modelo exportado con la cámara del proyecto.
      scene.position.set(-28078.79, 0, 0);

      // Localizar el nodo 'cubo' para el seguimiento de la camara.
      // `getObjectByName` recorre toda la jerarquía 3D buscando el objeto llamado exactamente 'cubo'.
      const carObj = scene.getObjectByName('cubo');

      // Si encontramos el objeto y el componente padre nos pasó la función `onCarRef`,
      // se lo notificamos para que FollowCamera pueda leer su posición en cada fotograma.
      if (carObj && onCarRef) {
        onCarRef(carObj);
      }
    }
  }, [scene, onCarRef]);

  // EFECTO 2: Manejo de la animacion del recorrido (cuboAction.001).
  // Se ejecuta en cuanto `actions` está listo tras cargar el modelo.
  useEffect(() => {
    // Buscamos la acción principal llamada 'cuboAction.001'; si por algún motivo
    // cambiara de nombre en otro export, usamos como respaldo la primera acción disponible.
    const action = actions['cuboAction.001'] || Object.values(actions)[0];

    // Si existe una acción válida, configuramos su comportamiento y la arrancamos:
    if (action) {
      // Configuramos repetición infinita (LoopRepeat con repeticiones = Infinity)
      // para que el recorrido vuelva a empezar sin detenerse jamás.
      action.setLoop(THREE.LoopRepeat, Infinity);
      // Evitamos que se quede "congelada" en el último fotograma al terminar un ciclo.
      action.clampWhenFinished = false;
      // Iniciamos la reproducción de la animación.
      action.play();
    }
  }, [actions]);

  // EFECTO 3: Reiniciar el recorrido al pulsar el boton Reiniciar.
  // Cada vez que el usuario pulsa "Reiniciar", `restartKey` cambia y dispara este efecto.
  useEffect(() => {
    // Solo reiniciamos si `restartKey` tiene un valor truthy (por ejemplo, > 0).
    if (restartKey) {
      // Obtenemos de nuevo la acción del recorrido (o la primera disponible como respaldo).
      const action = actions['cuboAction.001'] || Object.values(actions)[0];
      if (action) {
        // `reset()` devuelve el tiempo de la animación a 0 y limpia su estado;
        // encadenar `.play()` garantiza que arranque inmediatamente desde el principio.
        action.reset().play();
      }
    }
  }, [restartKey, actions]);

  // EFECTO 4: Sincronizar estado de pausa/reproducción y velocidad en tiempo real.
  // Se ejecuta cada vez que el usuario pausa/reanuda (`isPlaying`) o cambia la velocidad (`speed`).
  useEffect(() => {
    // Recuperamos la acción activa del recorrido.
    const action = actions['cuboAction.001'] || Object.values(actions)[0];
    if (action) {
      // Si `isPlaying` es false, `paused` pasa a true (congela la animación en su frame actual).
      // Si `isPlaying` es true, `paused` pasa a false (continúa donde se quedó).
      action.paused = !isPlaying;
      // `timeScale` escala la velocidad de reproducción: 0.5 es cámara lenta, 1.0 normal, 2.0 el doble.
      action.timeScale = speed;
    }
  }, [isPlaying, speed, actions]);

  // Renderizamos la escena cargada directamente dentro del grafo 3D de React Three Fiber.
  // - `<primitive>`: etiqueta especial de R3F que envuelve un objeto nativo de Three.js.
  // - `ref={group}`: conecta el objeto con el hook `useAnimations`.
  // - `object={scene}`: le indica qué instancia de Three.js dibujar.
  // - `dispose={null}`: evita que R3F destruya la geometría/texturas en caché al desmontar,
  //   útil cuando el modelo está cacheado por `useGLTF`.
  return <primitive ref={group} object={scene} dispose={null} />;
}

// Precarga anticipada del archivo GLB apenas se importa este módulo JavaScript.
// Así el navegador empieza a descargar el modelo de 8.84 MB antes incluso de que
// <BochoModel /> se monte en pantalla, reduciendo el tiempo de espera del visitante.
useGLTF.preload('./bocho_optimized.glb', true);
