/*
 * ============================================================================
 * EPISODIO: BOTONES 3D ANCLADOS A LA PARED DEL MUSEO (WixarikaWallButtons.jsx)
 * ============================================================================
 * ¡Hola y bienvenidos a este archivo de BiblioVR / Museo Virtual Wixárika!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Cuando entras al museo 3D, en la pared de bienvenida hay dos botones grandes:
 * "Referencias" y "Menú". El archivo del edificio 3D (.glb) NO trae esos botones
 * dibujados con texto ni interacción; en su lugar, el modelo 3D solo incluye dos
 * "anclas" invisibles (objetos vacíos) que marcan exactamente EN QUÉ PUNTO de la
 * pared van y HACIA DÓNDE deben mirar.
 * Este componente lee esas dos anclas del modelo 3D y coloca encima el mismo
 * botón interactivo `WixarikaVRButton` que se usa en todos los menús del museo,
 * garantizando que todos los botones tengan el mismo estilo (naranja, sombra,
 * borde azul al apuntar) y soporten tanto clic como selección por mirada en VR.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - React (`useMemo`): cómo memorizar cálculos 3D costosos para que no se
 *   repitan en cada renderizado si el modelo 3D no cambió.
 * - React Three Fiber + Drei (`useGLTF`): cómo acceder a la escena del modelo
 *   3D (.glb) ya cargado y buscar objetos internos por su nombre (`getObjectByName`).
 * - Three.js (`Vector3`, `Quaternion`, `updateMatrixWorld`): cómo obtener la
 *   posición y rotación REALES (en coordenadas del mundo) de un ancla y desplazar
 *   un objeto unos centímetros hacia adelante respecto a su propia orientación.
 * - JSX 3D (`<group>`): cómo agrupar elementos 3D aplicando posición y rotación.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Usa `useMuseumModelUrl` (`src/services/museumModelLoader.js`) para saber la
 *   URL exacta (con versión de caché) del modelo GLB del museo.
 * - Reutiliza `WixarikaVRButton` (`./WixarikaVRButton.jsx`) para renderizar los
 *   botones interactivos.
 * - Recibe callbacks y estado de interacción VR (`onOpenAbout`, `onOpenMenu`,
 *   `registerMesh`, `unregisterMesh`, `hoveredId`, `fuseProgress`) desde el
 *   componente padre de la escena 3D del museo.
 * ============================================================================
 */

// Importamos React y el hook `useMemo`, que guarda en caché el resultado de un
// cálculo pesado y solo lo vuelve a ejecutar cuando cambian sus dependencias.
import React, { useMemo } from 'react';
// Importamos `useGLTF` de `@react-three/drei`, un hook que carga (o reutiliza
// desde caché si ya fue cargado) un modelo 3D en formato GLTF/GLB.
import { useGLTF } from '@react-three/drei';
// Importamos toda la librería `three` (Three.js) bajo el alias `THREE` para
// trabajar con vectores 3D (`Vector3`) y rotaciones con cuaterniones (`Quaternion`).
import * as THREE from 'three';
// Importamos el componente estándar de botón 3D del museo para mantener
// consistencia visual e interactiva (Gaze Fuse, hover azul, sonido, etc.).
import { WixarikaVRButton } from './WixarikaVRButton.jsx';
// Importamos el hook que devuelve la URL versionada del archivo `.glb` del museo,
// asegurándonos de consultar exactamente la misma escena cargada por el museo.
import { useMuseumModelUrl } from '../../services/museumModelLoader.js';

/**
 * Botones de pared "Referencias" y "Menú".
 *
 * El GLB solo trae dos anclas vacías (posición a la pared y orientación hacia el centro). Aquí se
 * dibuja encima el mismo WixarikaVRButton que usan todos los menús (naranja, sombra, borde azul al
 * apuntarlo), para que todos los botones del museo se vean iguales.
 */
