/*
 * ============================================================================
 * 🎬 EPISODIO: Carga e Interactividad del Modelo 3D del Museo — src/components/MuseumModel.jsx
 * ============================================================================
 *
 * ¡Hola! Bienvenido a uno de los archivos más importantes de todo BiblioVR
 * (Museo Virtual Wixárika). Aquí vas a ver, paso a paso y desde cero, cómo
 * tomamos un archivo 3D estático exportado en formato `.glb` (el edificio del
 * museo con sus muros, cuadros, mesas y letreros) y lo convertimos en un
 * museo VIVO e INTERACTIVO tanto para computadora (ratón) como para visores
 * de Realidad Virtual (mirada / Gaze Fuse).
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * El edificio completo del museo fue generado de forma procedural en el archivo
 * `museo_wixarika_v16.glb` (mediante `scripts/generate_museo_glb_v16.js`).
 * Sin embargo, un archivo `.glb` por sí solo es únicamente geometría y colores:
 * no sabe qué hacer cuando un visitante hace clic en un cuadro de Tatewari o
 * mira durante 3 segundos un platillo tradicional en el pabellón de Gastronomía.
 *
 * `MuseumModel` hace 5 trabajos esenciales apenas llega la escena 3D:
 *   1. Descarga/carga el `.glb` integrándose con `<Suspense>` y `museumModelLoader.js`.
 *   2. Mejora la nitidez de TODAS las texturas del museo activando filtrado
 *      anisotrópico y mipmaps, y oculta platillos de prueba que no se enviaron.
 *   3. Conecta 1 a 1 cada cuadro sagrado (6 Deidades + 3 Fiestas) y la pieza de
 *      Bienvenida (Ojo de Dios / Tsikuri) con sus datos culturales, su sonido de
 *      clic, su marco azul de enfoque (`HoverOutline`) y la retícula VR (`GazeReticle`).
 *   4. Descarga y aplica en tiempo real las fotografías reales de los 4 platillos
 *      de Gastronomía Tradicional sobre los cuadros del muro y los platos de las
 *      mesas, clonando materiales para no contaminar otras mallas.
 *   5. Escucha los clics del ratón en PC filtrando arrastres de cámara y
 *      subiendo por el árbol 3D para disparar la ficha cultural correspondiente.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - React hooks: `useRef` (guardar referencias sin re-renderizar) y `useEffect`
 *   con función de limpieza (`return () => ...`) para evitar fugas de memoria.
 * - React Three Fiber (`@react-three/fiber`): `useThree()` para acceder al
 *   renderizador WebGL (`gl`) y `<primitive object={scene} />` para montar un
 *   objeto nativo de Three.js directamente dentro de JSX.
 * - `@react-three/drei`: `useGLTF(url)` para parsear archivos `.glb` con caché
 *   y soporte nativo de `<Suspense>`.
 * - Three.js avanzado pero fácil:
 *     * `scene.traverse(...)`: recorrer recursivamente cada nodo del grafo 3D.
 *     * Filtrado anisotrópico y Mipmaps: evitar que cuadros vistos en ángulo se
 *       vean borrosos o pixelados.
 *     * `getObjectByName(...)` y `userData`: buscar piezas por nombre y pegarles
 *       metadatos/callbacks personalizados.
 *     * `getWorldPosition(vec)`: calcular coordenadas `[x, y, z]` reales en el
 *       mundo 3D aunque un objeto tenga padres rotados o movidos.
 *     * `THREE.TextureLoader`, `SRGBColorSpace` y `material.clone()`.
 *     * Burbujeo manual en el grafo 3D (`curr = curr.parent`) y filtro de arrastre
 *       (`e.delta > 8`) para convivir en paz con `OrbitControls`.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lo renderiza `StaticMuseum` dentro de `src/components/MuseumScene.jsx`
 *   envuelto en `<Suspense fallback={null}>`, pasándole los callbacks
 *   `onSelectArtwork`, `registerMesh` y `unregisterMesh`.
 * - Obtiene la URL descargada con barra de progreso desde
 *   `src/services/museumModelLoader.js` (`useMuseumModelUrl`).
 * - Consume el catálogo de obras y platillos desde
 *   `src/components/wixarika/wixarikaArtworksData.js`.
 * - Registra cada malla interactiva para que `GazeReticle.jsx` pueda detectarla
 *   con su raycaster (Gaze Fuse de 3.0 segundos en modo VR).
 * - Vincula cada malla con su grupo raíz en `src/components/HoverOutline.jsx`
 *   (`setOutlineRoot`) para dibujar el marco azul al apuntar.
 * - Reproduce el clic de confirmación usando `SoundFX.playClick()` de
 *   `src/services/audioService.js`.
 * - Los botones de pared ("Referencias" y "Menú") los dibuja aparte
 *   `src/components/wixarika/WixarikaWallButtons.jsx` sobre anclas del GLB.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES (DEPENDENCIAS DE REACT, THREE.JS Y MÓDULOS DE BIBLIOVR)
// ----------------------------------------------------------------------------

// Importamos React y dos hooks fundamentales:
// - `useRef`: crea una "cajita" persistente (`.current`) que apunta al objeto 3D
//   sin provocar que el componente vuelva a renderizarse cuando cambia.
// - `useEffect`: ejecuta efectos secundarios (modificar la escena 3D de Three.js,
//   cargar texturas, registrar mallas) DESPUÉS de que el componente se monta o
//   cuando cambia alguna de sus dependencias.
import React, { useRef, useEffect } from 'react';
// `useGLTF` (de la librería `@react-three/drei`) carga y decodifica archivos
// 3D en formato `.gltf` / `.glb`. Además cachea el resultado en memoria y se
// integra con `<Suspense>` de React mientras termina de procesarlo.
import { useGLTF } from '@react-three/drei';
// `useThree` (de `@react-three/fiber`) nos da acceso al estado interno del motor
// 3D (cámara, escena raíz, renderizador WebGL `gl`, tamaño del lienzo, etc.).
import { useThree } from '@react-three/fiber';
// Importamos toda la librería `three` bajo el espacio de nombres `THREE` para
// usar clases como `THREE.Vector3`, `THREE.TextureLoader` y constantes de filtro.
import * as THREE from 'three';
// Servicio de audio del museo: lo usamos para reproducir un suave sonido de clic
// (`SoundFX.playClick()`) cada vez que el visitante selecciona un cuadro o platillo.
import { SoundFX } from '../services/audioService.js';
// Importamos los tres arreglos de datos culturales del museo:
// - `WIXARIKA_ARTWORKS`: los 9 cuadros sagrados (6 Deidades + 3 Fiestas).
// - `WIXARIKA_GASTRONOMY_DISHES`: los 4 platillos tradicionales (muro + mesa).
// - `WIXARIKA_WELCOME_PIECES`: piezas de la sala de Bienvenida que abren ficha (Ojo de Dios).
import { WIXARIKA_ARTWORKS, WIXARIKA_GASTRONOMY_DISHES, WIXARIKA_WELCOME_PIECES } from './wixarika/wixarikaArtworksData.js';
// `setOutlineRoot` asocia una malla individual del GLB con su objeto padre completo
// para que `HoverOutline.jsx` dibuje un marco azul alrededor de todo el cuadro o
// platillo cuando el usuario lo apunta (sin crear referencias circulares en `userData`).
import { setOutlineRoot } from './HoverOutline.jsx';
// Hook personalizado que devuelve la URL lista (`blob:...` o ruta directa) del
// modelo GLB descargado con barra de progreso real; si aún no termina, suspende.
import { useMuseumModelUrl } from '../services/museumModelLoader.js';

// ----------------------------------------------------------------------------
// 2. COMPONENTE PRINCIPAL: MuseumModel
// ----------------------------------------------------------------------------

// Definimos y exportamos con nombre el componente `MuseumModel`.
// Recibe 3 props (propiedades) desde su padre `MuseumScene.jsx` mediante
// desestructuración de objeto `{ ... }`:
// - `onSelectArtwork`: función callback que avisará a la app qué obra o platillo
//   eligió el visitante para abrir su ficha informativa 3D (`WixarikaArtworkModal`).
// - `registerMesh`: función para inscribir una malla 3D en la lista de objetivos
//   que la retícula VR (`GazeReticle`) revisa con su raycaster en cada fotograma.
// - `unregisterMesh`: función opuesta para dar de baja esas mallas cuando el
//   componente se desmonte o se vuelva a ejecutar el efecto (limpieza segura).
export function MuseumModel({
  onSelectArtwork,
  registerMesh,
  unregisterMesh
}) {
  // Referencia al `<primitive>` raíz donde se montará el grafo 3D del museo.
  const group = useRef();
  // Extraemos `gl` (la instancia de `THREE.WebGLRenderer`) desde React Three Fiber.
  // La necesitamos para preguntarle a la tarjeta gráfica del usuario cuál es el
  // nivel máximo de filtrado anisotrópico que soporta sin perder rendimiento.
  const { gl } = useThree();
  // Carga del modelo 3D oficial v16 del Museo Wixarika (Bienvenida: Portal + Logos ITT/CECAN/Solón + Botones 3D Acerca de/Menú estilo Deidad ampliado)
  // El archivo se descarga con avance visible (museumModelLoader); mientras tanto este componente
  // suspende y la app muestra la pantalla de carga.
  // Paso A: obtenemos la URL lista del archivo `.glb` (puede lanzar una promesa a `<Suspense>`).
  const modelUrl = useMuseumModelUrl();
  // Paso B: `useGLTF` lee ese `.glb` y nos devuelve un objeto con varias piezas;
  // aquí desestructuramos `scene`, que es el `THREE.Group` raíz con todo el museo 3D.
  const { scene } = useGLTF(modelUrl);

  // --------------------------------------------------------------------------
  // 3. EFECTO DE CONFIGURACIÓN E INTERACTIVIDAD DE LA ESCENA 3D (`useEffect`)
  // --------------------------------------------------------------------------
  // Este `useEffect` se ejecuta cuando la escena 3D (`scene`) ya está cargada y
  // prepara TODA la calidad visual e interactividad del museo.
  useEffect(() => {
    // Cláusula de guarda (guard clause): si por alguna razón `scene` todavía no
    // existe, salimos inmediatamente para no intentar recorrer `undefined`.
    if (!scene) return;
    // Consultamos a WebGL el máximo nivel de filtrado anisotrópico soportado por
    // la GPU del dispositivo (ej. 8 o 16). Usamos encadenamiento opcional (`?.`)
    // por seguridad y un valor de respaldo `8` si el método no existiera.
    const maxAnisotropy = gl?.capabilities?.getMaxAnisotropy?.() || 8;
    // Arreglo local donde iremos guardando cada malla que registremos en el
    // sistema Gaze VR, para poder desregistrarlas exactamente al limpiar el efecto.
    const registered = [];

    // 1. Configurar filtrado anisotrópico y visibilidad de comidas en la escena
    // `scene.traverse(callback)` recorre TODO el árbol de objetos 3D (grupos,
    // luces, mallas, hijos de hijos) de forma recursiva, entregándonos cada nodo `child`.
    scene.traverse((child) => {
      // Asegurar visibilidad del letrero superior y emblema de gastronomía.
      // Si el nombre del nodo 3D en el GLB contiene alguna de estas cadenas,
      // garantizamos que `visible` esté en `true` para que siempre se muestre.
      if (child.name.includes('letrero_seccion') || child.name.includes('emblema_gastronomia')) {
        child.visible = true;
      }

      // Ocultar comidas y recuadros no enviados (caldo de toro, perruri, elotes).
      // En el GLB existen nodos heredados para platillos que no cuentan con
      // material final enviado; los detectamos por su nombre para esconderlos.
      const isUnsentFood =
        child.name.includes('caldo') ||
        child.name.includes('perruri') ||
        child.name.includes('elote');

      // Si el nodo pertenece a una de esas comidas descartadas, lo ocultamos y
      // salimos de esta iteración (`return`) porque no vale la pena optimizar sus texturas.
      if (isUnsentFood) {
        child.visible = false;
        return;
      }

      // Comprobamos si el nodo actual es una malla visible (`isMesh`) y tiene material.
      // Nota de Three.js: un mesh puede tener un solo `Material` o un arreglo de materiales
      // (multimaterial), así que normalizamos siempre a un arreglo con `Array.isArray(...)`.
      if (child.isMesh && child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        // Recorremos cada material de la malla para mejorar todas sus texturas.
        materials.forEach((mat) => {
          // Revisamos los 5 canales de textura PBR (Physically Based Rendering) más comunes:
          // - `map`: color principal (albedo).
          // - `emissiveMap`: zonas que emiten luz propia.
          // - `normalMap`: relieve/profundidad simulada.
          // - `roughnessMap`: qué tan rugosa o pulida es la superficie.
          // - `metalnessMap`: qué tan metálica es la superficie.
          ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap'].forEach((key) => {
            // Solo tocamos la propiedad si existe y realmente es una textura de Three.js.
            if (mat[key] && mat[key].isTexture) {
              // Activamos el filtrado anisotrópico máximo: evita que los cuadros y pisos
              // se vean borrosos cuando el visitante los mira de costado (en ángulo oblicuo).
              mat[key].anisotropy = maxAnisotropy;
              // Filtro al verse de lejos (`minFilter`): interpolación trilineal con mipmaps
              // (versiones pre-escaladas de la imagen) para evitar parpadeo/moiré.
              mat[key].minFilter = THREE.LinearMipmapLinearFilter;
              // Filtro al verse muy de cerca (`magFilter`): suavizado bilineal limpio.
              mat[key].magFilter = THREE.LinearFilter;
              // Indicamos a WebGL que genere los mipmaps de la textura.
              mat[key].generateMipmaps = true;
              // Bandera obligatoria en Three.js: le avisa a la GPU que debe re-subir
              // la configuración actualizada de la textura en el siguiente fotograma.
              mat[key].needsUpdate = true;
            }
          });
        });
      }
    });

    // 2. Mapeo exacto 1 a 1 de los 9 cuadros sagrados (6 Deidades y 3 Fiestas) y de las piezas de
    //    Bienvenida que también abren ficha (ojo de Dios).
    // Usamos el operador spread `[...A, ...B]` para juntar ambos arreglos en una sola lista
    // temporal y configurar todas las obras con exactamente la misma lógica limpia.
    [...WIXARIKA_ARTWORKS, ...WIXARIKA_WELCOME_PIECES].forEach((art) => {
      // Buscamos dentro del GLB el grupo completo de la estación/cuadro (marco + placa + lienzo)
      // usando el nombre exacto definido en `wixarikaArtworksData.js`.
      const stationObj = scene.getObjectByName(art.stationName);
      // Buscamos también el nodo específico del lienzo (la pintura interna) por su nombre.
      const canvasObj = scene.getObjectByName(art.canvasNodeName);

      // Extraer textura original del lienzo cargado en el GLB.
      // Así, cuando se abra la ficha flotante (`WixarikaArtworkModal`), puede reutilizar
      // directamente la textura ya cargada en memoria GPU sin volver a descargar la imagen.
      let originalTexture = null;
      if (canvasObj?.material) {
        // Soportamos tanto material único como arreglo de materiales (tomando el primero).
        const mat = Array.isArray(canvasObj.material) ? canvasObj.material[0] : canvasObj.material;
        // Si ese material tiene un mapa de color (`map`), lo guardamos como `originalTexture`.
        if (mat?.map) {
          originalTexture = mat.map;
        }
      }

      // Obtener posición en el espacio del mundo 3D (`[x, y, z]` en metros) del lienzo o estación.
      // En Three.js, `obj.position` es relativa a su padre; `getWorldPosition(vector)` calcula
      // la coordenada absoluta real en la escena sumando todas las transformaciones padre.
      const worldPos = new THREE.Vector3();
      if (canvasObj) {
        // Prioridad 1: usar el centro exacto del lienzo.
        canvasObj.getWorldPosition(worldPos);
      } else if (stationObj) {
        // Prioridad 2: si no se halló el lienzo, usar el centro del grupo de la estación.
        stationObj.getWorldPosition(worldPos);
      } else {
        // Respaldo: si el nodo no existiera en el GLB, usar las coordenadas `[x, y, z]` del catálogo.
        worldPos.set(...art.stationPosition);
      }

      // Construimos el paquete de datos enriquecido de la obra: copiamos todos los campos
      // del catálogo (`...art`) y le añadimos la textura GPU y su posición 3D inicial.
      const artworkData = {
        ...art,
        texture: originalTexture,
        worldPosition: worldPos
      };

      // Función que se disparará cuando el visitante haga clic (PC) o complete el Gaze Fuse (VR)
      // sobre cualquiera de las partes de esta obra.
      const handleSelect = () => {
        // Feedback inmediato: reproducimos el sonido sintetizado de clic de BiblioVR.
        SoundFX.playClick();
        // Obtener posición en el espacio mundial en el momento exacto del clic (considera la rotación dinámica del quiosco).
        // Recalcular `currentWorldPos` al instante del clic garantiza que el modal aparezca
        // siempre frente a la posición real actual del cuadro.
        const currentWorldPos = new THREE.Vector3();
        if (canvasObj) {
          canvasObj.getWorldPosition(currentWorldPos);
        } else if (stationObj) {
          stationObj.getWorldPosition(currentWorldPos);
        } else {
          currentWorldPos.set(...art.stationPosition);
        }
        // Notificamos al componente padre (`MuseumScene`) si nos pasó `onSelectArtwork`,
        // enviándole los datos de la obra actualizados con la posición mundial fresca.
        onSelectArtwork?.({
          ...artworkData,
          worldPosition: currentWorldPos
        });
      };

      // Si existe el objeto estación, vincular todos sus hijos para que cualquier clic en el cuadro sea interactivo.
      if (stationObj) {
        // `userData` es el objeto oficial que Three.js reserva en cada `Object3D` para que
        // los desarrolladores guarden información propia (IDs, datos y callbacks de eventos).
        // Guardamos tanto `onClick` (para ratón en PC) como `onSelect` (para GazeReticle en VR).
        stationObj.userData = {
          id: `station-${art.id}`,
          artworkId: art.id,
          artwork: artworkData,
          onClick: handleSelect,
          onSelect: handleSelect
        };

        // Recorremos todas las sub-piezas del cuadro (marco, placa, lienzo, etc.).
        stationObj.traverse((child) => {
          // Solo configuramos interactividad y resaltado sobre mallas reales (`isMesh`).
          if (child.isMesh) {
            // Pegamos los mismos metadatos y callbacks a cada submalla con un `id` único.
            child.userData = {
              id: `artwork-${art.id}-${child.name}`,
              artworkId: art.id,
              artwork: artworkData,
              onClick: handleSelect,
              onSelect: handleSelect
            };
            // Le decimos a `HoverOutline` que, sin importar qué submalla toque la retícula
            // (ej. el marco o la placa), el recuadro azul debe envolver al `stationObj` completo.
            setOutlineRoot(child, stationObj);

            // Registrar para interacción con Gaze Fuse (3.0s) en modo VR.
            // Filtramos para registrar únicamente las superficies principales del cuadro
            // (lienzo, cuadro, placa o marco) y evitar objetos decorativos secundarios.
            const isTargetForReticle =
              child.name === art.canvasNodeName ||
              child.name.includes('lienzo') ||
              child.name.includes('cuadro') ||
              child.name.includes('placa') ||
              child.name.includes('marco');

            // Si cumple el criterio, registramos la malla en `GazeReticle` y la anotamos
            // en `registered` para poder limpiarla cuando este componente se desmonte.
            if (isTargetForReticle) {
              registerMesh?.(child);
              registered.push(child);
            }
          }
        });
      } else if (canvasObj) {
        // En caso de que solo se encuentre el lienzo directamente (sin grupo estación padre),
        // conectamos directamente el lienzo para que no se pierda la interactividad.
        canvasObj.userData = {
          id: `canvas-${art.id}`,
          artworkId: art.id,
          artwork: artworkData,
          onClick: handleSelect,
          onSelect: handleSelect
        };
        // El propio lienzo actúa como raíz para el marco azul de `HoverOutline`.
        setOutlineRoot(canvasObj, canvasObj);
        // Y se registra directamente como objetivo para la retícula VR.
        registerMesh?.(canvasObj);
        registered.push(canvasObj);
      }
    });

    // 3. Los botones de pared "Referencias" y "Menú" ya no están modelados en el GLB: solo hay
    //    anclas vacías y WixarikaWallButtons dibuja encima el botón estándar del museo.
    //    (Así mantienen la misma tipografía, color azul de enfoque y legibilidad que los menús 3D).

    // 4. Mapeo de los 4 recuadros en muro y platillos sobre mesas para Gastronomía Tradicional.
    // Instanciamos un cargador de imágenes de Three.js para convertir las fotos `.jpg/.png`
    // de cada platillo en objetos `THREE.Texture` utilizables sobre superficies 3D.
    const textureLoader = new THREE.TextureLoader();
    // Permitimos solicitudes CORS anónimas para que WebGL no bloquee la lectura de píxeles
    // de texturas servidas desde otro origen o CDN si alguna vez se alojaran externamente.
    textureLoader.setCrossOrigin('anonymous');

    // Iteramos por cada uno de los 4 platillos del pabellón gastronómico.
    WIXARIKA_GASTRONOMY_DISHES.forEach((dish) => {
      // Cada platillo tiene DOS lugares interactivos en el museo:
      // 1) Su cuadro colgado en el muro (`recuadroObj` completo y su `canvasObj` interno).
      // 2) Su representación física sobre la mesa (`tableStationObj` y la malla `tableDishObj`).
      const recuadroObj = scene.getObjectByName(dish.recuadroNodeName);
      const canvasObj = scene.getObjectByName(dish.canvasNodeName);
      const tableStationObj = scene.getObjectByName(dish.tableStationName);
      const tableDishObj = scene.getObjectByName(dish.tableDishNodeName);

      // Cargar la textura auténtica provista por el usuario de forma asíncrona.
      if (dish.image) {
        // `textureLoader.load(url, onLoad, onProgress, onError)` descarga la foto en segundo
        // plano sin congelar la app y ejecuta el callback `onLoad(tex)` al terminar.
        textureLoader.load(
          dish.image,
          (tex) => {
            // ¡Detalle clave de color en Three.js! Las fotografías normales están codificadas
            // en espacio de color sRGB; indicar `SRGBColorSpace` evita que se vean lavadas
            // o demasiado claras bajo la iluminación físicamente correcta de Three.js.
            tex.colorSpace = THREE.SRGBColorSpace;
            // Aplicamos las mismas mejoras de nitidez (anisotropía + mipmaps) que en el Paso 1.
            tex.anisotropy = maxAnisotropy;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = true;
            tex.needsUpdate = true;

            // Texturizar el cuadro en el muro.
            if (canvasObj?.material) {
              // Obtenemos el material base (si es arreglo, tomamos el primero).
              const baseMat = Array.isArray(canvasObj.material) ? canvasObj.material[0] : canvasObj.material;
              // Clonamos el material (`baseMat.clone()`) antes de cambiarle `.map`!
              // ¿Por qué? Porque en un `.glb` varios objetos suelen compartir la MISMA instancia
              // de material; si no clonáramos, cambiaríamos la textura de otros cuadros por accidente.
              const mat = baseMat.clone();
              mat.map = tex;
              mat.needsUpdate = true;
              // Reemplazamos el material del lienzo por nuestro clon ya texturizado.
              canvasObj.material = mat;
            }

            // Texturizar el plato sobre la mesa (misma técnica segura de clonación).
            if (tableDishObj?.material) {
              const baseMat = Array.isArray(tableDishObj.material) ? tableDishObj.material[0] : tableDishObj.material;
              const mat = baseMat.clone();
              mat.map = tex;
              mat.needsUpdate = true;
              tableDishObj.material = mat;
            }
          },
          // Segundo callback (`onProgress`): no necesitamos barra de progreso individual por foto.
          undefined,
          // Tercer callback (`onError`): si la imagen fallara al cargar, avisamos en consola sin romper el museo.
          (err) => console.warn(`[MuseumModel] Error cargando textura para ${dish.title}:`, err)
        );
      }

      // Obtener posición del mundo 3D para anclar correctamente la ficha flotante del platillo.
      const worldPos = new THREE.Vector3();
      if (canvasObj) {
        canvasObj.getWorldPosition(worldPos);
      } else if (recuadroObj) {
        recuadroObj.getWorldPosition(worldPos);
      } else {
        // Si ninguno de los dos nodos apareciera en el GLB, caemos a la posición de respaldo.
        worldPos.set(...dish.stationPosition);
      }

      // Paquete de datos culturales del platillo + su coordenada 3D en el mundo.
      const dishArtworkData = {
        ...dish,
        worldPosition: worldPos
      };

      // Manejador que se ejecuta al hacer clic o mirar fijamente (VR) ya sea el cuadro en el
      // muro O el plato en la mesa: ambos abren la misma ficha cultural del platillo.
      const handleSelectDish = () => {
        // Reproducimos el efecto de sonido de clic para dar confirmación auditiva.
        SoundFX.playClick();
        // Recalculamos la posición mundial actual en el momento exacto de la selección.
        const currentWorldPos = new THREE.Vector3();
        if (canvasObj) {
          canvasObj.getWorldPosition(currentWorldPos);
        } else if (recuadroObj) {
          recuadroObj.getWorldPosition(currentWorldPos);
        } else {
          currentWorldPos.set(...dish.stationPosition);
        }
        // Disparamos el callback hacia `MuseumScene` para mostrar la ficha informativa.
        onSelectArtwork?.({
          ...dishArtworkData,
          worldPosition: currentWorldPos
        });
      };

      // Interactividad en el recuadro en muro: conectamos el grupo y todas sus submallas.
      if (recuadroObj) {
        recuadroObj.userData = {
          id: `recuadro-${dish.id}`,
          artworkId: dish.id,
          artwork: dishArtworkData,
          onClick: handleSelectDish,
          onSelect: handleSelectDish
        };
        // Recorremos cada malla del recuadro para habilitar clic, Gaze VR y marco azul.
        recuadroObj.traverse((child) => {
          if (child.isMesh) {
            child.userData = {
              id: `recuadro-${dish.id}-${child.name}`,
              artworkId: dish.id,
              artwork: dishArtworkData,
              onClick: handleSelectDish,
              onSelect: handleSelectDish
            };
            // El marco azul envolverá el recuadro completo del muro.
            setOutlineRoot(child, recuadroObj);
            // Registramos la malla en la retícula VR y la guardamos para limpieza posterior.
            registerMesh?.(child);
            registered.push(child);
          }
        });
      }

      // Interactividad en el platillo de mesa: misma lógica para que el visitante también
      // pueda abrir la ficha apuntando o haciendo clic directamente sobre la comida en la mesa.
      if (tableStationObj) {
        tableStationObj.userData = {
          id: `table-dish-${dish.id}`,
          artworkId: dish.id,
          artwork: dishArtworkData,
          onClick: handleSelectDish,
          onSelect: handleSelectDish
        };
        tableStationObj.traverse((child) => {
          if (child.isMesh) {
            child.userData = {
              id: `table-dish-${dish.id}-${child.name}`,
              artworkId: dish.id,
              artwork: dishArtworkData,
              onClick: handleSelectDish,
              onSelect: handleSelectDish
            };
            // El marco azul envolverá la estación completa del platillo sobre la mesa.
            setOutlineRoot(child, tableStationObj);
            // Registramos la malla para Gaze Fuse VR y la anotamos para desregistro al desmontar.
            registerMesh?.(child);
            registered.push(child);
          }
        });
      }
    });

    // Función de limpieza ("cleanup") de `useEffect`:
    // React la ejecuta automáticamente justo antes de re-ejecutar el efecto o cuando
    // `MuseumModel` se desmonta. Aquí damos de baja todas las mallas que registramos
    // en la retícula VR para no dejar referencias fantasma ni duplicados en el raycaster.
    return () => {
      if (unregisterMesh) {
        registered.forEach((mesh) => unregisterMesh(mesh));
      }
    };
    // Arreglo de dependencias: el efecto solo vuelve a correr si cambia la escena 3D,
    // el contexto WebGL o alguno de los callbacks recibidos por props.
  }, [scene, gl, onSelectArtwork, registerMesh, unregisterMesh]);

  // --------------------------------------------------------------------------
  // 4. MANEJADOR DE CLICS CON RATÓN / PANTALLA TÁCTIL (MODO PC / 2D)
  // --------------------------------------------------------------------------

  // Manejador de clics directos del puntero/ratón en modo computadora.
  // Usa onClick (en lugar de onPointerDown) y filtra arrastres de OrbitControls para
  // no interceptar nunca clics sobre botones de menús flotantes situados al frente.
  const handleArtworkClick = (e) => {
    // `e.delta` es la distancia en píxeles que se movió el puntero entre `pointerdown` y `pointerup`.
    // Si el usuario arrastró más de 8 píxeles, estaba girando la cámara con `OrbitControls`,
    // NO haciendo clic en un cuadro: ignoramos el evento para no abrir fichas por error.
    if (e.delta > 8) return;
    // Detenemos la propagación del evento 3D en React Three Fiber para que objetos
    // situados detrás del cuadro golpeado no reciban este mismo clic.
    e.stopPropagation?.();
    // Comenzamos en la malla exacta que tocó el rayo del ratón (`e.object`) y subimos
    // hacia arriba en la jerarquía (`curr = curr.parent`) hasta encontrar el primer
    // nodo que tenga un `userData.onClick` o hasta llegar a la raíz `scene`.
    let curr = e.object;
    while (curr && curr !== scene) {
      // Si este nodo tiene manejador de clic asignado, lo ejecutamos y terminamos!
      if (curr.userData?.onClick) {
        curr.userData.onClick();
        return;
      }
      // Si no, subimos al nodo padre en el grafo 3D.
      curr = curr.parent;
    }
  };

  // --------------------------------------------------------------------------
  // 5. RENDERIZADO EN REACT THREE FIBER (`<primitive>`)
  // --------------------------------------------------------------------------
  // `<primitive>` es el puente especial de React Three Fiber que inserta un objeto
  // ya construido en Three.js (nuestra `scene` del GLB) directamente en el árbol JSX:
  // - `ref={group}`: enlaza nuestra referencia React con el objeto raíz.
  // - `object={scene}`: le entrega el grafo 3D completo cargado por `useGLTF`.
  // - `position={[0, 0, 0]}`: coloca el origen `[x, y, z]` del museo en el centro exacto del mundo.
  // - `dispose={null}`: impide que R3F destruya geometrías/texturas cacheadas por `useGLTF`
  //   si el componente se desmonta temporalmente (permite re-montajes instantáneos).
  // - `onClick={handleArtworkClick}`: conecta los clics de puntero de cualquier malla hija.
  return (
    <primitive
      ref={group}
      object={scene}
      position={[0, 0, 0]}
      dispose={null}
      onClick={handleArtworkClick}
    />
  );
}

// Exportación por defecto para permitir importarlo tanto como `import MuseumModel from ...`
// como por nombre (`import { MuseumModel } from ...`).
export default MuseumModel;
