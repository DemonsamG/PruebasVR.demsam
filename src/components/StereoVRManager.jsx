/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Renderizado Estereoscópico Side-by-Side y Shader Cardboard en Three.js
 * Archivo: src/components/StereoVRManager.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio avanzado! Hoy vamos a construir desde cero
 * nuestro propio motor de Realidad Virtual estereoscópica para visores tipo Google
 * Cardboard / Homido Grab, con renderizado doble (ojo izquierdo y ojo derecho) y un
 * shader GLSL personalizado de distorsión óptica de lentes.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * - En Android con Chrome, el navegador ofrece WebXR nativo (`WebXRManager.jsx`), que
 *   se encarga automáticamente de dividir la pantalla y compensar los lentes del visor.
 * - Pero en iPhone (iOS / Safari) y en otros navegadores sin WebXR nativo, si queremos
 *   que cualquier visitante de la biblioteca pueda meter su celular en un visor Cardboard
 *   y vivir el Museo Virtual Wixárika en 3D real, debemos hacerlo nosotros mismos.
 * - `StereoVRManager` toma el control del bucle de renderizado de React Three Fiber
 *   (`useFrame(..., 1)`) y en cada fotograma hace un proceso de 2 pasos (post-procesado):
 *     1. Dibuja la escena 3D dos veces en texturas fuera de pantalla (`WebGLRenderTarget`):
 *        una desde el ojo izquierdo (`-eyeSep / 2`) y otra desde el ojo derecho (`+eyeSep / 2`).
 *     2. Dibuja un plano a pantalla completa con un `ShaderMaterial` GLSL que centra cada
 *        imagen frente a su lente físico, aplica distorsión de barril (para cancelar la
 *        curvatura convexa de los lentes de plástico/vidrio), agrega una línea negra central
 *        y una viñeta suave en los bordes.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Estereoscopía y distancia interpupilar (IPD, `eyeSep = 0.064 m` = 64 mm): cómo se
 *    logra la sensación real de profundidad 3D desplazando ligeramente la cámara entre ojos.
 * 2. Renderizado fuera de pantalla (`THREE.WebGLRenderTarget`) con antialiasing MSAA
 *    (`samples: 4`) y ajuste dinámico de resolución para no saturar la GPU móvil.
 * 3. Conversión entre píxeles CSS, píxeles físicos (`pixelRatio`) y milímetros reales
 *    de pantalla (`computeLensLayout`) para alinear las imágenes con los lentes del visor.
 * 4. Shaders GLSL (`vertexShader` + `fragmentShader`) en Three.js: `uniforms`, `varying`,
 *    modelo de distorsión radial de Brown-Conrady (`k1`, `k2`), `texture2D`, `smoothstep`,
 *    y directivas `#include <tonemapping_fragment>` / `#include <colorspace_fragment>`.
 * 5. Prioridad de `useFrame(..., 1)` en React Three Fiber: pasar `1` como segundo
 *    argumento desactiva el render automático de R3F y nos cede el control total del cuadro.
 * 6. Liberación de memoria de GPU (`dispose()`) en el cleanup de `useEffect`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Se monta en `src/components/MuseumScene.jsx` (`{vrMode && !isWebXRSession && <StereoVRManager />}`)
 *   y en `src/components/Scene.jsx`, y se re-exporta en `src/components/index.js`.
 * - Trabaja en pareja con `VRDeviceOrientation.jsx`: aquel gira la cámara según el
 *   giroscopio del celular, y este archivo renderiza los dos ojos desde esa cámara.
 * - `VIEWER_PROFILE` y `computeLensLayout` se prueban con Vitest en
 *   `src/components/StereoVRManager.test.js`.
 * ============================================================================
 */

// Importamos `useFrame` (para tomar el control del bucle de renderizado con prioridad 1)
// y `useThree` (para acceder al renderizador WebGL `gl`) desde React Three Fiber.
import { useFrame, useThree } from '@react-three/fiber';

// Importamos los hooks de React:
// - `useEffect`: para liberar memoria de GPU (`dispose`) cuando salimos del modo visor.
// - `useMemo`: para crear una sola vez los render targets, cámaras, shader y plano de composición.
// - `useRef`: para reutilizar vectores/cuaterniones temporales en cada cuadro sin crear basura.
import { useEffect, useMemo, useRef } from 'react';

// Importamos Three.js para crear cámaras, render targets, shaders, geometrías y vectores.
import * as THREE from 'three';

