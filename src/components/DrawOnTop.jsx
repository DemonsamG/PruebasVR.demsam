/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Cómo Dibujar Menús y Paneles 3D Siempre Encima de la Escena
 * Archivo: src/components/DrawOnTop.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Bienvenidos a este episodio! Si alguna vez creaste un menú flotante en 3D y
 * descubriste que una mesa, pared o pedestal se le atravesaba por delante y tapaba
 * los botones, hoy vas a aprender el truco profesional de gráficos 3D que resuelve
 * este problema para siempre: limpiar el búfer de profundidad (Z-Buffer) en el
 * momento exacto usando `renderOrder`.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * - En el Museo Virtual Wixárika, los menús flotantes, las fichas de cada obra y
 *   el tutorial VR son paneles grandes colocados a 3–4 metros del visitante para que
 *   el texto sea grande y cómodo de leer (pensado para adultos mayores).
 * - El problema físico es que, a esa distancia, las orillas del panel pueden quedar
 *   detrás de mesas o pedestales del museo, que los taparían y volverían ilegibles.
 * - `DrawOnTop` envuelve cualquier panel 3D y obliga a WebGL a borrar únicamente la
 *   memoria de profundidad justo antes de dibujarlo. Así:
 *     1. Toda la sala ya se dibujó (orden 0).
 *     2. Se limpia la profundidad (orden 999).
 *     3. Se dibuja el panel (orden 1000) siempre encima de la sala, conservando
 *        correctamente el orden de sus propias capas internas (fondo, botones, texto).
 * - Además exporta dos funciones auxiliares (`isOnTopPanel` y `prioritizeOnTopHits`)
 *   para que el raycaster (la retícula de mirada) también seleccione primero lo que
 *   el usuario VE encima, aunque físicamente esté más lejos que una mesa.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Búfer de profundidad (Z-Buffer): la "memoria de distancias" que usa la tarjeta
 *    gráfica (GPU) para saber qué píxel está más cerca de la cámara.
 * 2. `renderOrder` en Three.js: cómo controlar en qué orden exacto se pintan los objetos.
 * 3. `onBeforeRender` y `renderer.clearDepth()`: cómo inyectar una instrucción directa
 *    al renderizador justo antes de pintar un objeto invisible (truco del plano minúsculo).
 * 4. `useMemo`, `useRef` y `useFrame` en React Three Fiber: cómo mantener vivo un
 *    objeto Three.js entre renders y propagar `renderOrder` a hijos creados después
 *    (como los textos 3D de `troika-three-text`).
 * 5. Etiquetado con `userData` y priorización de intersecciones de rayos (`raycasting`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - En `src/components/MuseumScene.jsx`, todos los paneles flotantes 3D (menú principal,
 *   ficha de obra, tutorial VR) se envuelven dentro de `<DrawOnTop>...</DrawOnTop>`.
 * - `prioritizeOnTopHits` se usa en `src/components/GazeReticle.jsx` y `MuseumScene.jsx`
 *   para que mirar un botón sobre un panel funcione incluso si hay mobiliario delante.
 * - `GazeReticle.jsx` usa un `renderOrder` aún mayor que 1000 para que el punto de
 *   apuntado aparezca por encima de los paneles de `DrawOnTop`.
 * - Verificado por las pruebas en `src/components/pendientesEquipo.test.js`.
 * ============================================================================
 */

// Importamos React y dos hooks fundamentales:
// - `useMemo`: memoriza la creación de nuestra malla especial de limpieza de profundidad
//   para no recrear geometría y material en cada re-render de React.
// - `useRef`: guarda una referencia directa al `<group>` de Three.js que contiene los hijos.
import React, { useMemo, useRef } from 'react';

// Importamos `useFrame` de React Three Fiber: ejecuta una función en cada fotograma
// (60+ veces por segundo) justo antes de renderizar la escena.
import { useFrame } from '@react-three/fiber';

// Importamos todo el espacio de nombres de Three.js para crear geometrías, materiales y mallas.
import * as THREE from 'three';

// Orden de dibujo de los paneles: después de toda la sala (que usa renderOrder 0).
// Al usar 1000 dejamos muchísimo margen para la sala (0) y también espacio por arriba
// (ej. 9000 para HoverOutline o retícula) para lo que deba dibujarse aún más encima.
const PANEL_ORDER = 1000;

/**
 * Dibuja su contenido SIEMPRE encima de la sala 3D (menús, fichas, tutorial VR).
 * Las ventanas son planos grandes a 3–4 m del centro; en sus orillas pueden quedar detrás de
 * mesas o pedestales del museo, que las tapaban. Aquí, justo antes de dibujar el panel, se borra
 * el búfer de profundidad: el panel conserva su propio orden interno (capas en Z) pero nada de la
 * sala lo tapa. Funciona en 2D, en el modo visor (cada ojo) y en WebXR.
 *
 * three.js ordena por el renderOrder del Group más cercano a cada malla, así que se asigna a
 * todos los grupos internos (incluidos los que se crean después, como el texto de troika).
 */
// Exportamos el componente `DrawOnTop`, que recibe `children` (todo el JSX 3D que
// envolvamos entre `<DrawOnTop>` y `</DrawOnTop>`).
export function DrawOnTop({ children }) {
  // Referencia mutable al `<group>` contenedor del panel; nos permite recorrer su árbol
  // interno de objetos 3D dentro de `useFrame`.
  const contentRef = useRef();

  // Creamos una sola vez (gracias a `useMemo` con dependencias `[]`) una malla "fantasma"
  // cuyo único objetivo es disparar `renderer.clearDepth()` justo en el instante `PANEL_ORDER - 1`.
  const depthClear = useMemo(() => {
    // Creamos un `THREE.Mesh` minúsculo (1 milímetro x 1 milímetro) que NO pinta color ni
    // escribe ni prueba profundidad: es completamente invisible para el usuario.
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.001, 0.001),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })
    );
    // Desactivamos el frustum culling: aunque el cuadradito de 0.001 m quede fuera del ángulo
    // de visión de la cámara, Three.js IGUAL lo procesará y ejecutará `onBeforeRender`.
    mesh.frustumCulled = false;
    // Este es el corazón del truco: justo antes de dibujar esta malla invisible, le ordenamos
    // al renderizador WebGL que borre SOLO el búfer de profundidad (los colores de la sala
    // ya pintados en pantalla permanecen intactos).
    mesh.onBeforeRender = (renderer) => renderer.clearDepth();
    // Devolvemos la malla lista para inyectarla en la escena mediante `<primitive>`.
    return mesh;
  }, []);

  // En cada fotograma verificamos todos los sub-grupos dentro del panel.
  // ¿Por qué en `useFrame` y no solo una vez? Porque librerías como `troika-three-text`
  // (usada en `VRText.jsx`) o componentes bajo `<Suspense>` crean nuevos nodos `Group`
  // de forma asíncrona después del primer montaje.
  useFrame(() => {
    // `?.traverse(...)` recorre recursivamente el grupo padre y todos sus descendientes 3D.
    contentRef.current?.traverse((o) => {
      // Si el nodo es un `Group` y todavía no tiene `PANEL_ORDER`, se lo asignamos para
      // garantizar que Three.js lo dibuje DESPUÉS del `clearDepth()` (orden 999).
      if (o.isGroup && o.renderOrder !== PANEL_ORDER) o.renderOrder = PANEL_ORDER;
    });
  });

  // Renderizamos dos grupos hermanos dentro de un Fragment (`<>...</>`):
  // 1) El limpiador de profundidad en el turno 999 (`PANEL_ORDER - 1`).
  // 2) El contenido real del panel en el turno 1000 (`PANEL_ORDER`).
  return (
    <>
      {/* Grupo previo (orden 999): aloja nuestra malla fantasma que limpia el Z-Buffer */}
      <group renderOrder={PANEL_ORDER - 1}>
        {/* `<primitive object={...} />` inserta una instancia existente de Three.js en R3F */}
        <primitive object={depthClear} />
      </group>
      {/* Grupo del panel (orden 1000): se dibuja inmediatamente después de limpiar la profundidad.
          Además guarda `userData={{ drawOnTop: true }}` para que el raycaster sepa que este
          subárbol pertenece a un panel prioritario. */}
      <group ref={contentRef} renderOrder={PANEL_ORDER} userData={{ drawOnTop: true }}>
        {/* Aquí se renderizan los componentes 3D hijos (menús, fichas, botones, textos) */}
        {children}
      </group>
    </>
  );
}

