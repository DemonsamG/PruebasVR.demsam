/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Resaltado 3D Inteligente al Apuntar Obras del Museo
 * Archivo: src/components/HoverOutline.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! Hoy vamos a construir un marco azul brillante
 * que aparece automáticamente alrededor de cualquier cuadro, botón de muro o pieza
 * ritual del museo cuando el visitante apunta hacia él con la mirada o el cursor.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * - En BiblioVR muchos visitantes son usuarios de biblioteca con poca experiencia
 *   en entornos 3D o Realidad Virtual (incluidos adultos mayores). Necesitan una
 *   pista visual clarísima de qué objetos del museo se pueden "abrir" para ver su ficha.
 * - Este módulo hace tres cosas coordinadas:
 *   1. Registra qué mallas internas del modelo 3D (`.glb`) pertenecen a qué objeto
 *      completo resaltable (`setOutlineRoot` / `findOutlineRoot`) usando un `WeakMap`.
 *   2. Calcula matemáticamente un rectángulo plano justo en la cara frontal del objeto
 *      mirando hacia el visitante (`frontRectangle`), sin importar en qué muro esté.
 *   3. Dibuja ese marco azul con un pulso suave de opacidad (`HoverOutline`) siempre
 *      visible (`depthTest={false}`) y por encima de la escena (`renderOrder={9000}`).
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. `WeakMap` en JavaScript: cómo asociar metadatos a objetos de Three.js SIN causar
 *    fugas de memoria y SIN romper `Object3D.copy()` (que falla si `userData` tiene
 *    referencias circulares).
 * 2. `THREE.Box3` (Caja Envolvente Alineada a los Ejes / AABB): cómo medir el centro
 *    y las dimensiones exactas de cualquier grupo 3D en coordenadas del mundo.
 * 3. Álgebra vectorial 3D aplicada: resta de vectores, proyección horizontal (`setY(0)`),
 *    normalización, producto cruz (`crossVectors`) para hallar el vector "derecha",
 *    y proyección de medias dimensiones para rodear exactamente el objeto.
 * 4. `<Line>` de `@react-three/drei`: cómo trazar líneas con grosor real (`lineWidth`)
 *    en WebGL (donde las líneas nativas suelen limitarse a 1 px).
 * 5. Animación procedural con `useFrame` y `Math.sin(clock.elapsedTime * 5)` para
 *    crear un latido visual sutil que llama la atención sin marear ni distraer.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - `src/components/MuseumModel.jsx` llama a `setOutlineRoot(mesh, root)` al cargar el
 *   archivo GLB del museo para vincular cada malla interactiva con su objeto padre.
 * - `src/components/MuseumScene.jsx` usa `findOutlineRoot` cuando el raycaster detecta
 *   un impacto y monta `<HoverOutline target={activeArtwork ? null : outlineTarget} />`.
 * - Sus funciones puras (`frontRectangle`, `findOutlineRoot`, `setOutlineRoot`) tienen
 *   pruebas unitarias en `src/components/HoverOutline.test.js`.
 * ============================================================================
 */

// Importamos `useMemo` (para recalcular los 5 puntos del rectángulo solo cuando cambia
// el objeto apuntado o la cámara) y `useRef` (para animar la opacidad del material de
// la línea sin provocar re-renders de React).
import { useMemo, useRef } from 'react';

// Importamos `useFrame` (bucle por fotograma) y `useThree` (acceso a la cámara activa)
// desde React Three Fiber.
import { useFrame, useThree } from '@react-three/fiber';

// Importamos `Line` desde `@react-three/drei`: a diferencia de `THREE.Line`, implementa
// Line2 con geometría de cinta para soportar grosores reales (`lineWidth={5}`).
import { Line } from '@react-three/drei';

// Importamos Three.js para cálculos de vectores (`Vector3`) y cajas envolventes (`Box3`).
import * as THREE from 'three';

// Azul de resaltado (mismo que los botones de los menús al apuntarlos) para mantener
// coherencia visual en toda la aplicación.
const OUTLINE_COLOR = '#2563eb';
// Margen extra de 3 centímetros (0.03 metros) alrededor de la caja del objeto para que
// el marco "respire" y no se pegue justo sobre el borde de la pintura o platillo.
const PADDING = 0.03; // m alrededor del objeto

