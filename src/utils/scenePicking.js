/* ============================================================================
 * 🎬 EPISODIO: Raycasting en Three.js — ¿Qué objeto 3D está tocando tu clic?
 * Archivo: src/utils/scenePicking.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Bienvenidos a uno de los temas más divertidos de los gráficos 3D: el
 * "picking" o selección de objetos mediante Raycasting!
 *
 * Imagina que tienes un puntero láser invisible que sale desde la cámara hacia
 * el punto exacto de la pantalla donde hiciste clic. En Three.js ese láser se
 * llama `Raycaster`, y nos dice con qué objetos 3D chocó en el espacio virtual.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * En el Museo Virtual Wixárika hay paneles, obras y botones 3D que a veces se
 * muestran y a veces se ocultan (por ejemplo, fichas cerradas o submenús).
 * Además, en la Experiencia 2D el visitante puede mover el cursor libremente
 * por la pantalla y hacer clic sobre un botón 3D o arrastrar para girar la
 * cámara. Este módulo resuelve dos preguntas clave:
 * 1. `isVisibleInHierarchy(object)`: ¿Un objeto 3D es realmente visible, o
 *    alguno de sus grupos padres está oculto (`visible === false`)?
 * 2. `pointerHitsInteractiveObject(...)`: ¿El píxel donde hizo clic el usuario
 *    golpea algún objeto 3D interactivo visible? (Si golpea un botón, hacemos
 *    clic en el botón en lugar de capturar el mouse con Pointer Lock).
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - Grafo de escena (Scene Graph) en Three.js: los objetos 3D viven en un árbol
 *   padre -> hijo (`object.parent`). Si un padre está oculto, todos sus hijos
 *   son invisibles aunque su propio `.visible` diga `true`.
 * - Coordenadas Normalizadas de Dispositivo (NDC, Normalized Device Coordinates):
 *   cómo convertir píxeles de pantalla `(clientX, clientY)` al rango `[-1, 1]`
 *   que exige Three.js (`X`: izquierda -1 a derecha +1; `Y`: abajo -1 a arriba +1).
 * - `THREE.Raycaster` y `THREE.Vector2`: lanzar un rayo desde la cámara y
 *   comprobar intersecciones recursivas contra una lista de objetos 3D.
 * - `camera.updateWorldMatrix(true, false)`: asegurar que la matriz de posición
 *   y rotación mundial de la cámara esté al día antes de lanzar el rayo.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - `isVisibleInHierarchy` se usa aquí mismo y también se importa en
 *   `src/components/GazeReticle.jsx` (la retícula de mirada en VR/2D) para
 *   ignorar paneles ocultos cuando el visitante mira alrededor.
 * - `pointerHitsInteractiveObject` se importa en
 *   `src/components/PointerLockLook.jsx` para distinguir si un clic en el
 *   canvas iba dirigido a un elemento interactivo o a activar el giro libre.
 * ============================================================================
 */

// Importamos de Three.js solo las dos clases que necesitamos (tree-shaking friendly):
// - `Raycaster`: el "láser invisible" que detecta colisiones de un rayo con mallas 3D.
// - `Vector2`: un punto 2D `(x, y)` que usaremos para la posición normalizada del cursor.
import { Raycaster, Vector2 } from 'three';

/**
 * Comprueba si un objeto 3D de Three.js es realmente visible en pantalla.
 *
 * ¿Por qué no basta con mirar `object.visible`?
 * Porque en Three.js los objetos se agrupan dentro de `<group>` padres. Si un
 * `<group visible={false}>` contiene una malla cuya propiedad propia sigue
 * siendo `visible === true`, la malla NO se dibuja en pantalla, pero el
 * Raycaster de Three.js igual podría detectarla si no subimos por toda su
 * cadena de ancestros.
 */
export function isVisibleInHierarchy(object) {
  // Recorremos el árbol hacia arriba: empezamos en `object`, luego pasamos a
  // `node.parent`, luego al padre del padre, hasta llegar a `null` (la raíz).
  for (let node = object; node; node = node.parent) {
    // Si cualquier nodo en la cadena está oculto explícitamente (`false`),
    // entonces el objeto completo está oculto y devolvemos `false` de inmediato.
    if (node.visible === false) return false;
  }
  // Si llegamos hasta la raíz sin encontrar ningún ancestro oculto, es visible.
  return true;
}

// Con el cursor libre se comprueba el píxel pulsado, que puede estar lejos del punto central.
/**
 * Determina si el clic del puntero (`event`) sobre el `<canvas>` 3D golpea al
 * menos un objeto visible dentro del arreglo `objects`.
 *
 * @param {MouseEvent|PointerEvent} event - Evento de clic con coordenadas `clientX`/`clientY`.
 * @param {HTMLCanvasElement} canvas - Elemento `<canvas>` donde Three.js renderiza la escena.
 * @param {THREE.Camera} camera - Cámara activa desde la cual se proyecta el rayo.
 * @param {THREE.Object3D[]} objects - Lista de objetos (o grupos) interactivos a comprobar.
 * @returns {boolean} `true` si el rayo toca algún objeto interactivo visible.
 */
export function pointerHitsInteractiveObject(event, canvas, camera, objects) {
  // Obtenemos la posición (`left`, `top`) y el tamaño (`width`, `height`) actuales
  // del `<canvas>` dentro de la ventana del navegador, en píxeles CSS.
  const { left, top, width, height } = canvas.getBoundingClientRect();

  // Protección contra división por cero: si el canvas todavía no tiene tamaño
  // visible (ancho o alto igual a 0), es imposible que el clic toque algo.
  if (!width || !height) return false;

  // Convertimos las coordenadas del clic en píxeles a Coordenadas Normalizadas
  // de Dispositivo (NDC), que van de -1 a +1 en ambos ejes:
  // - Eje X: `(clientX - left) / width` da un valor de 0 (izquierda) a 1 (derecha);
  //   al multiplicar por 2 y restar 1, queda de -1 (izquierda) a +1 (derecha).
  // - Eje Y: en pantalla Y crece hacia ABAJO, pero en Three.js/WebGL Y crece
  //   hacia ARRIBA; por eso invertimos el signo con `1 - (...) * 2` (+1 arriba, -1 abajo).
  const pointer = new Vector2(
    ((event.clientX - left) / width) * 2 - 1,
    1 - ((event.clientY - top) / height) * 2
  );

  // Creamos una instancia de `Raycaster` para disparar el rayo de prueba.
  const ray = new Raycaster();

  // Actualizamos las matrices de transformación mundial de la cámara y sus padres
  // (`updateParents = true`, `updateChildren = false`) para garantizar que el rayo
  // use exactamente la orientación más reciente de la cámara.
  camera.updateWorldMatrix(true, false);

  // Configuramos el origen y la dirección del rayo pasando por el punto `pointer`
  // visto desde nuestra `camera`.
  ray.setFromCamera(pointer, camera);

  // Lanzamos el rayo contra `objects` de forma recursiva (`true` = incluir hijos)
  // y verificamos con `.some(...)` si AL MENOS UNA intersección pertenece a un
  // objeto que realmente sea visible en toda su jerarquía.
  return ray.intersectObjects(objects, true).some(({ object }) => isVisibleInHierarchy(object));
}