/** true si el objeto está dentro de un panel que se dibuja encima (menú, ficha, tutorial VR). */
// Función auxiliar que responde una pregunta muy simple: dado cualquier `THREE.Object3D`
// golpeado por un rayo (por ejemplo, el fondo de un botón), ¿vive dentro de un `DrawOnTop`?
export function isOnTopPanel(object) {
  // Empezamos desde el objeto recibido e iremos subiendo por su árbol genealógico (`.parent`).
  let curr = object;
  // Recorremos ancestro por ancestro hasta llegar a la raíz de la escena (`parent === null`).
  while (curr) {
    // Si encontramos la marca `userData.drawOnTop`, confirmamos que sí pertenece a un panel encima.
    if (curr.userData?.drawOnTop) return true;
    // Subimos un nivel hacia el padre en la jerarquía de Three.js.
    curr = curr.parent;
  }
  // Si llegamos hasta arriba sin encontrar la marca, es un objeto normal de la sala.
  return false;
}

/**
 * Reordena intersecciones de un rayo: primero lo que pertenece a un panel dibujado encima
 * (aunque físicamente esté más lejos que una mesa o pedestal), luego el resto; cada grupo
 * conserva su orden por distancia. Así lo que se ve encima es también lo que se selecciona.
 */
// `hits` es el arreglo que devuelve `THREE.Raycaster.intersectObjects(...)`, ya ordenado
// de menor a mayor distancia respecto a la cámara.
export function prioritizeOnTopHits(hits) {
  // Cubeta para los impactos que pertenecen a paneles `DrawOnTop`.
  const top = [];
  // Cubeta para los impactos del resto de la sala (mesas, muros, cuadros, etc.).
  const rest = [];
  // Clasificamos cada impacto `h` en su cubeta correspondiente sin alterar el orden relativo
  // dentro de cada grupo (ordenación estable).
  hits.forEach((h) => (isOnTopPanel(h.object) ? top : rest).push(h));
  // Si hubo al menos un impacto sobre un panel encima, devolvemos primero `top` seguido de `rest`.
  // Si no hubo ninguno, devolvemos el arreglo `hits` original sin crear arreglos innecesarios.
  return top.length ? top.concat(rest) : hits;
}

// Exportación por defecto adicional para permitir importar `DrawOnTop` tanto con llaves
// (`import { DrawOnTop }`) como sin llaves (`import DrawOnTop`).
export default DrawOnTop;