// Malla interactiva del GLB → objeto completo a resaltar. Se guarda fuera de userData para no
// crear referencias circulares (Object3D.copy serializa userData con JSON).
// Además, al ser un `WeakMap`, cuando una malla se libera de memoria su entrada desaparece
// automáticamente (el recolector de basura no queda bloqueado).
const outlineRoots = new WeakMap();

// Registra la relación: "si el rayo toca esta `mesh`, el objeto completo que debemos
// enmarcar es `root`".
export function setOutlineRoot(mesh, root) {
  // Guardamos el par únicamente si ambos argumentos existen y son válidos.
  if (mesh && root) outlineRoots.set(mesh, root);
}

/**
 * Busca el objeto "raíz" a resaltar (cuadro completo, botón del muro, platillo) subiendo
 * por la jerarquía desde la malla que tocó la retícula. Solo los objetos del GLB lo tienen:
 * los menús flotantes ya muestran su propio estado de enfoque.
 */
export function findOutlineRoot(object) {
  // Empezamos en el objeto impactado por el rayo.
  let curr = object;
  // Escalamos hacia arriba por `.parent` hasta dar con un nodo registrado o llegar a la raíz.
  while (curr) {
    // Consultamos nuestro `WeakMap` para ver si este nodo tiene una raíz de resaltado asociada.
    const root = outlineRoots.get(curr);
    // Si la encontramos, la devolvemos de inmediato.
    if (root) return root;
    // Si no, subimos al padre en la escena 3D.
    curr = curr.parent;
  }
  // Si ningún ancestro estaba registrado (por ejemplo, piso, techo o botón de menú 3D), devolvemos `null`.
  return null;
}

/**
 * Rectángulo plano (como un marco) alrededor del objeto, en su cara de frente al visitante.
 * Para un cuadro en el muro coincide con su marco; para un objeto sobre la mesa es el
 * rectángulo que lo encierra visto desde el centro. Devuelve las 4 esquinas cerradas (5 puntos).
 */
// `box`: un `THREE.Box3` en coordenadas del mundo que encierra al objeto.
// `viewer`: un `THREE.Vector3` con la posición mundial de la cámara (los ojos del visitante).
export function frontRectangle(box, viewer) {
  // Calculamos el punto central geométrico `[x, y, z]` de la caja del objeto.
  const center = box.getCenter(new THREE.Vector3());
  // Calculamos el tamaño total `[anchoX, altoY, fondoZ]` de la caja en metros.
  const size = box.getSize(new THREE.Vector3());
  // Dirección horizontal del visitante hacia el objeto (los muros son verticales):
  // restamos `center - viewer` y anulamos la componente vertical `Y` con `.setY(0)`.
  const dir = center.clone().sub(viewer).setY(0);
  // Caso borde de seguridad: si el visitante estuviera exactamente encima/debajo del centro
  // del objeto (longitud horizontal casi cero), usamos una dirección por defecto hacia `-Z`
  // para evitar dividir por cero al normalizar.
  if (dir.lengthSq() < 1e-8) dir.set(0, 0, -1);
  // Normalizamos `dir` para que tenga longitud exactamente 1 (vector unitario).
  dir.normalize();
  // Vector unitario que apunta estrictamente hacia arriba en el mundo (+Y).
  const up = new THREE.Vector3(0, 1, 0);
  // Producto cruz `dir × up`: por la regla de la mano derecha nos da el vector horizontal
  // perpendicular que apunta hacia la DERECHA desde el punto de vista del visitante.
  const right = new THREE.Vector3().crossVectors(dir, up).normalize();

  // Proyectamos la caja sobre el eje `right` para obtener la mitad del ancho aparente
  // del objeto desde la posición del visitante, y sumamos el margen `PADDING`.
  const halfW = (Math.abs(size.x * right.x) + Math.abs(size.z * right.z)) / 2 + PADDING;
  // Mitad de la altura vertical del objeto más el margen `PADDING`.
  const halfH = size.y / 2 + PADDING;
  // Proyectamos la caja sobre el eje `dir` para saber cuánta profundidad hay desde el centro
  // hasta la cara frontal del objeto que mira al visitante.
  const halfDepth = (Math.abs(size.x * dir.x) + Math.abs(size.z * dir.z)) / 2;
  // Un poco por delante de la cara frontal (1.5 cm extra) para que no se esconda dentro del marco.
  // Multiplicamos `dir` en negativo porque avanzamos desde `center` DE REGRESO hacia el visitante.
  const face = center.clone().addScaledVector(dir, -(halfDepth + 0.015));

  // Función auxiliar que calcula una esquina del rectángulo dada su combinación de signos:
  // `sx` (-1 izquierda, +1 derecha) y `sy` (-1 abajo, +1 arriba), y la convierte en `[x, y, z]`.
  const corner = (sx, sy) =>
    face.clone().addScaledVector(right, sx * halfW).addScaledVector(up, sy * halfH).toArray();
  // Guardamos la esquina inferior izquierda para iniciar y cerrar el trazo en el mismo punto.
  const c1 = corner(-1, -1);
  // Devolvemos 5 puntos en orden perimetral: abajo-izq → abajo-der → arriba-der → arriba-izq → abajo-izq.
  return [c1, corner(1, -1), corner(1, 1), corner(-1, 1), c1];
}