/**
 * Parámetros del visor (estilo Google Cardboard v2 / Homido Grab).
 * Se usan solo en el modo visor propio (iPhone y navegadores sin WebXR); en Android con
 * Chrome la vista la dibuja el WebXR nativo con su propio perfil de visor.
 */
// Exportamos el perfil óptico como constante para compartirlo con las pruebas unitarias.
export const VIEWER_PROFILE = {
  interLensMm: 60, // distancia entre los centros de las dos imágenes (antes 64; se juntaron un poco a pedido del equipo)
  screenToLensMm: 39, // distancia de la pantalla a los lentes en milímetros
  k1: 0.34, // primer coeficiente radial (r²) de distorsión de barril de los lentes
  k2: 0.55, // segundo coeficiente radial (r⁴) de distorsión de barril de los lentes
  eyeFovDeg: 100, // campo de visión (Field of View) en grados renderizado por cada ojo
  cssPxPerMm: 6.3 // densidad típica de un celular en píxeles CSS por milímetro (~160 por pulgada)
};

/**
 * Posición de los centros de los lentes en píxeles del búfer (no CSS): three.js dibuja el
 * búfer con pixelRatio aplicado, así que todo se convierte con ese factor.
 */
// Función pura y exportada (fácil de probar en Vitest) que calcula en píxeles reales
// del búfer WebGL el tamaño total y las coordenadas `[x, y]` exactas del centro del lente
// izquierdo y del lente derecho.
export function computeLensLayout({
  cssWidth,
  cssHeight,
  pixelRatio = 1,
  cssPxPerMm = VIEWER_PROFILE.cssPxPerMm,
  interLensMm = VIEWER_PROFILE.interLensMm
}) {
  // Convertimos el ancho CSS a píxeles reales del búfer de dibujo (multiplicando por DPR).
  const width = cssWidth * pixelRatio;
  // Convertimos el alto CSS a píxeles reales del búfer de dibujo.
  const height = cssHeight * pixelRatio;
  // Escalamos la densidad de píxeles por milímetro al espacio del búfer.
  const pxPerMm = cssPxPerMm * pixelRatio;
  // La mitad de la separación entre lentes (en píxeles del búfer) respecto al centro de la pantalla.
  const halfLens = (interLensMm / 2) * pxPerMm;
  // Devolvemos las dimensiones y los dos centros ópticos simétricos a izquierda y derecha del eje central.
  return {
    width,
    height,
    pxPerMm,
    // Lente izquierdo: a la izquierda del centro horizontal (`width / 2 - halfLens`), centrado en vertical.
    left: [width / 2 - halfLens, height / 2],
    // Lente derecho: a la derecha del centro horizontal (`width / 2 + halfLens`), centrado en vertical.
    right: [width / 2 + halfLens, height / 2]
  };
}