// Arreglo de configuración declarativa para los botones de pared.
// Se exporta (`export const`) para que otros módulos o pruebas unitarias puedan
// inspeccionar qué botones existen y qué nombres de ancla se esperan en el GLB.
// Cada objeto contiene:
// - `id`: identificador único del botón para el sistema de hover/raycast VR.
// - `anchor`: nombre EXACTO del nodo vacío dentro del archivo GLB del museo.
// - `label`: texto visible en español para el visitante de la biblioteca.
// - `iconName`: nombre del ícono vectorial de Lucide (renderizado con `LucideVRIcon`).
// - `action`: clave lógica que decide qué función ejecutar al presionar el botón.
export const WALL_BUTTONS = [
  // Botón izquierdo/primario en pared: abre la sección de Referencias / Acerca del proyecto.
  { id: 'btn-wall-references', anchor: 'boton_bienvenida_acerca_de', label: 'Referencias', iconName: 'book-open', action: 'about' },
  // Botón en pared para abrir el Menú principal del museo.
  { id: 'btn-wall-menu', anchor: 'boton_bienvenida_menu', label: 'Menú', iconName: 'menu', action: 'menu' }
];

// Dimensiones [ancho, alto] en metros 3D de cada botón en la pared (2.30 m x 0.50 m).
// Proporción parecida a la de los botones de menú: letra de 0.24 m y espacio entre ícono y texto
const WALL_BUTTON_SIZE = [2.30, 0.50];
// Separación de la pared (4 centímetros = 0.04 m) hacia el frente del ancla.
// Esto evita el "Z-fighting" (parpadeo cuando dos planos están en la misma coordenada)
// y da espacio para que la sombra del botón no se mezcle con el muro.
const WALL_OFFSET = 0.04;