/**
 * Marco azul plano alrededor del objeto interactivo del GLB que está bajo el punto central,
 * para que se note que se puede abrir (pensado para personas con poca experiencia digital).
 */
// Componente React 3D que recibe `target`: el `THREE.Object3D` raíz devuelto por `findOutlineRoot`
// (o `null` cuando el usuario no apunta a ningún objeto interactivo o ya hay una ficha abierta).
export function HoverOutline({ target }) {
  // Referencia al objeto `Line` de drei para modificar su `material.opacity` en cada fotograma.
  const lineRef = useRef();
  // Selector de `useThree`: nos suscribimos específicamente a `st.camera` para obtener la cámara
  // sin provocar re-renders por otros cambios del store interno de R3F.
  const camera = useThree((st) => st.camera);
  // Calculamos y memorizamos los 5 vértices del marco solo cuando cambian `target` o `camera`.
  const points = useMemo(() => {
    // Si no hay objeto objetivo, no dibujamos nada.
    if (!target) return null;
    // Actualizamos las matrices de transformación mundiales del objeto y sus hijos antes de medirlo,
    // asegurando que la caja refleje su posición/escala real en la sala.
    target.updateWorldMatrix(true, true);
    // Construimos la caja envolvente 3D (`Box3`) que abarca toda la geometría del objeto `target`.
    const box = new THREE.Box3().setFromObject(target);
    // Si por alguna razón el objeto no tuviera geometría medible, abortamos limpiamente.
    if (box.isEmpty()) return null;
    // Calculamos el rectángulo frontal mirando hacia la posición mundial actual de la cámara.
    return frontRectangle(box, camera.getWorldPosition(new THREE.Vector3()));
  }, [target, camera]);

  // Pulso suave del marco para llamar la atención sin distraer.
  // `clock.elapsedTime` son los segundos transcurridos; `Math.sin(...)` oscila entre -1 y +1,
  // de modo que `0.75 + 0.25 * sin(...)` hace fluctuar suavemente la opacidad entre 0.50 y 1.00.
  useFrame(({ clock }) => {
    const mat = lineRef.current?.material;
    if (mat) mat.opacity = 0.75 + 0.25 * Math.sin(clock.elapsedTime * 5);
  });

  // Si no hay puntos calculados, no renderizamos nada en la escena 3D.
  if (!points) return null;
  // Renderizamos la línea poligonal cerrada de 5 puntos:
  // - `ref={lineRef}`: conecta con nuestra animación de pulso en `useFrame`.
  // - `points={points}`: las 5 coordenadas `[x, y, z]` del marco frontal.
  // - `color={OUTLINE_COLOR}`: azul `#2563eb`.
  // - `lineWidth={5}`: grosor bien visible de 5 píxeles.
  // - `transparent`: habilita el uso de `material.opacity`.
  // - `depthTest={false}`: ignora obstrucciones del Z-Buffer para que el marco nunca quede cortado.
  // - `renderOrder={9000}`: se dibuja prácticamente al final, encima de la sala y paneles.
  return (
    <Line
      ref={lineRef}
      points={points}
      color={OUTLINE_COLOR}
      lineWidth={5}
      transparent
      depthTest={false}
      renderOrder={9000}
    />
  );
}

// Exportación por defecto para conveniencia al importar el componente.
export default HoverOutline;