// ============================================================================
// SHADER DE VÉRTICES (Vertex Shader en lenguaje GLSL)
// ============================================================================
// Se ejecuta para cada una de las 4 esquinas de nuestro plano de pantalla completa (`PlaneGeometry(2, 2)`):
// - `varying vec2 vUv`: pasa las coordenadas de textura UV (de `0.0` a `1.0` en X e Y) al shader de fragmentos.
// - `gl_Position = vec4(position.xy, 0.0, 1.0)`: coloca las esquinas directamente en coordenadas
//   de clip `[-1, +1]`, cubriendo el 100% del lienzo sin necesidad de multiplicar matrices de cámara.
const distortionVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// ============================================================================
// SHADER DE FRAGMENTOS (Fragment Shader en lenguaje GLSL)
// ============================================================================
// Se ejecuta para CADA PÍXEL de la pantalla final y compone ambos ojos con corrección óptica:
// Compone ambos ojos en pantalla: centra cada imagen en su lente, aplica distorsión de barril
// (compensa la curvatura de los lentes) y deja en negro lo que queda fuera del campo de visión
// RECTANGULAR de cada ojo. Al pasar ese rectángulo por la distorsión, en pantalla queda un
// rectángulo con bordes curvos que llena casi toda la mitad de la pantalla: la misma forma que
// dibuja el modo Cardboard nativo de Android (antes se recortaba en círculo y se veía menos imagen).
//
// Explicación paso a paso de lo que hace el código GLSL de abajo:
// 1. `uniforms`: variables que JavaScript envía a la GPU en cada fotograma:
//    - `tLeft` / `tRight`: las dos texturas 2D donde acabamos de dibujar la escena para cada ojo.
//    - `uResolution`: ancho y alto del búfer en píxeles.
//    - `uLensLeft` / `uLensRight`: centros ópticos `[x, y]` de cada lente en píxeles.
//    - `uPxPerMm` y `uScreenToLensMm`: conversión física de píxeles a distancia focal en milímetros.
//    - `uK1` y `uK2`: coeficientes de distorsión de barril del lente Cardboard.
//    - `uTanHalfFov`: tangente de la mitad del ángulo de visión (50° → `tan(50°)`).
// 2. Coordenadas del píxel (`frag = vUv * uResolution`): decide si estamos en la mitad izquierda
//    (`isLeft`) o derecha (`halfW`), elige su centro de lente (`lens`) y pinta en negro la línea
//    divisoria central de 2 px (`abs(frag.x - halfW) < 2.0`) para evitar que un ojo vea la imagen del otro.
// 3. Modelo óptico de distorsión de barril:
//    - `t`: vector desde el centro del lente hasta el píxel actual expresado como tangente óptica.
//    - `r2 = dot(t, t)`: distancia radial al cuadrado (`x² + y²`).
//    - `w = t * (1.0 + uK1 * r2 + uK2 * r2 * r2)`: aplica la fórmula de Brown-Conrady para
//      pre-deformar la imagen de modo que al verla a través de los lentes curvos las líneas se vean rectas.
// 4. Recorte rectangular (`edge = max(abs(w.x), abs(w.y))`): si el punto distorsionado sale de
//    `uTanHalfFov`, se pinta negro puro y termina (`return`).
// 5. Muestreo y viñeta:
//    - Convierte `w` a coordenadas UV `[0, 1]` y lee el color con `texture2D(tLeft/tRight, uv)`.
//    - `vignette` oscurece suavemente el último 5% del borde (de `0.95` a `1.0` de `uTanHalfFov`) con `smoothstep`.
// 6. `#include <tonemapping_fragment>` y `#include <colorspace_fragment>`: fragmentos internos
//    de Three.js que aplican el mapeo tonal y la conversión final a espacio de color sRGB.
const distortionFragment = /* glsl */ `
  uniform sampler2D tLeft;
  uniform sampler2D tRight;
  uniform vec2 uResolution;
  uniform vec2 uLensLeft;
  uniform vec2 uLensRight;
  uniform float uPxPerMm;
  uniform float uScreenToLensMm;
  uniform float uK1;
  uniform float uK2;
  uniform float uTanHalfFov;
  varying vec2 vUv;

  void main() {
    vec2 frag = vUv * uResolution;
    float halfW = uResolution.x * 0.5;
    bool isLeft = frag.x < halfW;
    vec2 lens = isLeft ? uLensLeft : uLensRight;

    // Línea divisoria negra de 2 px entre ambos ojos
    if (abs(frag.x - halfW) < 2.0) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // Tangente del ángulo de visión en la pantalla (mm desde el centro del lente / distancia al lente)
    vec2 t = (frag - lens) / uPxPerMm / uScreenToLensMm;
    float r2 = dot(t, t);
    // Distorsión de barril: tangente en el mundo virtual
    vec2 w = t * (1.0 + uK1 * r2 + uK2 * r2 * r2);
    // Borde del campo de visión rectangular del ojo (en tangentes del mundo virtual)
    float edge = max(abs(w.x), abs(w.y));

    if (edge > uTanHalfFov) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec2 uv = 0.5 + 0.5 * (w / uTanHalfFov);
    vec4 color = isLeft ? texture2D(tLeft, uv) : texture2D(tRight, uv);

    // Viñeta suave solo en la orilla del área visible (como en Cardboard)
    float vignette = 1.0 - smoothstep(uTanHalfFov * 0.95, uTanHalfFov, edge);
    gl_FragColor = vec4(color.rgb * vignette, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Exportamos el componente `StereoVRManager`.
// Recibe `eyeSep`: separación interpupilar en metros (por defecto `0.064` m = 64 mm, el promedio humano).
export function StereoVRManager({ eyeSep = 0.064 }) {
  // Obtenemos el renderizador WebGL (`gl`) desde React Three Fiber.
  const { gl } = useThree();
  // Vector 2D reutilizable para leer el tamaño CSS actual del canvas (`gl.getSize`).
  const sizeVec = useRef(new THREE.Vector2());

  // Creamos UNA SOLA VEZ (gracias a `useMemo` con `[]`) los recursos de renderizado por ojo:
  // una cámara de perspectiva auxiliar y dos lienzos fuera de pantalla (`WebGLRenderTarget`).
  const eye = useMemo(() => {
    // Campo de visión definido en el perfil del visor (100°).
    const fov = VIEWER_PROFILE.eyeFovDeg;
    // Fábrica para crear cada textura destino (izquierda y derecha) de 1024x1024 inicial:
    // - `samples: 4`: activa MSAA 4x (bordes suaves sin dientes de sierra dentro del visor).
    // - `type: THREE.UnsignedByteType`: 8 bits por canal RGBA (rápido y compatible con iOS).
    // - `depthBuffer: true`: conserva pruebas de profundidad para la escena 3D y `DrawOnTop`.
    const makeTarget = () =>
      new THREE.WebGLRenderTarget(1024, 1024, {
        samples: 4,
        type: THREE.UnsignedByteType,
        depthBuffer: true
      });
    return {
      // Cámara cuadrada (aspect ratio = 1) usada alternadamente para renderizar cada ojo.
      camera: new THREE.PerspectiveCamera(fov, 1, 0.05, 1000),
      // Textura fuera de pantalla para el ojo izquierdo.
      left: makeTarget(),
      // Textura fuera de pantalla para el ojo derecho.
      right: makeTarget(),
      // Pre-calculamos `tan(fov / 2)` una sola vez para enviárselo al shader como constante.
      tanHalfFov: Math.tan(THREE.MathUtils.degToRad(fov / 2))
    };
  }, []);

  // Creamos UNA SOLA VEZ la mini-escena de post-procesado (`composite`) que mezcla `eye.left`
  // y `eye.right` en pantalla aplicando nuestro shader de distorsión de lentes.
  const composite = useMemo(() => {
    // Material GLSL personalizado con todos los `uniforms` iniciales enlazados a las texturas
    // de cada ojo y a los parámetros ópticos del perfil Cardboard.
    const material = new THREE.ShaderMaterial({
      uniforms: {
        tLeft: { value: eye.left.texture },
        tRight: { value: eye.right.texture },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uLensLeft: { value: new THREE.Vector2() },
        uLensRight: { value: new THREE.Vector2() },
        uPxPerMm: { value: 1 },
        uScreenToLensMm: { value: VIEWER_PROFILE.screenToLensMm },
        uK1: { value: VIEWER_PROFILE.k1 },
        uK2: { value: VIEWER_PROFILE.k2 },
        uTanHalfFov: { value: eye.tanHalfFov }
      },
      // Conectamos el shader de vértices y el shader de fragmentos definidos arriba.
      vertexShader: distortionVertex,
      fragmentShader: distortionFragment,
      // Al ser un plano 2D final a pantalla completa, no necesita leer ni escribir profundidad.
      depthTest: false,
      depthWrite: false
    });
    // Plano de 2x2 unidades (de -1 a +1 en X e Y) que cubre toda la pantalla en coordenadas de clip.
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    // Evitamos que Three.js descarte el plano por frustum culling.
    quad.frustumCulled = false;
    // Escena dedicada exclusivamente a dibujar este plano de composición final.
    const scene = new THREE.Scene();
    scene.add(quad);
    // Devolvemos la mini-escena, su material (para actualizar uniforms cada cuadro) y una
    // cámara ortográfica simple que abarca exactamente `[-1, 1]`.
    return { scene, material, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }, [eye]);

  // Efecto de limpieza: cuando el usuario sale del modo visor y este componente se desmonta,
  // liberamos explícitamente la memoria de video (VRAM) de ambos render targets, del shader
  // y de la geometría del plano para no dejar fugas en el celular.
  useEffect(
    () => () => {
      eye.left.dispose();
      eye.right.dispose();
      composite.material.dispose();
      composite.scene.children[0].geometry.dispose();
    },
    [eye, composite]
  );

  // Refs reutilizables para copiar la posición y rotación mundiales de la cámara principal cada cuadro.
  const eyeWorldPos = useRef(new THREE.Vector3());
  const eyeWorldQuat = useRef(new THREE.Quaternion());

  // Bucle de renderizado prioritario (`priority = 1`, ver el último argumento de `useFrame`)
  // exclusivo para el modo visor. En React Three Fiber, cualquier callback con prioridad > 0
  // le dice al motor: "no renderices tú la escena automáticamente; yo me encargo de todo".
  useFrame(({ scene, camera }) => {
    // Consultamos el tamaño actual del lienzo en píxeles CSS.
    gl.getSize(sizeVec.current);
    const cssW = sizeVec.current.x;
    const cssH = sizeVec.current.y;
    // Protección: si el canvas todavía mide 0 (ej. durante transición), saltamos este cuadro.
    if (cssW <= 0 || cssH <= 0) return;

    // Calculamos el tamaño real del búfer y la posición exacta de ambos lentes según el `pixelRatio`.
    const layout = computeLensLayout({ cssWidth: cssW, cssHeight: cssH, pixelRatio: gl.getPixelRatio() });

    // Resolución de cada ojo proporcional a la pantalla (entre 512 px y máximo 1536 px para no saturar la GPU).
    const eyeRes = Math.round(THREE.MathUtils.clamp(layout.height * 1.1, 512, 1536));
    // Solo redimensionamos los render targets si la resolución objetivo cambió (ej. al rotar el teléfono).
    if (eye.left.width !== eyeRes) {
      eye.left.setSize(eyeRes, eyeRes);
      eye.right.setSize(eyeRes, eyeRes);
    }

    // Cámara de cada ojo: misma orientación que la cabeza, desplazada ±IPD/2 en su eje X local.
    // Primero actualizamos la matriz mundial de la cámara principal (que incluye el Camera Rig y giroscopio).
    camera.updateMatrixWorld();
    // Leemos dónde está la cabeza y hacia dónde mira en coordenadas del mundo.
    camera.getWorldPosition(eyeWorldPos.current);
    camera.getWorldQuaternion(eyeWorldQuat.current);
    // Sincronizamos los planos de recorte cercano (`near`) y lejano (`far`) con la cámara principal.
    const eyeCam = eye.camera;
    eyeCam.near = camera.near || 0.05;
    eyeCam.far = camera.far || 1000;
    eyeCam.updateProjectionMatrix();

    // Guardamos el render target previo del renderizador para restaurarlo limpiamente al final.
    const prevTarget = gl.getRenderTarget();
    // Función auxiliar que posiciona `eyeCam` en uno de los ojos y dibuja la escena 3D en su textura.
    const renderEye = (target, offset) => {
      // Partimos desde la posición y orientación exactas de la cabeza.
      eyeCam.position.copy(eyeWorldPos.current);
      eyeCam.quaternion.copy(eyeWorldQuat.current);
      // Desplazamos la cámara a la izquierda (`-eyeSep / 2`) o derecha (`+eyeSep / 2`) en su propio eje X.
      eyeCam.translateX(offset);
      // Actualizamos su matriz mundial antes de dibujar.
      eyeCam.updateMatrixWorld();
      // Redirigimos la salida de WebGL hacia la textura `target` (en vez de la pantalla).
      gl.setRenderTarget(target);
      // Limpiamos el búfer de color y profundidad del render target.
      gl.clear();
      // Dibujamos toda la escena 3D del museo desde la perspectiva de este ojo.
      gl.render(scene, eyeCam);
    };
    // Paso 1A: renderizamos el ojo izquierdo.
    renderEye(eye.left, -eyeSep / 2);
    // Paso 1B: renderizamos el ojo derecho.
    renderEye(eye.right, eyeSep / 2);

    // Paso 2: Composición final en pantalla con distorsión de lentes y bordes negros.
    // Actualizamos los uniforms del shader con las dimensiones y posiciones de lentes de este cuadro.
    const u = composite.material.uniforms;
    u.uResolution.value.set(layout.width, layout.height);
    u.uLensLeft.value.set(layout.left[0], layout.left[1]);
    u.uLensRight.value.set(layout.right[0], layout.right[1]);
    u.uPxPerMm.value = layout.pxPerMm;

    // Volvemos a apuntar WebGL a la pantalla real (`null`).
    gl.setRenderTarget(null);
    // Desactivamos cualquier recorte scissor activo y abrimos el viewport al 100% del canvas.
    gl.setScissorTest(false);
    gl.setViewport(0, 0, cssW, cssH);
    // Limpiamos la pantalla.
    gl.clear();
    // Dibujamos el plano con el shader de distorsión, que muestra ambos ojos listos para el visor.
    gl.render(composite.scene, composite.camera);
    // Restauramos el render target previo para dejar a WebGL en su estado original.
    gl.setRenderTarget(prevTarget);
  }, 1);

  // Este componente no renderiza elementos JSX visibles; su trabajo ocurre en el bucle WebGL.
  return null;
}