// Componente funcional de React que posiciona y renderiza los botones sobre la pared.
// Recibe estas props desde la escena del museo:
// - `onOpenAbout`: función callback que se dispara al elegir "Referencias".
// - `onOpenMenu`: función callback que se dispara al elegir "Menú".
// - `registerMesh` / `unregisterMesh`: funciones para registrar la malla del botón
//   en el raycaster VR (para poder seleccionarlo mirando con la retícula o mando).
// - `hoveredId`: ID del botón que el usuario está apuntando en este instante.
// - `fuseProgress`: progreso de 0 a 1 del temporizador de mirada ("Gaze Fuse").
export function WixarikaWallButtons({ onOpenAbout, onOpenMenu, registerMesh, unregisterMesh, hoveredId, fuseProgress }) {
  // Obtenemos la URL actual del modelo 3D del museo (por ejemplo `/models/museo.glb?v=...`).
  const modelUrl = useMuseumModelUrl();
  // `useGLTF` devuelve un objeto con varias propiedades del GLB; aquí desestructuramos
  // `scene`, que es el árbol completo de objetos 3D (paredes, marcos, anclas, etc.).
  const { scene } = useGLTF(modelUrl);

  // Calculamos las posiciones y rotaciones finales de cada botón SOLO cuando cambie `scene`.
  // Así evitamos recorrer el grafo de escena y crear vectores/cuaterniones en cada frame o re-render.
  const placements = useMemo(() => {
    // Le pedimos a Three.js que actualice las matrices de transformación globales
    // de toda la escena (`true` = forzar actualización recursiva de todos los hijos).
    // Sin esto, `getWorldPosition` podría leer coordenadas desactualizadas (como [0, 0, 0]).
    scene.updateMatrixWorld(true);
    // Recorremos cada botón definido en `WALL_BUTTONS` para buscar su ancla en el GLB.
    return WALL_BUTTONS.map((btn) => {
      // Buscamos dentro del árbol 3D el nodo cuyo nombre coincide con `btn.anchor`.
      const anchor = scene.getObjectByName(btn.anchor);
      // Si el modelo GLB no tiene esa ancla (por ejemplo, una versión antigua o un mock en test),
      // devolvemos `null` para ignorarlo sin lanzar errores.
      if (!anchor) return null;
      // Creamos un vector 3D vacío `(0, 0, 0)` donde guardaremos la posición mundial del ancla.
      const position = new THREE.Vector3();
      // Creamos un cuaternión (forma matemática sin "gimbal lock" de representar rotaciones 3D)
      // donde guardaremos la orientación mundial del ancla.
      const quaternion = new THREE.Quaternion();
      // Copiamos la posición absoluta [x, y, z] del ancla en coordenadas del mundo dentro de `position`.
      anchor.getWorldPosition(position);
      // Copiamos la orientación absoluta [x, y, z, w] del ancla dentro de `quaternion`.
      anchor.getWorldQuaternion(quaternion);
      // El frente del ancla (+Z) mira al centro del museo.
      // Creamos un vector que apunta `WALL_OFFSET` metros hacia +Z local `(0, 0, 0.04)`,
      // lo rotamos usando `.applyQuaternion(quaternion)` para que apunte hacia donde mira la pared,
      // y se lo sumamos a `position` para despegar el botón 4 cm del muro.
      position.add(new THREE.Vector3(0, 0, WALL_OFFSET).applyQuaternion(quaternion));
      // Devolvemos un objeto nuevo combinando los datos originales del botón (`...btn`)
      // más `position` convertido a arreglo `[x, y, z]` y `quaternion` a `[x, y, z, w]`,
      // que es el formato que acepta React Three Fiber en las props de `<group>`.
      return { ...btn, position: position.toArray(), quaternion: quaternion.toArray() };
    // `.filter(Boolean)` elimina cualquier `null` que haya resultado de anclas no encontradas.
    }).filter(Boolean);
  // Lista de dependencias de `useMemo`: solo recalcula si cambia la referencia de `scene`.
  }, [scene]);

  // Renderizamos un `<group>` 3D por cada botón cuya ancla sí existía en la escena.
  return placements.map((btn) => (
    // `<group>` es un contenedor invisible en Three.js que posiciona y rota todo lo que
    // lleva dentro. `key={btn.id}` es obligatorio en React al renderizar listas para identificar cada elemento.
    <group key={btn.id} position={btn.position} quaternion={btn.quaternion}>
      {/* Dibujamos el botón interactivo estándar del museo justo en el origen [0,0,0] de este grupo */}
      <WixarikaVRButton
        // ID único usado para saber si este botón específico está siendo apuntado (`hoveredId`).
        id={btn.id}
        // Texto grande y legible que verá el usuario ("Referencias" o "Menú").
        label={btn.label}
        // Nombre del ícono SVG de Lucide que aparecerá a la izquierda del texto.
        iconName={btn.iconName}
        // Mismo tamaño relativo de ícono que los botones de menú (0.14 m en botones de 0.30 m de alto).
        // Multiplicamos la altura del botón (`WALL_BUTTON_SIZE[1]`) por 0.47 para mantener la proporción.
        iconSize={WALL_BUTTON_SIZE[1] * 0.47}
        // Estilo visual "cantera" (consistente con el tema del museo).
        variant="cantera"
        // Ancho del botón en metros 3D (2.30 m).
        width={WALL_BUTTON_SIZE[0]}
        // Alto del botón en metros 3D (0.50 m).
        height={WALL_BUTTON_SIZE[1]}
        // Según la propiedad `action`, conectamos el clic/selección al callback de menú o de referencias.
        onClick={btn.action === 'menu' ? onOpenMenu : onOpenAbout}
        // Pasamos las funciones de registro de malla para que el raycaster VR detecte este botón.
        registerMesh={registerMesh}
        unregisterMesh={unregisterMesh}
        // Pasamos el ID actualmente apuntado para que el botón se ilumine con borde azul en hover.
        hoveredId={hoveredId}
        // Pasamos el progreso (0..1) de la barra de carga por mirada (Gaze Fuse).
        fuseProgress={fuseProgress}
      />
    </group>
  ));
}

// Exportación por defecto del componente, permitiendo importarlo tanto con llaves
// (`import { WixarikaWallButtons }`) como sin llaves (`import WixarikaWallButtons`).
export default WixarikaWallButtons;
