#!/usr/bin/env node
/**
 * ============================================================================
 * 🎬 BIENVENIDOS AL TUTORIAL: GENERADOR PROCEDURAL DEL MUSEO WIXÁRIKA v16 (.GLB)
 * ============================================================================
 *
 * ¡Hola! Si alguna vez te preguntaste cómo se modifica y enriquece un escenario
 * 3D completo (un archivo `.glb`) directamente desde código JavaScript sin abrir
 * Blender a mano cada vez, este archivo es la clase magistral perfecta.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Este script de Node.js toma el modelo 3D base `public/museo_wixarika_v15.glb`
 * (sin modificar ni tocar las versiones anteriores v14 y v15) y genera una nueva
 * versión lista para producción: `public/museo_wixarika_v16.glb`.
 *
 * En lugar de editar manualmente decenas de piezas en un editor 3D, aquí
 * automatizamos con precisión milimétrica la arquitectura, los letreros, los
 * logos institucionales, los cuadros, las bancas y la utilería cultural sobre
 * las mesas del Museo Virtual Wixárika (pensado para visitantes de biblioteca,
 * incluidos adultos mayores, por eso cuidamos mucho la legibilidad y contraste).
 *
 * 🧠 CONCEPTOS CLAVE QUE APRENDERÁS EN ESTE EPISODIO:
 * 1. Node.js moderno (ESM): módulos `fs`, `path`, `fileURLToPath` y manejo de
 *    datos binarios con `Buffer` y `TypedArray`.
 * 2. Anatomía interna del formato glTF 2.0 binario (`.glb`):
 *    - Cabecera de 12 bytes (`magic = "glTF"`, `version = 2`, longitud total).
 *    - Chunk 0 (`JSON`): árbol de escena (`nodes`), `meshes`, `materials`,
 *      `textures`, `images`, `bufferViews` y `accessors`.
 *    - Chunk 1 (`BIN\0`): los bytes crudos de vértices, normales, UVs e imágenes.
 *    - Alineación obligatoria a múltiplos de 4 bytes (padding).
 * 3. Three.js desde el servidor (sin navegador): creación procedural de
 *    geometrías (`BoxGeometry`, `PlaneGeometry`, `LatheGeometry`, `CylinderGeometry`,
 *    `CapsuleGeometry`, `SphereGeometry`, `ConeGeometry`, `CircleGeometry`),
 *    texto 3D extruido (`FontLoader` + `TextGeometry`), orientación con
 *    cuaterniones (`Quaternion`, `Euler`, `Object3D.lookAt`) y mapeo UV.
 * 4. Geometría 3D en una sala circular: cómo ubicar objetos con coordenadas
 *    polares `(radio * cos(θ), altura Y, radio * sin(θ))` mirando hacia el centro.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Entrada: lee `public/museo_wixarika_v15.glb` y 4 texturas en `public/texturas/`.
 * - Salida: escribe `public/museo_wixarika_v16.glb`.
 * - Consumo en la app: `src/services/museumModelLoader.js` descarga este `.glb`
 *   (recuerda subir el parámetro de caché `?v=` allí cada vez que regeneres el
 *   archivo ejecutando `node scripts/generate_museo_glb_v16.js`).
 * - Interactividad en React Three Fiber: ciertos nodos creados aquí llevan
 *   nombres exactos que la app busca al cargar el modelo:
 *     * `cuadro_bienvenida_ojo_de_dios` -> abre la ficha interactiva del tsikuri.
 *     * `boton_bienvenida_acerca_de` y `boton_bienvenida_menu` -> anclas vacías
 *       donde `WixarikaWallButtons.jsx` monta botones 2D accesibles.
 *
 * 🏛️ RESUMEN DE CAMBIOS IMPLEMENTADOS (PROPUESTA 1 + MEJORAS v16):
 * Implementa la Propuesta 1 en la sección de Bienvenida / Kalihuey (+Z),
 * ubicada detrás del menú flotante (Z = 3.75m) sin ninguna colisión:
 *
 * 1. Reorganización de pilastras de Bienvenida (+Z):
 *   • Oculta la pilastra central (estela_pilastra_1 en +90°) para despejar el portal.
 *   • Agrega 2 pilastras simétricas a +75° y +105° (altura completa 5.40m con capitel
 *     turquesa y base de madera) que dividen el cuadrante en 3 vanos arquitectónicos de 30°.
 *
 * 2. Vano Central (+90°): Portal Ceremonial del Kalihuey + Logo Institucional ITT:
 *   • Marco arquitectónico en cantera labrada con bases, cornisa de madera oscura y filetes dorados.
 *   • Puerta doble ceremonial en madera oscura (mat_madera_oscura.036) con filetes
 *     geométricos en turquesa y oro ceremonial más manijas verticales doradas.
 *   • Encima del dintel: logo oficial del Instituto Tecnológico de Tepic (ITT) a escala compacta.
 *
 * 3. Vano Izquierdo (+60°, izquierda desde el centro mirando a +Z):
 *   • Logo oficial del CECAN Nayarit en la parte superior del muro.
 *   • Cuadro enmarcado en madera oscura y oro con la ilustración del ojo de Dios (tsikuri)
 *     de Chapela (2021, p. 10). En la app abre su ficha como los demás cuadros.
 *   • Banca baja de madera oscura junto al zoclo (sin placa dorada inferior).
 *
 * 4. Vano Derecho (+120°, derecha desde el centro mirando a +Z):
 *   • Logo mejorado sin fondo de la Biblioteca Pública Central Estatal Solón Argüello arriba.
 *   • Cuadro gemelo en cantera con la palabra 3D monumental "BIENVENIDOS"
 *     enmarcada por filetes dorados con rombo turquesa arriba y abajo,
 *     y banca baja de madera oscura simétrica (sin placa dorada inferior).
 *
 * 5. Además, en secciones 3.4 a 3.9:
 *   • Anclas para botones de pared, utilería gastronómica y ceremonial en mesas,
 *     ajuste de nichos al ras del zoclo, limpieza visual en Takutsi Nakawe y
 *     placas de nombre más grandes, gruesas y luminosas en Deidades, Fiestas y Gastronomía.
 */

// ============================================================================
// SECCIÓN 0: IMPORTACIONES Y CONFIGURACIÓN DE RUTAS (NODE.JS + THREE.JS)
// ============================================================================

// `fs` (File System) es el módulo nativo de Node.js para leer y escribir archivos en disco.
import fs from 'fs';
// `path` nos ayuda a construir rutas de carpetas compatibles con Windows, Mac y Linux.
import path from 'path';
// En módulos ES (`import`/`export`) no existen `__filename` ni `__dirname` por defecto;
// `fileURLToPath` convierte la URL `file:///...` del script en una ruta normal del sistema.
import { fileURLToPath } from 'url';
// Importamos toda la librería Three.js bajo el alias `THREE` para crear geometrías y matemáticas 3D.
import * as THREE from 'three';
// `FontLoader` parsea archivos de tipografía JSON compatibles con Three.js (formato typeface.json).
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
// `TextGeometry` convierte una cadena de texto en una malla 3D con volumen (extrusión).
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';

// Reconstruimos las clásicas constantes de ruta en formato ES Modules:
// 1) Ruta absoluta de este archivo (`.../scripts/generate_museo_glb_v16.js`).
const __filename = fileURLToPath(import.meta.url);
// 2) Carpeta que contiene este script (`.../scripts`).
const __dirname = path.dirname(__filename);
// 3) Carpeta raíz del proyecto (subimos un nivel con `'..'`).
const rootDir = path.resolve(__dirname, '..');

// Definimos todas las rutas de entrada y salida relativas a la raíz del proyecto:
// Modelo 3D base (v15) que leeremos sin modificarlo.
const inputPath = path.resolve(rootDir, 'public', 'museo_wixarika_v15.glb');
// Archivo final (v16) que escribiremos al terminar el script.
const outputPath = path.resolve(rootDir, 'public', 'museo_wixarika_v16.glb');
// Ilustración del Ojo de Dios (tsikuri) que irá enmarcada en el vano izquierdo.
const ojoDeDiosTexturePath = path.resolve(rootDir, 'public', 'texturas', 'ojo_de_dios_bienvenida.jpg');
// Logo PNG transparente del Instituto Tecnológico de Tepic (encima del portal central).
const ittLogoPath = path.resolve(rootDir, 'public', 'texturas', 'logo_itt_bienvenida.png');
// Logo PNG transparente del CECAN Nayarit (arriba del cuadro del Ojo de Dios).
const cecanLogoPath = path.resolve(rootDir, 'public', 'texturas', 'logo_cecan_bienvenida.png');
// Logo PNG transparente de la Biblioteca Pública Central Estatal Solón Argüello.
const solonLogoPath = path.resolve(rootDir, 'public', 'texturas', 'logo_solon_arguello_bienvenida.png');

// Validación temprana ("fail fast"): antes de hacer trabajo pesado, comprobamos con un bucle
// `for...of` que el GLB base y las 4 texturas realmente existan en el disco.
for (const reqPath of [inputPath, ojoDeDiosTexturePath, ittLogoPath, cecanLogoPath, solonLogoPath]) {
  // Si falta algún archivo, mostramos un error claro y salimos con código 1 (error).
  if (!fs.existsSync(reqPath)) {
    console.error(`Error: No se encontró el archivo requerido en ${reqPath}`);
    process.exit(1);
  }
}

// Mensajes informativos en consola para seguir el progreso paso a paso al ejecutar el script.
console.log('=== Generando Museo Wixárika v16 (Propuesta 1 en Bienvenida / Kalihuey) ===');
console.log(`Cargando base: ${inputPath}`);

// ============================================================================
// LECTURA Y DESEMPAQUETADO BINARIO DEL ARCHIVO GLB BASE (glTF 2.0)
// ============================================================================
// Un archivo `.glb` (Binary glTF) tiene esta estructura exacta en bytes:
//   [Bytes 0..11]  Cabecera global (12 bytes):
//                    - 0..3:  texto ASCII "glTF" (magic)
//                    - 4..7:  entero uint32 Little-Endian con versión (debe ser 2)
//                    - 8..11: entero uint32 Little-Endian con tamaño total del archivo
//   [Bytes 12..19] Cabecera del Chunk 0 (JSON):
//                    - 12..15: longitud en bytes del JSON (`c0Len`)
//                    - 16..19: tipo de chunk ("JSON")
//   [Bytes 20..20+c0Len-1] Texto UTF-8 del documento JSON glTF.
//   [Después]      Cabecera del Chunk 1 (BIN, 8 bytes: longitud `c1Len` + "BIN\0")
//                  seguida por todos los bytes binarios (vértices, texturas, etc.).

// Leemos todo el archivo `.glb` a memoria como un `Buffer` (arreglo de bytes crudos).
const data = fs.readFileSync(inputPath);
// Leemos los primeros 4 bytes como texto UTF-8; debe decir exactamente "glTF".
const magic = data.toString('utf8', 0, 4);
// Leemos un entero sin signo de 32 bits en orden Little-Endian (LE) en el byte 4: la versión.
const version = data.readUInt32LE(4);
// En el byte 12 está la longitud en bytes del Chunk 0 (la parte JSON del archivo).
const c0Len = data.readUInt32LE(12);

// Comprobamos que el archivo realmente sea un glTF binario versión 2 antes de parsearlo.
if (magic !== 'glTF' || version !== 2) {
  console.error('Error: El archivo no es un glTF binario v2 válido.');
  process.exit(1);
}

// Extraemos la cadena JSON empezando en el byte 20 (12 de cabecera global + 8 de cabecera de chunk 0).
const jsonStr = data.toString('utf8', 20, 20 + c0Len);
// Convertimos el texto JSON en un objeto JavaScript manipulable (`gltf.nodes`, `gltf.meshes`, etc.).
const gltf = JSON.parse(jsonStr);

// Calculamos dónde comienza el Chunk 1 (el bloque binario BIN), justo al terminar el Chunk 0.
const c1Offset = 20 + c0Len;
// Leemos la longitud en bytes del contenido binario (los primeros 4 bytes de la cabecera del Chunk 1).
const c1Len = data.readUInt32LE(c1Offset);
// Copiamos los bytes puros del bloque BIN (saltando los 8 bytes de su cabecera: 4 longitud + 4 tipo).
// Usamos `let` porque iremos concatenando más bytes conforme agreguemos nuevas mallas e imágenes.
let binBuffer = Buffer.from(data.subarray(c1Offset + 8, c1Offset + 8 + c1Len));

// Creamos un atajo directo al arreglo de nodos de la escena (cada nodo es un objeto/grupo 3D).
const nodes = gltf.nodes;

// --------------------------------------------------------------------------
// Utilidades para inyectar BufferGeometry y texturas al GLB binario
// --------------------------------------------------------------------------

/**
 * Anexa bytes crudos al final de `binBuffer`, garantizando alineación a 4 bytes.
 * ¿Por qué múltiplos de 4? La especificación glTF 2.0 exige que cada `bufferView`
 * y dato flotante de 32 bits (`Float32`, 4 bytes) empiece en un desplazamiento
 * divisible por 4 para que la GPU pueda leerlo directamente sin fallos.
 */
const appendRawBytes = (buf) => {
  // Calculamos cuántos bytes de relleno (0, 1, 2 o 3) faltan para llegar al siguiente múltiplo de 4.
  const alignPad = (4 - (binBuffer.length % 4)) % 4;
  // Si hace falta relleno, concatenamos un Buffer de ceros del tamaño exacto.
  if (alignPad > 0) {
    binBuffer = Buffer.concat([binBuffer, Buffer.alloc(alignPad)]);
  }
  // Guardamos el desplazamiento inicial donde empezarán nuestros nuevos bytes.
  const offset = binBuffer.length;
  // Pegamos los nuevos bytes al final del bloque binario global.
  binBuffer = Buffer.concat([binBuffer, buf]);
  // Devolvemos `offset` (dónde inicia) y `length` (cuánto mide) para registrar el `bufferView`.
  return { offset, length: buf.length };
};

/**
 * Convierte un `TypedArray` de Three.js (por ejemplo `Float32Array` con coordenadas X,Y,Z)
 * en un `Buffer` de Node.js y lo agrega al bloque binario mediante `appendRawBytes`.
 */
const appendBufferData = (typedArray) => {
  // Creamos una vista `Buffer` sobre la memoria subyacente del TypedArray respetando su offset y longitud.
  const newBuf = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
  return appendRawBytes(newBuf);
};

/**
 * Inyecta una BufferGeometry de Three.js como nueva malla en el GLB.
 * flipVForGltf: invierte v = 1 - v para alinear UVs de Three.js con la convención
 * top-left (0,0) de glTF 2.0 cuando se usan texturas 2D.
 *
 * En glTF 2.0, una malla (`mesh`) no guarda los números directamente en el JSON,
 * sino que sigue una cadena de 3 niveles:
 *   `mesh` -> apunta a `accessor` (tipo de dato: VEC3/VEC2, cantidad, min/max)
 *          -> apunta a `bufferView` (rebanada exacta: byteOffset + byteLength)
 *          -> apunta a `buffer[0]` (nuestro `binBuffer` binario).
 */
const addGeometryMeshToGltf = (rawGeom, materialIdx, meshName, { flipVForGltf = false } = {}) => {
  // Si la geometría usa índices (triángulos compartiendo vértices), la convertimos a no-indexada
  // para simplificar la exportación (sin tener que escribir un accessor extra de índices).
  // Si ya es no-indexada, la clonamos para no mutar la geometría original recibida.
  const geom = rawGeom.index ? rawGeom.toNonIndexed() : rawGeom.clone();
  // Las normales indican hacia dónde "mira" cada cara para calcular la iluminación.
  // Si la geometría no trae normales precalculadas, le pedimos a Three.js que las calcule.
  if (!geom.attributes.normal) {
    geom.computeVertexNormals();
  }
  // En Three.js el origen UV (0,0) está abajo a la izquierda; en glTF 2.0 está arriba a la izquierda.
  // Cuando `flipVForGltf` es `true`, invertimos la coordenada V (índices impares 1, 3, 5...) con `1 - v`
  // para que logos e imágenes no salgan de cabeza.
  if (flipVForGltf && geom.attributes.uv) {
    const uvArr = geom.attributes.uv.array;
    for (let i = 1; i < uvArr.length; i += 2) {
      uvArr[i] = 1.0 - uvArr[i];
    }
    // Avisamos a Three.js que el atributo UV fue modificado.
    geom.attributes.uv.needsUpdate = true;
  }
  // Calculamos la caja envolvente (`boundingBox`: puntos `min` y `max` en X, Y, Z).
  // glTF 2.0 EXIGE `min` y `max` en todo accessor de `POSITION` (se usa para frustum culling y colisiones).
  geom.computeBoundingBox();
  const bb = geom.boundingBox;

  // Extraemos los atributos de vértices: posición (X,Y,Z), normal (NX,NY,NZ) y textura (U,V).
  const posAttr = geom.attributes.position;
  const normAttr = geom.attributes.normal;
  const uvAttr = geom.attributes.uv;
  // Cantidad total de vértices de esta geometría.
  const vertCount = posAttr.count;

  // --- 1) Atributo POSITION (coordenadas 3D de cada vértice) ---
  // Escribimos los flotantes de posición en el bloque binario.
  const posSlice = appendBufferData(posAttr.array);
  // El índice del nuevo `bufferView` será la longitud actual del arreglo antes de hacer `.push()`.
  const posBvIdx = gltf.bufferViews.length;
  gltf.bufferViews.push({
    buffer: 0,                   // Apunta al único buffer binario del GLB (índice 0).
    byteOffset: posSlice.offset, // Byte inicial dentro de `binBuffer`.
    byteLength: posSlice.length, // Tamaño total en bytes de los datos de posición.
    target: 34962                // Constante WebGL `ARRAY_BUFFER` (0x8892): indica datos de vértices.
  });
  // Registramos el `accessor` que explica cómo interpretar esos bytes.
  const posAccIdx = gltf.accessors.length;
  gltf.accessors.push({
    bufferView: posBvIdx,
    byteOffset: 0,
    componentType: 5126,        // Constante WebGL `FLOAT` (Float32 de 4 bytes por componente).
    count: vertCount,           // Cuántos vértices hay.
    type: 'VEC3',               // Cada vértice tiene 3 componentes (X, Y, Z).
    min: [bb.min.x, bb.min.y, bb.min.z], // Límites mínimos obligatorios en glTF.
    max: [bb.max.x, bb.max.y, bb.max.z]  // Límites máximos obligatorios en glTF.
  });

  // --- 2) Atributo NORMAL (vectores perpendiculares para sombras y brillos) ---
  const normSlice = appendBufferData(normAttr.array);
  const normBvIdx = gltf.bufferViews.length;
  gltf.bufferViews.push({
    buffer: 0,
    byteOffset: normSlice.offset,
    byteLength: normSlice.length,
    target: 34962               // WebGL `ARRAY_BUFFER`.
  });
  const normAccIdx = gltf.accessors.length;
  gltf.accessors.push({
    bufferView: normBvIdx,
    byteOffset: 0,
    componentType: 5126,        // WebGL `FLOAT`.
    count: vertCount,
    type: 'VEC3'                // Vector 3D normalizado (NX, NY, NZ).
  });

  // Mapa de atributos que tendrá la primitiva de la malla glTF.
  const attributes = {
    POSITION: posAccIdx,
    NORMAL: normAccIdx
  };

  // --- 3) Atributo TEXCOORD_0 (coordenadas UV opcionales para mapear imágenes 2D) ---
  if (uvAttr) {
    const uvSlice = appendBufferData(uvAttr.array);
    const uvBvIdx = gltf.bufferViews.length;
    gltf.bufferViews.push({
      buffer: 0,
      byteOffset: uvSlice.offset,
      byteLength: uvSlice.length,
      target: 34962             // WebGL `ARRAY_BUFFER`.
    });
    const uvAccIdx = gltf.accessors.length;
    gltf.accessors.push({
      bufferView: uvBvIdx,
      byteOffset: 0,
      componentType: 5126,      // WebGL `FLOAT`.
      count: uvAttr.count,
      type: 'VEC2'              // Cada coordenada de textura tiene 2 valores (U, V).
    });
    // Vinculamos el accessor UV como canal principal de textura (`TEXCOORD_0`).
    attributes.TEXCOORD_0 = uvAccIdx;
  }

  // --- 4) Creación de la malla (`mesh`) que une geometría + material ---
  const meshIdx = gltf.meshes.length;
  gltf.meshes.push({
    name: meshName,
    primitives: [
      {
        attributes,             // Índices de POSITION, NORMAL y (si existe) TEXCOORD_0.
        material: materialIdx   // Índice en `gltf.materials` que pinta esta geometría.
      }
    ]
  });

  // Devolvemos tanto el índice de la malla recién creada como su `boundingBox` para medirla si hace falta.
  return { meshIdx, bb };
};

/**
 * Incrusta una imagen del disco (PNG o JPG) directamente DENTRO del archivo `.glb`
 * y crea automáticamente toda la cadena glTF necesaria para usarla en una malla:
 *   bytes de imagen -> `bufferView` -> `image` -> `texture` -> `material` (PBR).
 * Así el GLB es 100% autocontenido y no depende de archivos sueltos externos.
 */
const embedImageMaterial = (
  filePath,
  mimeType,
  texName,
  matName,
  { alphaMode = null, roughnessFactor = 0.72, doubleSided = false } = {}
) => {
  // Leemos los bytes crudos del PNG/JPG desde disco y los anexamos al bloque BIN.
  const imgBytes = fs.readFileSync(filePath);
  const imgSlice = appendRawBytes(imgBytes);
  // Creamos un `bufferView` (sin `target`, porque las imágenes no son buffers de vértices WebGL).
  const imgBvIdx = gltf.bufferViews.length;
  gltf.bufferViews.push({
    buffer: 0,
    byteOffset: imgSlice.offset,
    byteLength: imgSlice.length
  });

  // Registramos la imagen indicando su formato (`image/png` o `image/jpeg`) y su `bufferView`.
  const imgIdx = gltf.images.length;
  gltf.images.push({
    name: texName,
    mimeType,
    bufferView: imgBvIdx
  });

  // Registramos la textura combinando la imagen con el sampler 0 (filtrado/repetición base del GLB).
  const texIdx = gltf.textures.length;
  gltf.textures.push({
    sampler: 0,
    source: imgIdx
  });

  // Creamos el material PBR (Physically Based Rendering: metálico/rugosidad).
  const matIdx = gltf.materials.length;
  const matDef = {
    name: matName,
    pbrMetallicRoughness: {
      baseColorTexture: { index: texIdx },
      // Si el material usa transparencia (`alphaMode`, como logos PNG), lo dejamos 0% metálico
      // para evitar reflejos oscuros; si es opaco (cuadro), un leve 0.05 aporta realismo sutil.
      metallicFactor: alphaMode ? 0.0 : 0.05,
      // `roughnessFactor` controla qué tan mate (1.0) o brillante/espejo (0.0) es la superficie.
      roughnessFactor
    }
  };
  // Si se pasó `alphaMode` (por ejemplo `'BLEND'` para transparencias suaves PNG), lo activamos.
  if (alphaMode) matDef.alphaMode = alphaMode;
  // `doubleSided: true` hace visible la superficie por delante y por detrás (útil en planos finos).
  if (doubleSided) matDef.doubleSided = true;
  gltf.materials.push(matDef);

  // Devolvemos los tres índices creados por si algún paso posterior necesita referenciarlos.
  return { matIdx, texIdx, imgIdx };
};

/**
 * Calcula la rotación en formato cuaternión `[x, y, z, w]` para que un objeto ubicado en
 * `(x, y, z)` apunte su frente (+Z local) directamente hacia el centro horizontal `(0, y, 0)`
 * de la sala circular del museo.
 *
 * Truco didáctico de Three.js: en vez de escribir trigonometría manual propensa a errores de signo,
 * creamos un `Object3D` temporal ("dummy"), lo colocamos en `(x, y, z)`, llamamos a `lookAt(0, y, 0)`
 * y leemos su cuaternión ya calculado.
 */
const lookAtOriginQuat = (x, y, z) => {
  const dummy = new THREE.Object3D();
  dummy.position.set(x, y, z);
  // Al pasar la misma altura `y`, el objeto gira solo horizontalmente sin inclinarse hacia arriba ni abajo.
  dummy.lookAt(0, y, 0);
  return [dummy.quaternion.x, dummy.quaternion.y, dummy.quaternion.z, dummy.quaternion.w];
};

// Materiales oficiales existentes en el GLB v15.
// Reutilizar los índices de materiales que ya vienen en v15 mantiene coherencia estética
// (mismos colores, tonos dorados y vetas de madera) y ahorra peso en el archivo final.
const MAT_MARCO_ORO = 1;         // mat_kauyumari_oro.044 (dorado ceremonial brillante)
const MAT_MADERA_OSCURA = 3;     // mat_madera_oscura.036 (madera oscura de marcos, puertas y bancas)
const MAT_TURQUESA = 4;          // mat_medallon_turquesa.045 (turquesa característico del arte wixárika)
const MAT_CANTERA = 9;           // mat_letrero_cantera.021 (piedra cantera clara de fondos y letreros)
const MAT_TEXTO_ORO_3D = 10;     // mat_texto_oro_3d.021 (color y acabado oro idéntico a las deidades)
const MAT_OCULO_TECHO = 82;      // mat_tatewari_oculo_techo.010 (imagen circular del techo)
const MAT_MADERA_PROFUNDA = 84;  // mat_letrero_madera.021 (madera aún más oscura para juntas/detalles)

// En glTF, un nodo padre agrupa hijos mediante su arreglo `children` (lista de índices de nodos).
// Nos aseguramos de que `nodes[0]` (`cuadrante_bienvenida`) tenga ese arreglo inicializado antes de hacer `.push()`.
if (!nodes[0].children) {
  nodes[0].children = [];
}

// ==========================================================================
// PARTE 1: REORGANIZAR PILASTRAS EN BIENVENIDA (+Z) PARA 3 VANOS SIMÉTRICOS
// ==========================================================================
// En la versión v15 había una columna (pilastra) justo al centro del muro +Z (+90°),
// lo cual estorbaba para colocar una puerta monumental. Aquí la escondemos y en su
// lugar colocamos 2 pilastras simétricas a +75° y +105° que enmarcan 3 nichos ("vanos")
// iguales de 30° cada uno: Izquierdo (+60°), Central (+90°) y Derecho (+120°).
console.log('\n[1] Reorganizando pilastras de Bienvenida (+75° y +105°) para despejar el portal central...');

// Ocultar la pilastra central (estela_pilastra_1, nodo 740 en +90°).
// Truco importante en glTF: nunca borres elementos del arreglo `nodes` porque todos los demás
// índices se recorrerían y romperían referencias; en su lugar ponemos escala `[0, 0, 0]`
// y quitamos su índice de la lista de hijos de su nodo padre (`nodes[814]`).
nodes[740].scale = [0.0, 0.0, 0.0];
if (nodes[814]?.children) {
  nodes[814].children = nodes[814].children.filter((c) => c !== 740);
}

// Crear 2 pilastras arquitectónicas simétricas en +75° (izq. del portal) y +105° (der. del portal).
// Reutilizan exactamente las mallas de fuste (512), capitel turquesa (513) y base (514) de estela_pilastra_1
// para ahorrar peso binario y mantener el mismo estilo arquitectónico del resto de la sala.
// Factor vertical para estirar el fuste original (3.80m) hasta cubrir la altura total del muro (5.40m).
const SCALE_WALL_Y = 5.40 / 3.80;
// Radio circular (distancia desde el centro [0, 0, 0] hasta la pared interior del museo) en metros.
const R_PILASTRA = 7.90;
// Arreglo de configuración con el nombre y el ángulo polar en grados de cada nueva pilastra.
const flankingPilasters = [
  { name: 'pilastra_bienvenida_izquierda', deg: 75.0 },
  { name: 'pilastra_bienvenida_derecha',   deg: 105.0 }
];

// Recorremos las dos pilastras para calcular su posición en el círculo y ensamblar sus 3 piezas.
for (const pil of flankingPilasters) {
  // Convertimos grados a radianes (`grados * π / 180`), que es la unidad que usa `Math.cos`/`Math.sin`.
  const rad = (pil.deg * Math.PI) / 180;
  // Coordenadas polares a cartesianas 3D en el plano horizontal (X, Z):
  // En +90° (`cos(90°)=0`, `sin(90°)=1`) estamos sobre el eje +Z; +75° queda hacia +X y +105° hacia -X.
  const px = R_PILASTRA * Math.cos(rad);
  const pz = R_PILASTRA * Math.sin(rad);
  // Orientamos la pilastra para que mire hacia el centro del museo (0, 0, 0).
  const quat = lookAtOriginQuat(px, 0, pz);

  // Pieza 1: fuste (cuerpo vertical principal de la columna), centrado en Y = 2.70m (la mitad de 5.40m).
  const shaftIdx = nodes.length;
  nodes.push({
    name: `${pil.name}_fuste`,
    mesh: 512,
    translation: [0.0, 2.70, 0.0],
    scale: [1.0, SCALE_WALL_Y, 1.0]
  });

  // Pieza 2: capitel turquesa decorativo cerca del techo (Y = 5.25m).
  const capitalIdx = nodes.length;
  nodes.push({
    name: `${pil.name}_capitel`,
    mesh: 513,
    translation: [0.0, 5.25, 0.0]
  });

  // Pieza 3: base de madera apoyada en el suelo (Y = 0.15m).
  const baseIdx = nodes.length;
  nodes.push({
    name: `${pil.name}_base`,
    mesh: 514,
    translation: [0.0, 0.15, 0.0]
  });

  // Nodo padre (contenedor) que agrupa fuste + capitel + base y los coloca todos juntos en `[px, 0, pz]`.
  // Como los hijos tienen posiciones locales relativas al padre, mover/rotar el padre mueve las 3 piezas a la vez.
  const pilRootIdx = nodes.length;
  nodes.push({
    name: pil.name,
    translation: [px, 0.0, pz],
    rotation: quat,
    children: [shaftIdx, capitalIdx, baseIdx]
  });

  // Colgamos esta pilastra completa del cuadrante de Bienvenida (`nodes[0]`).
  nodes[0].children.push(pilRootIdx);
}
console.log('✓ Pilastras flanqueantes creadas en +75° y +105° (3 vanos limpios de 30° cada uno).');

// ==========================================================================
// PARTE 2: PORTAL CEREMONIAL DEL KALIHUEY + MEDALLÓN CIRCULAR DEL TECHO (+90°)
// ==========================================================================
// Ahora que el centro (+90°) está despejado, construimos el gran portal ceremonial
// usando bloques 3D (`BoxGeometry`) ensamblados en coordenadas locales de un nodo raíz:
//   - X local: izquierda (-) / derecha (+) viendo el portal de frente.
//   - Y local: altura desde el piso (0m = suelo).
//   - Z local: sobresaliendo hacia el centro de la sala (+Z local apunta al visitante gracias a `lookAt`).
console.log('\n[2] Construyendo Portal Ceremonial del Kalihuey y Medallón Circular del Techo...');

// Material propio de cantera labrada con alto contraste frente al muro adobe claro (0.77,0.67,0.56)
// y frente a las hojas de madera oscura (0.047,0.017,0.007).
// En glTF PBR, `baseColorFactor` es `[R, G, B, Alpha]` con valores entre 0.0 y 1.0 (espacio lineal).
const MAT_PORTAL_CANTERA = gltf.materials.length;
gltf.materials.push({
  name: 'mat_portal_cantera_labrada',
  pbrMetallicRoughness: {
    baseColorFactor: [0.42, 0.32, 0.23, 1.0], // Tono café piedra cálido intermedio
    metallicFactor: 0.04,                     // Casi nada metálico (es piedra)
    roughnessFactor: 0.72                     // Superficie mate/porosa típica de cantera
  }
});

// Profundidad en Z donde se apoya el portal (ligeramente hacia adentro respecto al radio del muro 7.90m).
const PORTAL_Z = 7.78;
// Aquí iremos acumulando los índices de todos los nodos hijos que forman el portal completo.
const portalChildren = [];

// 2.1 Marco arquitectónico de cantera labrada (jambas + bases + dintel escalonado + filetes de contraste).
// `new THREE.BoxGeometry(anchoX, altoY, fondoZ)` crea un prisma rectangular centrado en `(0, 0, 0)`.
// Creamos cada malla UNA sola vez y la reutilizamos tanto en el lado izquierdo como en el derecho.
// Jamba vertical lateral de cantera (0.30m ancho × 2.26m alto × 0.22m fondo).
const { meshIdx: jambaMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(0.30, 2.26, 0.22),
  MAT_PORTAL_CANTERA,
  'mesh_portal_jamba_cantera'
);
// Zócalo/base de madera oscura al pie de cada jamba.
const { meshIdx: jambaBaseMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(0.36, 0.22, 0.26),
  MAT_MADERA_OSCURA,
  'mesh_portal_jamba_base'
);
// Dintel horizontal superior de cantera que cruza por encima de ambas jambas.
const { meshIdx: dintelMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(2.74, 0.30, 0.26),
  MAT_PORTAL_CANTERA,
  'mesh_portal_dintel_cantera'
);
// Cornisa superior de madera oscura que remata el dintel por arriba.
const { meshIdx: dintelCornisaMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(2.84, 0.07, 0.29),
  MAT_MADERA_OSCURA,
  'mesh_portal_dintel_cornisa'
);
// Filete horizontal dorado debajo del dintel para dar elegancia y contraste visual.
const { meshIdx: dintelFileteOroMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(2.68, 0.028, 0.275),
  MAT_MARCO_ORO,
  'mesh_portal_dintel_filete_oro'
);
// Perfil vertical dorado en el borde interior de cada jamba.
const { meshIdx: jambaPerfilOroMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(0.026, 2.24, 0.235),
  MAT_MARCO_ORO,
  'mesh_portal_jamba_filete_oro'
);

// Posicionamos cada elemento del marco en coordenadas locales del portal:
// Jambas izquierda (-1.11m) y derecha (+1.11m), elevadas a Y = 1.13m (mitad de su altura 2.26m para tocar el piso).
const jambaIzqIdx = nodes.length;
nodes.push({ name: 'portal_jamba_izquierda', mesh: jambaMeshIdx, translation: [-1.11, 1.13, 0.02] });
portalChildren.push(jambaIzqIdx);

const jambaDerIdx = nodes.length;
nodes.push({ name: 'portal_jamba_derecha', mesh: jambaMeshIdx, translation: [1.11, 1.13, 0.02] });
portalChildren.push(jambaDerIdx);

// Bases de madera oscura al pie de cada jamba (Y = 0.11m = mitad de 0.22m).
const jambaBaseIzqIdx = nodes.length;
nodes.push({ name: 'portal_jamba_base_izquierda', mesh: jambaBaseMeshIdx, translation: [-1.11, 0.11, 0.03] });
portalChildren.push(jambaBaseIzqIdx);

const jambaBaseDerIdx = nodes.length;
nodes.push({ name: 'portal_jamba_base_derecha', mesh: jambaBaseMeshIdx, translation: [1.11, 0.11, 0.03] });
portalChildren.push(jambaBaseDerIdx);

// Perfiles dorados interiores flanqueando las puertas en X = ±0.96m.
const jambaOroIzqIdx = nodes.length;
nodes.push({ name: 'portal_jamba_oro_izquierda', mesh: jambaPerfilOroMeshIdx, translation: [-0.96, 1.13, 0.025] });
portalChildren.push(jambaOroIzqIdx);

const jambaOroDerIdx = nodes.length;
nodes.push({ name: 'portal_jamba_oro_derecha', mesh: jambaPerfilOroMeshIdx, translation: [0.96, 1.13, 0.025] });
portalChildren.push(jambaOroDerIdx);

// Dintel superior de cantera (Y = 2.39m), cornisa de madera encima (Y = 2.555m) y filete dorado abajo (Y = 2.255m).
const dintelIdx = nodes.length;
nodes.push({ name: 'portal_dintel_superior', mesh: dintelMeshIdx, translation: [0.0, 2.39, 0.04] });
portalChildren.push(dintelIdx);

const dintelCornisaIdx = nodes.length;
nodes.push({ name: 'portal_dintel_cornisa_madera', mesh: dintelCornisaMeshIdx, translation: [0.0, 2.555, 0.05] });
portalChildren.push(dintelCornisaIdx);

const dintelOroIdx = nodes.length;
nodes.push({ name: 'portal_dintel_filete_oro', mesh: dintelFileteOroMeshIdx, translation: [0.0, 2.255, 0.045] });
portalChildren.push(dintelOroIdx);

// 2.2 Puerta doble ceremonial en madera oscura con incrustaciones turquesa y oro.
// Malla de cada hoja de puerta (0.94m ancho × 2.24m alto × 0.08m espesor).
const { meshIdx: hojaPuertaMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(0.94, 2.24, 0.08),
  MAT_MADERA_OSCURA,
  'mesh_portal_hoja_puerta'
);
// Listón central muy oscuro que marca la separación entre ambas hojas de la puerta doble.
const { meshIdx: juntaCentralMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(0.04, 2.24, 0.06),
  MAT_MADERA_PROFUNDA,
  'mesh_portal_junta_central'
);
// Manija vertical dorada estilizada.
const { meshIdx: manijaOroMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(0.032, 0.34, 0.045),
  MAT_MARCO_ORO,
  'mesh_portal_manija_oro'
);

// Colocamos hoja izquierda (-0.49m), hoja derecha (+0.49m), junta central (0m) y ambas manijas a altura de mano (1.02m).
const hojaIzqIdx = nodes.length;
nodes.push({ name: 'portal_hoja_izquierda', mesh: hojaPuertaMeshIdx, translation: [-0.49, 1.12, -0.01] });
portalChildren.push(hojaIzqIdx);

const hojaDerIdx = nodes.length;
nodes.push({ name: 'portal_hoja_derecha', mesh: hojaPuertaMeshIdx, translation: [0.49, 1.12, -0.01] });
portalChildren.push(hojaDerIdx);

const juntaIdx = nodes.length;
nodes.push({ name: 'portal_junta_central', mesh: juntaCentralMeshIdx, translation: [0.0, 1.12, -0.01] });
portalChildren.push(juntaIdx);

const manijaIzqIdx = nodes.length;
nodes.push({ name: 'portal_manija_izquierda', mesh: manijaOroMeshIdx, translation: [-0.11, 1.02, 0.055] });
portalChildren.push(manijaIzqIdx);

const manijaDerIdx = nodes.length;
nodes.push({ name: 'portal_manija_derecha', mesh: manijaOroMeshIdx, translation: [0.11, 1.02, 0.055] });
portalChildren.push(manijaDerIdx);

// Helper geométrico para trazar una barra recta 3D en relieve desde el punto `(x1, y1)` hasta `(x2, y2)`
// sobre la superficie frontal de las hojas de la puerta (`zOff = 0.036` para sobresalir sin z-fighting).
const addDoorBar = (name, x1, y1, x2, y2, thickness, matIdx, zOff = 0.036) => {
  // Diferencia en X e Y entre punto final e inicial.
  const dx = x2 - x1;
  const dy = y2 - y1;
  // Longitud exacta del segmento usando el teorema de Pitágoras (`Math.hypot(dx, dy) = √(dx² + dy²)`).
  const len = Math.hypot(dx, dy);
  // Ángulo de inclinación en el plano XY usando arcotangente de 2 argumentos (`atan2`).
  const angle = Math.atan2(dy, dx);
  // Creamos la barra horizontal de largo `len`, grosor `thickness` y 1.2cm de relieve.
  const { meshIdx } = addGeometryMeshToGltf(
    new THREE.BoxGeometry(len, thickness, 0.012),
    matIdx,
    `mesh_${name}`
  );
  // Rotamos la barra alrededor del eje Z (`(0, 0, 1)`) el ángulo calculado usando un cuaternión.
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
  const nIdx = nodes.length;
  // La colocamos exactamente en el punto medio `((x1+x2)/2, (y1+y2)/2, zOff)`.
  nodes.push({
    name,
    mesh: meshIdx,
    translation: [(x1 + x2) / 2, (y1 + y2) / 2, zOff],
    rotation: [q.x, q.y, q.z, q.w]
  });
  portalChildren.push(nIdx);
};

// Patrón geométrico simétrico en ambas hojas (turquesa + oro, fiel a Propuesta 1).
// El truco de `for (const side of [-1, 1])` nos permite espejar automáticamente las coordenadas X
// multiplicándolas por `-1` (hoja izquierda) y `+1` (hoja derecha) sin duplicar código.
for (const side of [-1, 1]) {
  const tag = side < 0 ? 'izq' : 'der';
  // Filete escalonado turquesa (sube junto al centro, quiebra en diagonal hacia afuera y baja en L).
  addDoorBar(`portal_filete_turq_v1_${tag}`, side * 0.19, 1.38, side * 0.19, 2.22, 0.024, MAT_TURQUESA);
  addDoorBar(`portal_filete_turq_diag_${tag}`, side * 0.19, 1.38, side * 0.38, 1.18, 0.024, MAT_TURQUESA);
  addDoorBar(`portal_filete_turq_v2_${tag}`, side * 0.38, 0.56, side * 0.38, 1.18, 0.024, MAT_TURQUESA);
  addDoorBar(`portal_filete_turq_h1_${tag}`, side * 0.38, 0.56, side * 0.86, 0.56, 0.024, MAT_TURQUESA);

  // Filete interior dorado paralelo más fino (1.8cm), acompañando el trazo turquesa.
  addDoorBar(`portal_filete_oro_v1_${tag}`, side * 0.25, 1.44, side * 0.25, 2.22, 0.018, MAT_MARCO_ORO);
  addDoorBar(`portal_filete_oro_diag_${tag}`, side * 0.25, 1.44, side * 0.44, 1.24, 0.018, MAT_MARCO_ORO);
  addDoorBar(`portal_filete_oro_v2_${tag}`, side * 0.44, 0.68, side * 0.44, 1.24, 0.018, MAT_MARCO_ORO);
  addDoorBar(`portal_filete_oro_h1_${tag}`, side * 0.44, 0.68, side * 0.86, 0.68, 0.018, MAT_MARCO_ORO);
  addDoorBar(`portal_filete_oro_h2_${tag}`, side * 0.44, 0.44, side * 0.86, 0.44, 0.018, MAT_MARCO_ORO);
}

// 2.3 Logo del Instituto Tecnológico de Tepic (ITT) encima del portal (más compacto que el medallón previo).
// Incrustamos el PNG con `alphaMode: 'BLEND'` para respetar su fondo transparente y `doubleSided: true`.
const { matIdx: MAT_LOGO_ITT } = embedImageMaterial(
  ittLogoPath,
  'image/png',
  'tex_logo_itt_bienvenida',
  'mat_logo_itt_bienvenida',
  { alphaMode: 'BLEND', roughnessFactor: 0.85, doubleSided: true }
);

// Dimensiones y altura vertical del plano cuadrado donde se dibuja el escudo del ITT.
const ITT_SIZE = 1.32; // 1.32m × 1.32m (más grande que 1.12m, pero más compacto que el medallón de 1.74m)
const ITT_Y = 3.74;    // Más arriba: borde inferior 3.08m (49cm sobre cornisa 2.59m), borde superior 4.40m (52cm bajo cenefa)
// Creamos un plano 2D con `flipVForGltf: true` para que la imagen PNG aparezca derecha en glTF 2.0.
const { meshIdx: logoIttMeshIdx } = addGeometryMeshToGltf(
  new THREE.PlaneGeometry(ITT_SIZE, ITT_SIZE),
  MAT_LOGO_ITT,
  'mesh_logo_itt_bienvenida',
  { flipVForGltf: true }
);

// Agregamos el nodo del logo ITT como hijo del portal para que herede su posición y orientación.
const logoIttIdx = nodes.length;
nodes.push({
  name: 'logo_itt_portal_bienvenida',
  mesh: logoIttMeshIdx,
  translation: [0.0, ITT_Y, 0.03]
});
portalChildren.push(logoIttIdx);

// Finalmente creamos el nodo raíz del portal ceremonial en `(0, 0, PORTAL_Z)` mirando al centro
// y lo conectamos como hijo del cuadrante de Bienvenida (`nodes[0]`).
const portalRootIdx = nodes.length;
nodes.push({
  name: 'portal_ceremonial_kalihuey',
  translation: [0.0, 0.0, PORTAL_Z],
  rotation: lookAtOriginQuat(0.0, 0.0, PORTAL_Z),
  children: portalChildren
});
nodes[0].children.push(portalRootIdx);
console.log('✓ Portal Ceremonial y Logo ITT (1.12m × 1.12m) instalados en +90°.');

// ==========================================================================
// PARTE 3: CUADROS LATERALES, LOGOS CECAN / SOLÓN ARGÜELLO Y BANCAS
// ==========================================================================
// En los dos vanos que flanquean el portal montamos una composición totalmente simétrica:
//   - Vano Izquierdo (+60°): Cuadro del Ojo de Dios (tsikuri) + Logo CECAN arriba + Banca + Ancla botón REFERENCIAS.
//   - Vano Derecho (+120°): Cuadro con texto 3D "BIENVENIDOS" + Logo Solón Argüello arriba + Banca + Ancla botón MENÚ.
console.log('\n[3] Construyendo Ojo de Dios + CECAN (+60°), Pamparios/Bienvenidos + Solón Argüello (+120°) y bancas...');

// Inyectar texturas del ojo de Dios (JPG opaco) y de los logos institucionales (PNG con canal alfa transparente).
const { matIdx: MAT_OJO_DE_DIOS } = embedImageMaterial(
  ojoDeDiosTexturePath,
  'image/jpeg',
  'tex_ojo_de_dios_bienvenida',
  'mat_ojo_de_dios_bienvenida'
);
const { matIdx: MAT_LOGO_CECAN } = embedImageMaterial(
  cecanLogoPath,
  'image/png',
  'tex_logo_cecan_bienvenida',
  'mat_logo_cecan_bienvenida',
  { alphaMode: 'BLEND', roughnessFactor: 0.85, doubleSided: true }
);
const { matIdx: MAT_LOGO_SOLON } = embedImageMaterial(
  solonLogoPath,
  'image/png',
  'tex_logo_solon_arguello_bienvenida',
  'mat_logo_solon_arguello_bienvenida',
  { alphaMode: 'BLEND', roughnessFactor: 0.85, doubleSided: true }
);

// Cargar tipografía `helvetiker_bold` que viene incluida dentro de `node_modules/three`.
// En Node.js no usamos `FontLoader.load()` (que hace peticiones HTTP en navegador), sino que leemos
// el JSON desde disco con `fs.readFileSync`, lo convertimos con `JSON.parse` y lo pasamos a `new FontLoader().parse()`.
const fontPath = path.resolve(rootDir, 'node_modules/three/examples/fonts/helvetiker_bold.typeface.json');
const fontData = JSON.parse(fs.readFileSync(fontPath, 'utf8'));
const font = new FontLoader().parse(fontData);

// Dimensiones en metros compartidas para ambos cuadros gemelos (sin placas doradas inferiores).
// Cada cuadro tiene 3 capas apiladas en profundidad: marco exterior de madera -> filete de oro -> lienzo/cantera.
const FRAME_W = 2.46;  // Ancho total del marco exterior de madera oscura
const FRAME_H = 1.66;  // Alto total del marco exterior
const GOLD_W = 2.34;   // Ancho del marco interior dorado (6cm de margen por lado)
const GOLD_H = 1.54;   // Alto del marco interior dorado
const CANVAS_W = 2.24; // Ancho visible del lienzo interior (imagen o fondo de cantera)
const CANVAS_H = 1.46; // Alto visible del lienzo interior

// Malla del marco exterior de madera oscura (espesor 5.2cm).
const { meshIdx: frameMaderaMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(FRAME_W, FRAME_H, 0.052),
  MAT_MADERA_OSCURA,
  'mesh_bienvenida_marco_madera'
);
// Malla del marco interior dorado (espesor 5.6cm: sobresale 2mm delante de la madera para enmarcar el lienzo).
const { meshIdx: frameOroMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(GOLD_W, GOLD_H, 0.056),
  MAT_MARCO_ORO,
  'mesh_bienvenida_marco_oro'
);
// Recorte UV manual ("crop" sin editar el JPG) para el cuadro del Ojo de Dios:
// La ficha usa la página cuadrada completa. En el muro, el encuadre empieza al 15,5 %
// de la página para conservar el rombo y el rostro al llenar todo el ancho del marco.
// ¿Cómo funciona el truco? En `PlaneGeometry`, la coordenada V (`uvOjo.getY(i)`) vale 1 arriba y 0 abajo.
// Invertimos con `yDesdeArriba = 1 - v` (ahora 0 es arriba y 1 es abajo, que ya coincide con glTF top-left!),
// y mapeamos el rango `[0, 1]` a `[0.155, 0.155 + CANVAS_H/CANVAS_W]` para recortar una franja horizontal sin deformar.
const lienzoOjo = new THREE.PlaneGeometry(CANVAS_W, CANVAS_H);
const uvOjo = lienzoOjo.getAttribute('uv');
for (let i = 0; i < uvOjo.count; i++) {
  const yDesdeArriba = 1 - uvOjo.getY(i);
  uvOjo.setY(i, 0.155 + yDesdeArriba * (CANVAS_H / CANVAS_W));
}
// Nota: aquí NO pasamos `flipVForGltf: true` porque `1 - uvOjo.getY(i)` ya realizó la inversión al sistema glTF.
const { meshIdx: ojoLienzoMeshIdx } = addGeometryMeshToGltf(
  lienzoOjo, MAT_OJO_DE_DIOS, 'mesh_bienvenida_lienzo_ojo_de_dios'
);
// Fondo de piedra cantera liso para el cuadro gemelo derecho ("BIENVENIDOS").
const { meshIdx: panelCanteraMeshIdx } = addGeometryMeshToGltf(
  new THREE.PlaneGeometry(CANVAS_W, CANVAS_H),
  MAT_CANTERA,
  'mesh_bienvenida_panel_cantera'
);

// Mallas de logos institucionales respetando sus proporciones exactas (aspect ratio = anchoPx / altoPx)
// para evitar que los logotipos se vean estirados o aplastados en la pared.
// CECAN vertical apilado: 1024×995 (ratio 1.0291) -> 1.461m × 1.42m (gran legibilidad sobre el cuadro).
const CECAN_H = 1.42;
const CECAN_W = CECAN_H * (1024 / 995);
const { meshIdx: logoCecanMeshIdx } = addGeometryMeshToGltf(
  new THREE.PlaneGeometry(CECAN_W, CECAN_H),
  MAT_LOGO_CECAN,
  'mesh_logo_cecan_bienvenida',
  { flipVForGltf: true }
);

// Solón Argüello (+10% respecto a 1.95m): 1364×562 (ratio 2.427) -> 2.145m × 0.884m.
const SOLON_W = 1.95 * 1.10;
const SOLON_H = SOLON_W / (1364 / 562);
const { meshIdx: logoSolonMeshIdx } = addGeometryMeshToGltf(
  new THREE.PlaneGeometry(SOLON_W, SOLON_H),
  MAT_LOGO_SOLON,
  'mesh_logo_solon_arguello_bienvenida',
  { flipVForGltf: true }
);

// Radio de colocación de los cuadros respecto al centro de la sala (7.74m, ligeramente delante del muro 7.90m).
const R_CUADRO = 7.74;
// Altura del centro de ambos cuadros respecto al piso.
const CUADRO_Y = 2.28; // Cuadro: 1.45m..3.11m (espacio limpio de 1.81m arriba para logos bajo cenefa 4.925m)

// 3.1 VANO IZQUIERDO (+60° -> +X, +Z): Cuadro del Ojo de Dios + Logo CECAN arriba.
//     El cuadro (estación clickeable) y el logo son hermanos bajo un mismo nodo de pared: así, al
//     apuntar o hacer clic en el logo no se abre la ficha del ojo de Dios.
//     Usamos un bloque `{ ... }` para aislar las variables locales (`rad`, `x`, `z`, `mIdx`, etc.)
//     sin que choquen con las del bloque 3.2.
{
  const rad = (60.0 * Math.PI) / 180;
  const x = R_CUADRO * Math.cos(rad);
  const z = R_CUADRO * Math.sin(rad);

  // Capas del cuadro: madera en Z=0, oro en Z=0 (más grueso) y lienzo al frente en Z=+0.031m.
  const mIdx = nodes.length;
  nodes.push({ name: 'ojo_de_dios_marco_madera', mesh: frameMaderaMeshIdx, translation: [0, 0, 0] });
  const oIdx = nodes.length;
  nodes.push({ name: 'ojo_de_dios_marco_oro', mesh: frameOroMeshIdx, translation: [0, 0, 0] });
  const cIdx = nodes.length;
  nodes.push({ name: 'lienzo_ojo_de_dios_bienvenida', mesh: ojoLienzoMeshIdx, translation: [0, 0, 0.031] });
  // Nodo interactivo reconocido por la app (`cuadro_bienvenida_ojo_de_dios`) que agrupa SOLO el cuadro.
  const stationIdx = nodes.length;
  nodes.push({ name: 'cuadro_bienvenida_ojo_de_dios', translation: [0, 0, 0], children: [mIdx, oIdx, cIdx] });

  // Logo CECAN apilado centrado arriba del cuadro (world Y = 2.28 + 1.72 = 4.00m -> 3.29m..4.71m).
  const cecanIdx = nodes.length;
  nodes.push({ name: 'logo_cecan_bienvenida', mesh: logoCecanMeshIdx, translation: [0, 1.72, 0.018] });

  // Nodo contenedor de toda la pared izquierda en `[x, CUADRO_Y, z]` orientado hacia el centro.
  const rootIdx = nodes.length;
  nodes.push({
    name: 'pared_bienvenida_ojo_de_dios',
    translation: [x, CUADRO_Y, z],
    rotation: lookAtOriginQuat(x, CUADRO_Y, z),
    children: [stationIdx, cecanIdx]
  });
  nodes[0].children.push(rootIdx);
  console.log(`  ✓ Ojo de Dios + Logo CECAN (+60°) pos=(${x.toFixed(2)}, ${CUADRO_Y}, ${z.toFixed(2)})`);
}

// 3.2 VANO DERECHO (+120° -> -X, +Z): Cuadro "BIENVENIDOS" (una sola palabra monumental) + Logo Solón Argüello arriba.
{
  const rad = (120.0 * Math.PI) / 180;
  const x = R_CUADRO * Math.cos(rad);
  const z = R_CUADRO * Math.sin(rad);

  // Técnica de "sonda de medición" (probe) para ajustar automáticamente el tamaño del texto 3D:
  // Queremos que "BIENVENIDOS" ocupe exactamente el 85% del ancho del lienzo de cantera (`TARGET_TEXT_W`).
  const TARGET_TEXT_W = CANVAS_W * 0.85;
  // 1) Generamos una geometría temporal de prueba con `size: 0.2` para medir cuánto mide de ancho real.
  const probe = new TextGeometry('BIENVENIDOS', { font, size: 0.2, depth: 0.02, curveSegments: 3, bevelEnabled: false });
  probe.computeBoundingBox();
  const probeW = probe.boundingBox.max.x - probe.boundingBox.min.x;
  // 2) Aplicamos regla de tres (`0.2 * TARGET_TEXT_W / probeW`) y ponemos un tope máximo de `0.30` metros de altura.
  const welcomeSize = Math.min(0.30, 0.2 * (TARGET_TEXT_W / probeW));

  // 3) Ahora generamos la geometría definitiva con el tamaño exacto y 4 segmentos de curva para letras más suaves.
  const welcomeGeom = new TextGeometry('BIENVENIDOS', {
    font,
    size: welcomeSize,
    depth: 0.02,         // Relieve/extrusión de 2cm hacia el visitante
    curveSegments: 4,    // Suavidad de las letras curvas (B, D, O, S)
    bevelEnabled: false  // Sin bisel para mantener trazos nítidos y pocos polígonos
  });
  welcomeGeom.computeVertexNormals();
  // `.center()` traslada todos los vértices para que el origen `(0,0,0)` quede justo en el centro de la palabra.
  welcomeGeom.center();
  const { meshIdx: welcomeMeshIdx, bb: welcomeBb } = addGeometryMeshToGltf(
    welcomeGeom,
    MAT_MADERA_OSCURA,
    'mesh_texto_bienvenidos_monumental'
  );

  // Barra horizontal dorada decorativa (1.74m de largo) para enmarcar la palabra arriba y abajo.
  const { meshIdx: dividerBarMeshIdx } = addGeometryMeshToGltf(
    new THREE.BoxGeometry(1.74, 0.018, 0.010),
    MAT_MARCO_ORO,
    'mesh_bienvenida_linea_oro'
  );

  // Rombo turquesa central: un cuadrado de 6.4cm × 6.4cm girado 45° (`Math.PI / 4` radianes) en Z.
  const diamondGeom = new THREE.BoxGeometry(0.064, 0.064, 0.014);
  diamondGeom.rotateZ(Math.PI / 4);
  const { meshIdx: diamondMeshIdx } = addGeometryMeshToGltf(
    diamondGeom,
    MAT_TURQUESA,
    'mesh_bienvenida_rombo_turquesa'
  );

  // Ensamblamos marco de madera, marco de oro, fondo de cantera y texto 3D al frente (Z = +0.043m).
  const mIdx = nodes.length;
  nodes.push({ name: 'letrero_bienvenida_marco_madera', mesh: frameMaderaMeshIdx, translation: [0, 0, 0] });
  const oIdx = nodes.length;
  nodes.push({ name: 'letrero_bienvenida_marco_oro', mesh: frameOroMeshIdx, translation: [0, 0, 0] });
  const cIdx = nodes.length;
  nodes.push({ name: 'letrero_bienvenida_fondo_cantera', mesh: panelCanteraMeshIdx, translation: [0, 0, 0.031] });

  const tIdx = nodes.length;
  nodes.push({ name: 'letrero_bienvenida_texto', mesh: welcomeMeshIdx, translation: [0, 0.0, 0.043] });

  // Filetes dorados con rombo turquesa arriba (+0.42m) y abajo (-0.42m) de la palabra (simetría ceremonial).
  const ornamentIdx = [];
  for (const [suffix, y] of [['superior', 0.42], ['inferior', -0.42]]) {
    const barIdx = nodes.length;
    nodes.push({ name: `letrero_bienvenida_linea_${suffix}`, mesh: dividerBarMeshIdx, translation: [0, y, 0.036] });
    const diaIdx = nodes.length;
    nodes.push({ name: `letrero_bienvenida_rombo_${suffix}`, mesh: diamondMeshIdx, translation: [0, y, 0.040] });
    ornamentIdx.push(barIdx, diaIdx);
  }

  // Logo Biblioteca Solón Argüello (+10%) centrado arriba del cuadro (world Y = 2.28 + 1.66 = 3.94m -> 3.50m..4.38m).
  const solonIdx = nodes.length;
  nodes.push({ name: 'logo_solon_arguello_bienvenida', mesh: logoSolonMeshIdx, translation: [0, 1.66, 0.018] });

  // Agrupamos todas las piezas (usando el operador spread `...ornamentIdx`) bajo el nodo `cuadro_bienvenida_letrero`.
  const rootIdx = nodes.length;
  nodes.push({
    name: 'cuadro_bienvenida_letrero',
    translation: [x, CUADRO_Y, z],
    rotation: lookAtOriginQuat(x, CUADRO_Y, z),
    children: [mIdx, oIdx, cIdx, tIdx, ...ornamentIdx, solonIdx]
  });
  nodes[0].children.push(rootIdx);
  console.log(
    `  ✓ Cuadro "BIENVENIDOS" + Logo Solón Argüello (+120°) pos=(${x.toFixed(2)}, ${CUADRO_Y}, ${z.toFixed(2)}) | ` +
    `texto=${(welcomeBb.max.x - welcomeBb.min.x).toFixed(2)}m × ${(welcomeBb.max.y - welcomeBb.min.y).toFixed(2)}m`
  );
}

// 3.3 Dos bancas bajas de madera oscura pegadas al zoclo en ambos vanos laterales.
// Medidas ergonómicas estándar de una banca de museo (en metros):
const BENCH_W = 2.15; // Largo total de la banca
const BENCH_D = 0.46; // Profundidad del asiento
const BENCH_H = 0.45; // Altura total desde el piso hasta la superficie del asiento
const R_BENCH = 7.38; // Radio más interno que la pared (7.74m) para separarla del zoclo

// Creamos 3 mallas reutilizables (asiento, pata y travesaño inferior) para ambas bancas.
const { meshIdx: benchTopMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(BENCH_W, 0.075, BENCH_D),
  MAT_MADERA_OSCURA,
  'mesh_banca_bienvenida_asiento'
);
const { meshIdx: benchLegMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(0.11, BENCH_H - 0.075, BENCH_D - 0.06),
  MAT_MADERA_OSCURA,
  'mesh_banca_bienvenida_pata'
);
const { meshIdx: benchBarMeshIdx } = addGeometryMeshToGltf(
  new THREE.BoxGeometry(BENCH_W - 0.24, 0.06, 0.06),
  MAT_MADERA_OSCURA,
  'mesh_banca_bienvenida_travesano'
);

// Colocamos una banca en +60° (bajo el Ojo de Dios) y otra simétrica en +120° (bajo "BIENVENIDOS").
for (const bench of [
  { name: 'banca_bienvenida_izquierda', deg: 60.0 },
  { name: 'banca_bienvenida_derecha',   deg: 120.0 }
]) {
  const rad = (bench.deg * Math.PI) / 180;
  const bx = R_BENCH * Math.cos(rad);
  const bz = R_BENCH * Math.sin(rad);

  // Asiento: su centro va en `BENCH_H - 0.0375` (la mitad de su grosor 0.075) para que la cara superior quede en `BENCH_H`.
  const topIdx = nodes.length;
  nodes.push({ name: `${bench.name}_asiento`, mesh: benchTopMeshIdx, translation: [0, BENCH_H - 0.0375, 0] });
  // Patas izquierda y derecha remetidas 14cm desde los extremos del asiento.
  const legLIdx = nodes.length;
  nodes.push({ name: `${bench.name}_pata_izq`, mesh: benchLegMeshIdx, translation: [-BENCH_W / 2 + 0.14, (BENCH_H - 0.075) / 2, 0] });
  const legRIdx = nodes.length;
  nodes.push({ name: `${bench.name}_pata_der`, mesh: benchLegMeshIdx, translation: [BENCH_W / 2 - 0.14, (BENCH_H - 0.075) / 2, 0] });
  // Travesaño horizontal de refuerzo a 16cm del piso uniendo ambas patas.
  const barIdx = nodes.length;
  nodes.push({ name: `${bench.name}_travesano`, mesh: benchBarMeshIdx, translation: [0, 0.16, 0] });

  // Nodo padre de la banca completo, apoyado en el piso (`Y = 0`) y orientado hacia el centro.
  const bRootIdx = nodes.length;
  nodes.push({
    name: bench.name,
    translation: [bx, 0.0, bz],
    rotation: lookAtOriginQuat(bx, 0.0, bz),
    children: [topIdx, legLIdx, legRIdx, barIdx]
  });
  nodes[0].children.push(bRootIdx);
}
console.log('✓ Bancas bajas de madera oscura instaladas en ambos vanos laterales.');

// ==========================================================================
// 3.4 ANCLAS DE LOS BOTONES DE PARED ("REFERENCIAS" y "MENÚ")
// ==========================================================================
// El GLB ya no modela los botones: solo deja dos nodos vacíos (posición y orientación hacia el
// centro). La app dibuja encima un botón 2D idéntico al resto de botones del museo
// (WixarikaWallButtons.jsx). Los nombres se conservan porque la app los busca así.
// Nota didáctica: este patrón de "nodos ancla vacíos" (Empty/Locator en Blender) separa la
// arquitectura 3D (dónde van las cosas) de la interfaz interactiva en React Three Fiber.
console.log('\n[3.4] Anclas vacías de los botones de pared ("REFERENCIAS" y "MENÚ")...');

// Altura cómoda para apuntar con el láser VR o hacer clic en escritorio (entre la banca y el cuadro).
const BTN_Y = 1.02;

// Recorremos los dos pares `[nombreDelNodo, anguloEnGrados]` para insertar ambos locators en `nodes[0]`.
[
  ['boton_bienvenida_acerca_de', 60.0],
  ['boton_bienvenida_menu', 120.0]
].forEach(([name, deg]) => {
  const rad = (deg * Math.PI) / 180;
  const x = R_CUADRO * Math.cos(rad);
  const z = R_CUADRO * Math.sin(rad);
  const rootIdx = nodes.length;
  // Al no tener propiedad `mesh`, es un nodo vacío liviano que solo aporta `translation` y `rotation`.
  nodes.push({ name, translation: [x, BTN_Y, z], rotation: lookAtOriginQuat(x, BTN_Y, z) });
  nodes[0].children.push(rootIdx);
  console.log(`  ✓ Ancla ${name} (${deg}°) pos=(${x.toFixed(2)}, ${BTN_Y}, ${z.toFixed(2)})`);
});

// ==========================================================================
// 3.5 AMBIENTACIÓN DE MESAS: GASTRONOMÍA (media luna) Y FIESTAS (música / objetos sagrados)
//     La mesa de Deidades se deja intacta a petición del equipo.
// ==========================================================================
// ¡Llegamos a la parte más creativa de modelado procedural! En lugar de importar modelos externos
// pesados, vamos a esculpir desde cero con matemáticas de Three.js (ollas torneadas, cazuelas,
// canastas, tamales, mazorcas, chiles, velas con flama, jícaras con chaquira y flores de cempasúchil)
// reutilizando los materiales y texturas que ya venían en `v15.glb` para que el archivo no engorde.
console.log('\n[3.5] Ambientando mesas de Gastronomía y Fiestas con objetos alusivos...');

// Materiales existentes en la base v15 (se reutilizan por su índice en `gltf.materials` para no inflar el GLB).
const MAT_FUEGO_AMARILLO = 6;       // Punta brillante de las flamas de velas
const MAT_FUEGO_NARANJA = 8;        // Base de la flama y flores de cempasúchil naranja
const MAT_JICARA = 20;              // mat_rukuri_jicara (cuenco artesanal y líquido de tejuino)
const MAT_PIEDRA_VOLCANICA = 35;    // Piedra gris oscura para la mano de metate
const MAT_CERA_BLANCA = 32;         // mat_kauyumari_blanco (velas de cera y maíz criollo blanco)
const MAT_ESTAMBRE_ROJO = 33;       // Listón rojo tradicional en velas ceremoniales
const MAT_CHAQUIRA = 34;            // Textura colorida de chaquira en jícaras votivas
const MAT_ESTAMBRE_TURQUESA = 36;   // Listón turquesa en velas ceremoniales
const MAT_ESTAMBRE_AMARILLO = 37;   // Flores de cempasúchil amarillas
const MAT_MAIZ_AZUL = 45;           // Granos de maíz criollo azul
const MAT_FOOD_ATOLE = 46;          // Textura real de superficie de atole
const MAT_FOOD_TAMALES = 47;        // Textura de relleno/tamales en canasta
const MAT_TOTOMOXTLE = 48;          // Hoja seca de maíz para envolver tamales y mazorcas
const MAT_CANASTA_PALMA = 49;       // Palma tejida de la canasta
const MAT_FOOD_TORTILLAS = 50;      // Textura superior de tortillas hechas a mano
const MAT_SERVILLETA = 51;          // Textura de servilleta bordada wixárika
const MAT_CAZUELA_BARRO = 55;       // Barro cocido para comales, platos y cazuelas
const MAT_FOOD_CALDO = 56;          // Textura superior del caldo ceremonial
const MAT_MAIZ_AMARILLO = 57;       // Granos de maíz amarillo (mazorcas y pila de tortillas)
const MAT_MAIZ_ROJO = 58;           // Granos de maíz criollo rojo
const MAT_FOOD_MAIZ_TOSTADO = 59;   // Textura superior de maíz tostado
const MAT_FOOD_PERRURI = 60;        // Textura del pan/platillo tradicional perruri
const MAT_OLLA_BARRO = 66;          // Barro más oscuro para ollas hondas (atole, tejuino)
const MAT_CHILE_SECO = 67;          // Tono rojo profundo para chiles secos
const MAT_CALABAZA = 68;            // Tono anaranjado/verde de calabaza criolla

/**
 * Busca el índice de un nodo existente por su nombre exacto dentro del GLB v15.
 * Si no lo encuentra (`idx < 0`), detiene el script con error para evitar colgar objetos en el aire.
 */
const findNodeIdx = (name) => {
  const idx = nodes.findIndex((n) => n.name === name);
  if (idx < 0) {
    console.error(`Error: no se encontró el nodo base "${name}" en la v15.`);
    process.exit(1);
  }
  return idx;
};

// Patrón de optimización ("Instancing / Mesh Caching"):
// Si colocamos 5 tamales o 7 flores iguales, NO guardamos 7 veces los mismos vértices en `binBuffer`.
// Guardamos en un `Map` el par `clave|material -> meshIdx` para escribir la malla una sola vez
// y luego referenciar el mismo `meshIdx` desde múltiples nodos en distintas posiciones.
const propMeshCache = new Map();
const propMesh = (key, buildGeom, matIdx, { textured = false } = {}) => {
  const cacheKey = `${key}|${matIdx}`;
  if (!propMeshCache.has(cacheKey)) {
    // Solo invocamos `buildGeom()` la primera vez que se solicita esta combinación de forma y material.
    const { meshIdx } = addGeometryMeshToGltf(buildGeom(), matIdx, `mesh_utileria_${key}`, {
      flipVForGltf: textured
    });
    propMeshCache.set(cacheKey, meshIdx);
  }
  return propMeshCache.get(cacheKey);
};

// Helpers de rotación en grados -> cuaternión `[x, y, z, w]` listo para guardar en un nodo glTF:
// `quatY(deg)`: gira el objeto sobre el eje vertical Y (como girar un plato sobre la mesa).
const quatY = (deg) => {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (deg * Math.PI) / 180);
  return [q.x, q.y, q.z, q.w];
};
// `quatXY(degX, degY)`: combina inclinación en X y giro en Y usando ángulos de Euler en orden `'YXZ'`.
const quatXY = (degX, degY) => {
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler((degX * Math.PI) / 180, (degY * Math.PI) / 180, 0, 'YXZ')
  );
  return [q.x, q.y, q.z, q.w];
};

/**
 * Agrega un nodo-malla (pieza visible individual) al arreglo `nodes` y devuelve su índice.
 * El truco `...(rotation ? { rotation } : {})` solo añade la propiedad `rotation` si fue proporcionada.
 */
const pushPart = (name, meshIdx, translation, rotation) => {
  const idx = nodes.length;
  nodes.push({ name, mesh: meshIdx, translation, ...(rotation ? { rotation } : {}) });
  return idx;
};
/**
 * Agrega un nodo-grupo (contenedor sin malla propia que agrupa varios `children`) y devuelve su índice.
 * Útil para mover un platillo entero (servilleta + cazuela + caldo) con una sola `translation`.
 */
const pushGroup = (name, children, translation, rotation) => {
  const idx = nodes.length;
  nodes.push({ name, translation, ...(rotation ? { rotation } : {}), children });
  return idx;
};

// ---------- Geometrías base (origen en la base del objeto, Y hacia arriba) ----------
// Convención clave: TODAS estas fábricas devuelven una función `() => BufferGeometry` (evaluación perezosa
// para que `propMesh` solo construya la geometría si no estaba en caché) y TODAS apoyan su base en `Y = 0`.
// Así, para poner cualquier objeto encima de una mesa a altura `TOP_Y`, basta con usar `y = TOP_Y` sin restar radios.

// `latheFrom`: crea una figura de revolución (como un torno de alfarero) girando una silueta 2D
// de puntos `[radio, altura]` 360° alrededor del eje Y. Ideal para ollas, jícaras y cazuelas.
const latheFrom = (profile, segments = 20) =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);

// Olla panzona de barro con base plana, cuerpo ancho, cuello angosto y boca ligeramente abierta.
// Nota: el primer punto usa `r = 0.0001` en vez de `0` para evitar normales degeneradas en el centro.
const geomOlla = (r, h) => () =>
  latheFrom([
    [0.0001, 0], [r * 0.55, 0], [r * 0.9, h * 0.22], [r, h * 0.45], [r * 0.88, h * 0.7],
    [r * 0.58, h * 0.84], [r * 0.56, h * 0.92], [r * 0.66, h]
  ]);
// Cuenco / jícara / cazuela abierta (se ensancha suavemente desde la base hasta el borde superior).
const geomCuenco = (r, h) => () =>
  latheFrom([[0.0001, 0], [r * 0.45, 0], [r * 0.8, h * 0.35], [r * 0.97, h * 0.75], [r, h]]);
// Disco horizontal plano (para la superficie de líquidos, tortillas, chaquira o relleno de cazuelas).
// `CircleGeometry` nace vertical en el plano XY; al rotarlo `-90°` (`-Math.PI / 2`) en X queda acostado mirando hacia +Y.
const geomDisco = (r) => () => {
  const g = new THREE.CircleGeometry(r, 28);
  g.rotateX(-Math.PI / 2);
  return g;
};
// Cilindro o cono truncado (comales, platos, pilas de tortillas, velas y listones), desplazado `+h/2` para apoyar en Y=0.
const geomCilindro = (rTop, rBottom, h, seg = 20) => () => {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  g.translate(0, h / 2, 0);
  return g;
};
// Cápsula acostada horizontalmente (tamales, mazorcas, chiles secos y mano de metate):
// nace vertical, se gira 90° en Z para acostarla y se sube `r` en Y para que repose sobre la mesa.
const geomCapsulaAcostada = (r, len) => () => {
  const g = new THREE.CapsuleGeometry(r, len, 4, 10);
  g.rotateZ(Math.PI / 2);
  g.translate(0, r, 0);
  return g;
};
// Esfera opcionalmente achatada verticalmente por `sy` (calabazas, flores de cempasúchil y base de flama).
const geomEsfera = (r, sy = 1) => () => {
  const g = new THREE.SphereGeometry(r, 14, 10);
  g.scale(1, sy, 1);
  g.translate(0, r * sy, 0);
  return g;
};
// Servilleta cuadrada muy delgada (4mm de espesor) apoyada al ras en Y=0.
const geomServilleta = (w, d) => () => {
  const g = new THREE.BoxGeometry(w, 0.004, d);
  g.translate(0, 0.002, 0);
  return g;
};
// Cono apuntando hacia arriba (flama de velas y puntas de hojas de totomoxtle en mazorcas).
const geomCono = (r, h) => () => {
  const g = new THREE.ConeGeometry(r, h, 10);
  g.translate(0, h / 2, 0);
  return g;
};

// ---------- Utilería compuesta (ensamblado de platillos gastronómicos tradicionales) ----------
// Desfase vertical para apoyar cada recipiente justo encima de la servilleta bordada (4mm) sin intersecarla.
const S = 0.004; // altura de la servilleta bordada bajo cada platillo

// Servilleta cuadrada girada 45° (en forma de rombo sobre la mesa, muy tradicional).
const servilleta = (base, size = 0.46) =>
  pushPart(`${base}_servilleta_bordada`, propMesh(`servilleta_${size}`, geomServilleta(size, size), MAT_SERVILLETA), [0, 0, 0], quatY(45));

// Platillo 1: Comal de barro con pila de tortillas de maíz y disco texturizado en la tortilla superior.
const platilloTortillas = (base) => {
  const parts = [servilleta(base)];
  parts.push(pushPart(`${base}_comal_barro`, propMesh('comal', geomCilindro(0.20, 0.17, 0.025, 28), MAT_CAZUELA_BARRO), [0, S, 0]));
  parts.push(pushPart(`${base}_pila_tortillas`, propMesh('pila_tortillas', geomCilindro(0.13, 0.13, 0.05, 28), MAT_MAIZ_AMARILLO), [0, S + 0.025, 0]));
  parts.push(pushPart(`${base}_tortilla_superior`, propMesh('disco_tortilla', geomDisco(0.13), MAT_FOOD_TORTILLAS, { textured: true }), [0, S + 0.0765, 0]));
  return parts;
};

// Platillo 2: Canasta de palma con fondo texturizado y 5 tamales envueltos en totomoxtle acomodados en ángulos variados.
const platilloTamales = (base) => {
  const parts = [servilleta(base)];
  parts.push(pushPart(`${base}_canasta_palma`, propMesh('canasta', geomCuenco(0.17, 0.10), MAT_CANASTA_PALMA), [0, S, 0]));
  parts.push(pushPart(`${base}_relleno`, propMesh('disco_tamales', geomDisco(0.155), MAT_FOOD_TAMALES, { textured: true }), [0, S + 0.085, 0]));
  // Coordenadas locales `[x, z, anguloY]` para dar un acomodo orgánico y natural a los 5 tamales.
  const tamalPos = [[-0.06, -0.04, 20], [0.05, -0.05, -15], [0.0, 0.05, 80], [-0.07, 0.06, 110], [0.07, 0.05, 60]];
  tamalPos.forEach(([tx, tz, rot], i) => {
    parts.push(pushPart(`${base}_tamal_${i}`, propMesh('tamal', geomCapsulaAcostada(0.03, 0.09), MAT_TOTOMOXTLE), [tx, S + 0.085, tz], quatY(rot)));
  });
  return parts;
};

// Platillo 3: Olla de barro alta con atole acompañada de 2 jícaras servidas sobre una servilleta más amplia (0.52m).
const platilloAtole = (base) => {
  const parts = [servilleta(base, 0.52)];
  parts.push(pushPart(`${base}_olla_barro`, propMesh('olla_atole', geomOlla(0.12, 0.26), MAT_OLLA_BARRO), [0.04, S, -0.04]));
  parts.push(pushPart(`${base}_olla_superficie`, propMesh('disco_atole_olla', geomDisco(0.072), MAT_FOOD_ATOLE, { textured: true }), [0.04, S + 0.235, -0.04]));
  // Colocamos las dos jícaras individuales al frente de la olla, cada una con su disco de atole.
  [[-0.14, 0.12], [0.13, 0.15]].forEach(([jx, jz], i) => {
    parts.push(pushPart(`${base}_jicara_${i}`, propMesh('jicara_bebida', geomCuenco(0.065, 0.05), MAT_JICARA), [jx, S, jz]));
    parts.push(pushPart(`${base}_jicara_${i}_atole`, propMesh('disco_atole_jicara', geomDisco(0.058), MAT_FOOD_ATOLE, { textured: true }), [jx, S + 0.042, jz]));
  });
  return parts;
};

// Platillo genérico en cazuela de barro (reutilizado para Caldo ceremonial y para Maíz tostado cambiando `foodMat`).
const platilloCazuela = (base, foodMat, key) => {
  const parts = [servilleta(base)];
  parts.push(pushPart(`${base}_cazuela`, propMesh('cazuela', geomCuenco(0.17, 0.09), MAT_CAZUELA_BARRO), [0, S, 0]));
  parts.push(pushPart(`${base}_contenido`, propMesh(`disco_${key}`, geomDisco(0.158), foodMat, { textured: true }), [0, S + 0.078, 0]));
  return parts;
};

// Platillo 5: Plato tendido de barro con perruri texturizado encima.
const platilloPerruri = (base) => {
  const parts = [servilleta(base)];
  parts.push(pushPart(`${base}_plato_barro`, propMesh('plato', geomCilindro(0.17, 0.14, 0.02, 28), MAT_CAZUELA_BARRO), [0, S, 0]));
  parts.push(pushPart(`${base}_pan`, propMesh('disco_perruri', geomDisco(0.15), MAT_FOOD_PERRURI, { textured: true }), [0, S + 0.0215, 0]));
  return parts;
};

// Mazorca de maíz criollo compuesta por el cuerpo de granos (cápsula) + las hojas de totomoxtle (cono)
// desplazadas 12cm hacia un extremo siguiendo la orientación `rotY` de la mazorca.
const mazorca = (name, mat, t, rotY) =>
  [
    pushPart(`${name}_granos`, propMesh('mazorca', geomCapsulaAcostada(0.035, 0.15), mat), t, quatY(rotY)),
    pushPart(`${name}_hojas`, propMesh('hoja_mazorca', geomCono(0.03, 0.10), MAT_TOTOMOXTLE),
      [t[0] + 0.12 * Math.cos((rotY * Math.PI) / 180), t[1] + 0.035, t[2] - 0.12 * Math.sin((rotY * Math.PI) / 180)],
      quatXY(0, rotY))
  ];

// ---------- 1. Mesa de media luna de Gastronomía ----------
{
  // Localizamos el nodo de la mesa semicircular de Gastronomía dentro de v15.
  const mesaIdx = findNodeIdx('mesa_gastronomia_media_luna');
  // Altura exacta de la superficie superior de la mesa en coordenadas locales de `mesa_gastronomia_media_luna`.
  const TOP_Y = 0.865; // tablero (0.785) + espesor (0.08)
  // Semiejes elípticos (radio en X y radio en Z) que siguen la curva de la mesa de media luna.
  const RX = 1.30;
  const RZ = 1.62;

  // Mismo orden que los recuadros del muro (de -Z a +Z): tortillas/caldo, tamales/maíz, perruri/atole.
  // Así el visitante asocia visualmente cada fotografía del muro con el platillo 3D frente a ella.
  const platillos = [
    { key: 'tortillas', deg: -54, build: platilloTortillas },
    { key: 'caldo_toro', deg: -32, build: (b) => platilloCazuela(b, MAT_FOOD_CALDO, 'caldo') },
    { key: 'tamales', deg: -11, build: platilloTamales },
    { key: 'maiz_tostado', deg: 11, build: (b) => platilloCazuela(b, MAT_FOOD_MAIZ_TOSTADO, 'maiz_tostado') },
    { key: 'perruri', deg: 32, build: platilloPerruri },
    { key: 'atole', deg: 54, build: platilloAtole }
  ];

  // Distribuimos los 6 platillos a lo largo del arco frontal de la media luna usando ecuaciones de elipse:
  // `x = -RX * cos(rad)` (hacia el frente de la mesa) y `z = RZ * sin(rad)` (de izquierda a derecha).
  const groupChildren = [];
  for (const p of platillos) {
    const rad = (p.deg * Math.PI) / 180;
    const base = `utileria_gastronomia_${p.key}`;
    const parts = p.build(base);
    groupChildren.push(pushGroup(base, parts, [-RX * Math.cos(rad), TOP_Y, RZ * Math.sin(rad)]));
  }

  // Fila trasera (junto al muro, baja para no tapar las cédulas): los 4 maíces sagrados wixaritari
  // (azul, amarillo, rojo y blanco), 2 calabazas criollas, 4 chiles secos y una mano de metate.
  const back = [];
  back.push(...mazorca('utileria_gastronomia_mazorca_azul', MAT_MAIZ_AZUL, [-0.42, TOP_Y, -0.62], 12));
  back.push(...mazorca('utileria_gastronomia_mazorca_amarilla', MAT_MAIZ_AMARILLO, [-0.38, TOP_Y, -0.48], -8));
  back.push(...mazorca('utileria_gastronomia_mazorca_roja', MAT_MAIZ_ROJO, [-0.44, TOP_Y, -0.34], 18));
  back.push(...mazorca('utileria_gastronomia_mazorca_blanca', MAT_CERA_BLANCA, [-0.40, TOP_Y, -0.20], -4));
  back.push(pushPart('utileria_gastronomia_calabaza_1', propMesh('calabaza_grande', geomEsfera(0.11, 0.72), MAT_CALABAZA), [-0.40, TOP_Y, 0.22]));
  back.push(pushPart('utileria_gastronomia_calabaza_2', propMesh('calabaza_chica', geomEsfera(0.08, 0.75), MAT_CALABAZA), [-0.52, TOP_Y, 0.42]));
  [[-0.36, 0.62, 30], [-0.42, 0.70, -20], [-0.34, 0.76, 70], [-0.46, 0.80, 5]].forEach(([cx, cz, r], i) => {
    back.push(pushPart(`utileria_gastronomia_chile_seco_${i}`, propMesh('chile_seco', geomCapsulaAcostada(0.014, 0.07), MAT_CHILE_SECO), [cx, TOP_Y, cz], quatY(r)));
  });
  back.push(pushPart('utileria_gastronomia_metate_mano', propMesh('mano_metate', geomCapsulaAcostada(0.03, 0.20), MAT_PIEDRA_VOLCANICA), [-0.40, TOP_Y, 0.0], quatY(90)));
  groupChildren.push(pushGroup('utileria_gastronomia_fila_trasera', back, [0, 0, 0]));

  // Agrupamos toda la utilería de Gastronomía y la anexamos como hija de la mesa de media luna.
  const rootIdx = pushGroup('utileria_mesa_gastronomia', groupChildren, [0, 0, 0]);
  nodes[mesaIdx].children = [...(nodes[mesaIdx].children || []), rootIdx];
  console.log(`  ✓ Mesa de media luna: ${platillos.length} platillos sobre servilletas bordadas + maíces criollos, calabazas y chiles.`);
}

// ---------- 2. Mesas de Fiestas (velas, jícaras votivas, tejuino y cempasúchil) ----------

// Fábrica de vela ceremonial wixárika de altura variable `h`: cuerpo de cera blanca, dos listones
// de estambre atados a media altura (rojo y turquesa) y flama bicolor (esfera naranja + cono amarillo).
const velaCeremonial = (base, h) => [
  pushPart(`${base}_cera`, propMesh(`vela_${h}`, geomCilindro(0.022, 0.024, h, 14), MAT_CERA_BLANCA), [0, 0, 0]),
  pushPart(`${base}_liston_rojo`, propMesh('liston_vela', geomCilindro(0.026, 0.026, 0.02, 14), MAT_ESTAMBRE_ROJO), [0, h * 0.45, 0]),
  pushPart(`${base}_liston_turquesa`, propMesh('liston_vela_t', geomCilindro(0.026, 0.026, 0.012, 14), MAT_ESTAMBRE_TURQUESA), [0, h * 0.45 + 0.026, 0]),
  pushPart(`${base}_mecha_fuego`, propMesh('flama_vela', geomCono(0.012, 0.045), MAT_FUEGO_AMARILLO), [0, h + 0.004, 0]),
  pushPart(`${base}_flama_naranja`, propMesh('flama_vela_base', geomEsfera(0.011, 1.1), MAT_FUEGO_NARANJA), [0, h + 0.002, 0])
];

// Jícara votiva (xukuri) con su interior decorado mediante un disco de chaquira.
const jicaraVotiva = (base) => [
  pushPart(`${base}_jicara`, propMesh('jicara_votiva', geomCuenco(0.08, 0.055), MAT_JICARA), [0, 0, 0]),
  pushPart(`${base}_chaquira`, propMesh('disco_chaquira', geomDisco(0.072), MAT_CHAQUIRA), [0, 0.048, 0])
];

// Jícara llena de 7 flores de cempasúchil alternando tonos naranja (`i % 2` impar) y amarillo (par).
const jicaraCempasuchil = (base) => {
  const parts = [pushPart(`${base}_jicara`, propMesh('jicara_flores', geomCuenco(0.075, 0.05), MAT_JICARA), [0, 0, 0])];
  const flores = [[0, 0], [0.04, 0.02], [-0.04, 0.02], [0.02, -0.04], [-0.025, -0.035], [0.0, 0.045], [0.045, -0.02]];
  flores.forEach(([fx, fz], i) => {
    parts.push(pushPart(`${base}_flor_${i}`, propMesh('flor_cempasuchil', geomEsfera(0.026, 0.8), i % 2 ? MAT_FUEGO_NARANJA : MAT_ESTAMBRE_AMARILLO), [fx, 0.032, fz]));
  });
  return parts;
};

// Olla de barro con bebida ceremonial tejuino y una jícara a un costado lista para servir.
const ollaTejuino = (base) => [
  pushPart(`${base}_olla`, propMesh('olla_tejuino', geomOlla(0.09, 0.19), MAT_OLLA_BARRO), [0, 0, 0]),
  pushPart(`${base}_tejuino`, propMesh('disco_tejuino', geomDisco(0.054), MAT_JICARA), [0, 0.172, 0]),
  pushPart(`${base}_jicara_servir`, propMesh('jicara_bebida', geomCuenco(0.065, 0.05), MAT_JICARA), [0.13, 0, 0.02])
];

{
  // Altura del tablero de las dos mesas de la sección de Fiestas (en coordenadas locales de cada estación).
  const FIESTA_TOP_Y = 0.85; // tablero de las mesas de fiesta (0.82 + 0.03)

  // Mesa de música (kanari, xaweri, sonajas): trío de velas escalonadas (20, 15 y 12cm) y jícara votiva con chaquira.
  const musicaIdx = findNodeIdx('estacion_musica_fiesta');
  const musicaChildren = [
    pushGroup('utileria_fiesta_musica_vela_0', velaCeremonial('utileria_fiesta_musica_vela_0', 0.20), [0.64, FIESTA_TOP_Y, 0.18]),
    pushGroup('utileria_fiesta_musica_vela_1', velaCeremonial('utileria_fiesta_musica_vela_1', 0.15), [0.71, FIESTA_TOP_Y, 0.27]),
    pushGroup('utileria_fiesta_musica_vela_2', velaCeremonial('utileria_fiesta_musica_vela_2', 0.12), [0.60, FIESTA_TOP_Y, 0.30]),
    pushGroup('utileria_fiesta_musica_jicara_votiva', jicaraVotiva('utileria_fiesta_musica_jicara_votiva'), [-0.05, FIESTA_TOP_Y, 0.27])
  ];
  const musicaRoot = pushGroup('utileria_mesa_fiesta_musica', musicaChildren, [0, 0, 0]);
  nodes[musicaIdx].children = [...(nodes[musicaIdx].children || []), musicaRoot];

  // Mesa de objetos sagrados (flechas, tsikuri, morral, sombrero): olla de tejuino, ofrenda de cempasúchil y 2 velas.
  const objetosIdx = findNodeIdx('estacion_objetos_sagrados_fiesta');
  const objetosChildren = [
    pushGroup('utileria_fiesta_objetos_tejuino', ollaTejuino('utileria_fiesta_objetos_tejuino'), [-0.44, FIESTA_TOP_Y, 0.25]),
    pushGroup('utileria_fiesta_objetos_cempasuchil', jicaraCempasuchil('utileria_fiesta_objetos_cempasuchil'), [0.68, FIESTA_TOP_Y, -0.28]),
    pushGroup('utileria_fiesta_objetos_vela_0', velaCeremonial('utileria_fiesta_objetos_vela_0', 0.18), [-0.70, FIESTA_TOP_Y, -0.04]),
    pushGroup('utileria_fiesta_objetos_vela_1', velaCeremonial('utileria_fiesta_objetos_vela_1', 0.13), [-0.70, FIESTA_TOP_Y, -0.18])
  ];
  const objetosRoot = pushGroup('utileria_mesa_fiesta_objetos', objetosChildren, [0, 0, 0]);
  nodes[objetosIdx].children = [...(nodes[objetosIdx].children || []), objetosRoot];

  console.log('  ✓ Mesas de Fiestas: velas ceremoniales, jícara votiva con chaquira, olla de tejuino y ofrenda de cempasúchil.');
}

// ==========================================================================
// 3.6 PANELES DE FONDO "CAFÉ BAJITO" (mat_muro_nicho) AL RAS DEL ZOCLO
//     En la base v15 los paneles de Deidades, Fiestas y Gastronomía empezaban a 0.10 m,
//     encimándose 19 cm sobre el zoclo de madera oscura (0–0.25 m) y su filete turquesa
//     (0.25–0.29 m). Se reescalan en Y para que inicien justo sobre el filete y conserven
//     su borde superior en 5.40 m.
// ==========================================================================
// Aquí aprendemos una técnica muy útil de inspección de escenas glTF: recorrer todos los nodos,
// leer la caja delimitadora (`acc.min` y `acc.max`) de sus vértices y recalcular `scale` y
// `translation` en Y para alinear el borde inferior con precisión matemática.
console.log('\n[3.6] Ajustando paneles de fondo café bajito al ras del zoclo de madera...');
{
  const NICHO_BOTTOM_Y = 0.29; // cara superior del filete turquesa sobre el zoclo
  const NICHO_TOP_Y = 5.40;    // altura de muro (sin cambios)
  // En glTF cada padre conoce a sus hijos (`children`), pero un hijo no guarda referencia a su padre.
  // Construimos un mapa inverso `parentOf` (`indiceHijo -> indicePadre`) para saber la altura Y del padre.
  const parentOf = new Map();
  nodes.forEach((n, i) => (n.children || []).forEach((c) => parentOf.set(c, i)));

  let ajustados = 0;
  nodes.forEach((n, i) => {
    // Saltamos nodos vacíos/grupos que no tienen malla asociada.
    if (n.mesh === undefined) return;
    // Inspeccionamos el material de la primera primitiva de la malla.
    const prim = gltf.meshes[n.mesh].primitives[0];
    const matName = gltf.materials[prim.material]?.name || '';
    // Solo nos interesan los paneles de fondo cuyo material empiece por `'mat_muro_nicho'`.
    if (!matName.startsWith('mat_muro_nicho')) return;

    // Leemos los límites locales mínimo y máximo en Y (`min[1]`, `max[1]`) desde el accessor de POSITION.
    const acc = gltf.accessors[prim.attributes.POSITION];
    const localMinY = acc.min[1];
    const localMaxY = acc.max[1];
    // Buscamos si el padre tiene desplazamiento vertical `parentY` para compensarlo.
    const parentIdx = parentOf.get(i);
    const parentY = parentIdx !== undefined ? nodes[parentIdx].translation?.[1] || 0 : 0;

    // Fórmula de reescalado exacto:
    //   alturaDeseada / alturaLocalOriginal = scaleY
    // Y luego desplazamos `translateY` para que `parentY + translateY + localMinY * scaleY === NICHO_BOTTOM_Y`.
    const scaleY = (NICHO_TOP_Y - NICHO_BOTTOM_Y) / (localMaxY - localMinY);
    const translateY = NICHO_BOTTOM_Y - parentY - localMinY * scaleY;
    // Preservamos `sx`, `sz`, `tx`, `tz` originales (usando desestructuración de arreglos) y solo actualizamos Y.
    const [sx, , sz] = n.scale || [1, 1, 1];
    const [tx, , tz] = n.translation || [0, 0, 0];
    n.scale = [sx, scaleY, sz];
    n.translation = [tx, translateY, tz];
    ajustados += 1;
    console.log(`  ✓ ${n.name} (${nodes[parentIdx]?.name || 'raíz'}): ${NICHO_BOTTOM_Y.toFixed(2)} m → ${NICHO_TOP_Y.toFixed(2)} m`);
  });
  // Verificación de seguridad (assertion): si v15 cambió y ya no hay exactamente 3 nichos, fallamos de inmediato.
  if (ajustados !== 3) {
    console.error(`Error: se esperaban 3 paneles mat_muro_nicho y se encontraron ${ajustados}.`);
    process.exit(1);
  }
}

// ==========================================================================
// 3.7 TAKUTSI NAKAWE: QUITAR LA BARRA OSCURA QUE TAPABA EL CUADRO
//     El relieve de la base v15 incluía una barra de madera oscura (1.05 × 0.16 m) con 5 filetes
//     turquesa a 2.38–2.53 m, justo DELANTE del lienzo (2.04–3.86 m): se veía como una franja
//     negra sobre la fotografía. Se desprenden del relieve; el báculo dorado se conserva.
// ==========================================================================
console.log('\n[3.7] Quitando la barra oscura que tapaba el cuadro de Takutsi Nakawe...');
{
  // Buscamos el nodo contenedor del relieve de Takutsi Nakawe.
  const relieveIdx = nodes.findIndex((n) => n.name === 'relieve_cuadro_takutsi');
  // Nombres exactos exportados desde Blender de las 6 mallas que formaban esa barra estorbosa.
  const BARRA_TAKUTSI = ['Mesh_592.007', 'Mesh_600.007', 'Mesh_601.007', 'Mesh_602.007', 'Mesh_603.007', 'Mesh_604.007'];
  const relieve = nodes[relieveIdx];
  // Usamos un `Set` con los índices de los hijos que coinciden con esos nombres (búsqueda O(1) con `.has()`).
  const quitar = new Set(
    (relieve?.children || []).filter((c) => BARRA_TAKUTSI.includes(nodes[c].name))
  );
  // Validamos que existan las 6 piezas exactas para no dejar restos ocultos ni fallar en silencio.
  if (relieveIdx < 0 || quitar.size !== BARRA_TAKUTSI.length) {
    console.error(`Error: se esperaban ${BARRA_TAKUTSI.length} piezas de la barra en relieve_cuadro_takutsi y se encontraron ${quitar.size}.`);
    process.exit(1);
  }
  // Desvinculamos los 6 hijos del relieve y, como doble seguro, los colapsamos a escala `[0, 0, 0]`.
  relieve.children = relieve.children.filter((c) => !quitar.has(c));
  quitar.forEach((c) => {
    nodes[c].scale = [0, 0, 0];
    console.log(`  ✓ ${nodes[c].name} retirado`);
  });
}

// ==========================================================================
// 3.8 PLACAS DE DEIDADES Y FIESTAS MÁS LEGIBLES + BRILLO EN LOGOS DE BIENVENIDA
//     Pedido del equipo: que las placas de nombre se parezcan a los letreros principales de
//     sala (más gruesas, más 3D, con brillo) y con letra más grande. No pueden ensancharse
//     (entre placas vecinas quedan ~16 cm), así que crecen en alto y en grosor, y el texto se
//     agranda hasta llenar el ancho disponible de la placa.
// ==========================================================================
// Para visitantes de biblioteca (incluidos adultos mayores en VR), la legibilidad es prioridad #1.
// Aquí usamos `emissiveFactor` (brillo propio independiente de las sombras) en materiales clonados
// y duplicamos las mallas para no alterar otros objetos de la sala que compartían los materiales originales.
console.log('\n[3.8] Placas de deidades y fiestas más grandes, gruesas y con brillo; logos con brillo...');
{
  const PLACA_ALTO = 1.15;   // la placa crece 15 % en alto
  const PLACA_GROSOR = 2.2;  // y el doble de grosor (más 3D, como los letreros de sala)
  const TEXTO_ALTO = 1.15;   // letras 15 % más altas dentro de la placa (≈32 % en total)
  const TEXTO_ANCHO = 1.15;  // y más anchas, sin salir del 94 % del panel de cantera

  // Busca el primer material cuyo nombre comience con un prefijo dado.
  const matByName = (prefix) => gltf.materials.findIndex((m) => (m.name || '').startsWith(prefix));
  // Clona profundamente un material existente (con `JSON.parse(JSON.stringify(...))`) y le añade
  // `emissiveFactor` (luz propia RGB entre 0 y 1) para darle brillo constante.
  const cloneMaterial = (srcIdx, name, emissiveFactor) => {
    const idx = gltf.materials.length;
    gltf.materials.push({ ...JSON.parse(JSON.stringify(gltf.materials[srcIdx])), name, emissiveFactor });
    return idx;
  };
  const MAT_CANTERA_SRC = matByName('mat_letrero_cantera');
  const MAT_TEXTO_SRC = matByName('mat_texto_oro_3d');
  // Brillo propio (emisivo) para que se vean iluminadas como el letrero superior de cada sala:
  // cantera cálida suave y letras doradas con un toque ámbar luminoso.
  const MAT_PLACA_CANTERA_BRILLO = cloneMaterial(MAT_CANTERA_SRC, 'mat_placa_cantera_brillo', [0.32, 0.29, 0.25]);
  const MAT_PLACA_TEXTO_BRILLO = cloneMaterial(MAT_TEXTO_SRC, 'mat_placa_texto_oro_brillo', [0.5, 0.2, 0.0]);

  // Cada malla se duplica solo en el JSON apuntando a los mismos accessors binarios (0 bytes extra en BIN!)
  // pero sustituyendo `material: matIdx` (algunas mallas originales se comparten con otros objetos).
  const meshWithMaterial = (meshIdx, matIdx) => {
    const src = gltf.meshes[meshIdx];
    const idx = gltf.meshes.length;
    gltf.meshes.push({ name: `${src.name}_brillo`, primitives: src.primitives.map((pr) => ({ ...pr, material: matIdx })) });
    return idx;
  };

  let placas = 0;
  nodes.forEach((n) => {
    // Expresión regular: coincide solo con nodos llamados `placa_deidad_*` o `placa_fiesta_*`.
    if (!/^placa_(deidad|fiesta)_/.test(n.name)) return;
    // Escalamos toda la placa en Y (más alta) y en Z (más gruesa/3D), manteniendo su ancho X.
    const [sx, sy, sz] = n.scale || [1, 1, 1];
    n.scale = [sx, sy * PLACA_ALTO, sz * PLACA_GROSOR];

    // Inspeccionamos los hijos con malla de esta placa para encontrar el fondo de cantera y el texto dorado visible.
    const kids = (n.children || []).map((c) => nodes[c]).filter((k) => k.mesh !== undefined);
    const matOf = (k) => gltf.meshes[k.mesh].primitives[0].material;
    const cantera = kids.find((k) => matOf(k) === MAT_CANTERA_SRC);
    // Ignoramos cualquier texto antiguo oculto (`scale[0] === 0`) para tomar solo el texto activo.
    const texto = kids.find((k) => matOf(k) === MAT_TEXTO_SRC && !(k.scale && k.scale[0] === 0));
    if (!cantera || !texto) {
      console.error(`Error: la placa ${n.name} no tiene panel de cantera o texto dorado.`);
      process.exit(1);
    }

    // Texto más grande, limitado al 94 % del ancho real del panel de cantera para que nunca se desborde.
    // `accW(k)` mide el ancho sin escalar (`max[0] - min[0]`) desde el accessor POSITION.
    const accW = (k) => {
      const a = gltf.accessors[gltf.meshes[k.mesh].primitives[0].attributes.POSITION];
      return a.max[0] - a.min[0];
    };
    const [tx, ty, tz] = texto.scale || [1, 1, 1];
    // Escala horizontal máxima permitida antes de tocar los bordes del panel de cantera.
    const maxScaleX = (accW(cantera) * 0.94) / accW(texto);
    // Aplicamos el menor entre el aumento deseado (`tx * TEXTO_ANCHO`) y el límite seguro (`maxScaleX`).
    texto.scale = [Math.min(tx * TEXTO_ANCHO, Math.max(tx, maxScaleX)), ty * TEXTO_ALTO, tz];

    // Asignamos las mallas con los nuevos materiales luminosos (emisivos).
    cantera.mesh = meshWithMaterial(cantera.mesh, MAT_PLACA_CANTERA_BRILLO);
    texto.mesh = meshWithMaterial(texto.mesh, MAT_PLACA_TEXTO_BRILLO);
    placas += 1;
    console.log(`  ✓ ${n.name}: texto ${texto.scale[0].toFixed(2)} × ${texto.scale[1].toFixed(2)}`);
  });
  // Deben ser exactamente 9 placas (6 deidades + 3 fiestas).
  if (placas !== 9) {
    console.error(`Error: se esperaban 9 placas (6 deidades + 3 fiestas) y se encontraron ${placas}.`);
    process.exit(1);
  }

  // Logos institucionales de Bienvenida con brillo propio (se ven más vivos con la luz de la sala).
  // Truco PBR en glTF: al poner `emissiveTexture` apuntando a la MISMA textura que `baseColorTexture`
  // y `emissiveFactor: [0.4, 0.4, 0.4]`, el logo emite un 40% de sus propios colores sin perder contraste.
  let logos = 0;
  gltf.materials.forEach((m) => {
    if (!/^mat_logo_(itt|cecan|solon_arguello)_bienvenida$/.test(m.name || '')) return;
    m.emissiveTexture = { index: m.pbrMetallicRoughness.baseColorTexture.index };
    m.emissiveFactor = [0.4, 0.4, 0.4];
    logos += 1;
  });
  if (logos !== 3) {
    console.error(`Error: se esperaban 3 logos de Bienvenida y se encontraron ${logos}.`);
    process.exit(1);
  }
  console.log('  ✓ Logos ITT, CECAN y Solón Argüello con brillo propio');
}

// ==========================================================================
// 3.9 PLACAS DE GASTRONOMÍA DEL MISMO TAMAÑO DE LETRA QUE DEIDADES Y FIESTAS
//     Las placas bajo cada foto de platillo eran de 1.60 × 0.31 m con letra de 0.126 m. Ahora
//     llevan la misma altura de letra que las de deidades y fiestas (0.205 m), son el doble de
//     gruesas y con el mismo brillo. Límites para no encimarse con las fotos:
//     • ancho: los recuadros están a ~2.09 m entre centros → placa de 1.95 m (14 cm entre placas);
//     • alto: la placa de Tamales queda entre su foto y la de Maíz tostado (0.66 m libres) →
//       placa de 0.52 m pegada a 4 cm bajo su foto (≈9 cm sobre la foto de abajo).
//     Los nombres largos se angostan lo justo para caber en la placa.
// ==========================================================================
console.log('\n[3.9] Placas de gastronomía con letra del tamaño de deidades y fiestas...');
{
  const PLACA_W = 1.95;           // Ancho objetivo final de la placa en metros
  const PLACA_H = 0.52;           // Alto objetivo final de la placa en metros
  const PLACA_GROSOR = 2.2;       // Factor de extrusión en Z para igualar volumen 3D de Deidades/Fiestas
  const GAP_BAJO_FOTO = 0.04;     // Separación limpia de 4cm debajo del marco de madera de cada foto
  const ALTO_LETRA = 0.205;       // altura de mayúsculas de las placas de deidades y fiestas
  const ALTO_LETRA_BASE = 0.101;  // altura de mayúsculas del texto original (sin acentos)
  const BASE_W = 1.2;             // ancho original de la base de madera
  const BASE_H = 0.34;            // alto original de la base de madera

  // Reutilizamos los dos materiales emisivos recién creados en la sección 3.8.
  const matIdx = (name) => gltf.materials.findIndex((m) => m.name === name);
  const MAT_CANTERA_BRILLO = matIdx('mat_placa_cantera_brillo');
  const MAT_TEXTO_BRILLO = matIdx('mat_placa_texto_oro_brillo');
  if (MAT_CANTERA_BRILLO < 0 || MAT_TEXTO_BRILLO < 0) {
    console.error('Error: faltan los materiales con brillo de la sección 3.8.');
    process.exit(1);
  }
  // Helpers cortos para medir las dimensiones locales `(max[k] - min[k])` en el eje `k` (0=X, 1=Y, 2=Z)
  // y para clonar el JSON de una malla cambiándole el material.
  const acc = (node) => gltf.accessors[gltf.meshes[node.mesh].primitives[0].attributes.POSITION];
  const ext = (node, k) => acc(node).max[k] - acc(node).min[k];
  const conMaterial = (meshIdx, mat) => {
    const src = gltf.meshes[meshIdx];
    const idx = gltf.meshes.length;
    gltf.meshes.push({ name: `${src.name}_brillo`, primitives: src.primitives.map((pr) => ({ ...pr, material: mat })) });
    return idx;
  };

  let placas = 0;
  nodes.forEach((recuadro) => {
    // Buscamos cada uno de los 6 recuadros (`recuadro_gastronomia_<nombre>`) y capturamos `<nombre>` en `m[1]`.
    const m = /^recuadro_gastronomia_(.+)$/.exec(recuadro.name || '');
    if (!m) return;
    const kids = (recuadro.children || []).map((c) => nodes[c]);
    const marco = kids.find((k) => k.name === `marco_madera_gastronomia_${m[1]}`);
    const placa = kids.find((k) => k.name === `placa_gastronomia_${m[1]}`);
    if (!marco || !placa) {
      console.error(`Error: ${recuadro.name} no tiene marco o placa.`);
      process.exit(1);
    }
    // Posicionamos el centro de la placa exactamente `mitadFoto + 4cm + mitadPlaca` por debajo del centro de la foto.
    const mitadFoto = ext(marco, 1) / 2;
    placa.translation = [0, -(mitadFoto + GAP_BAJO_FOTO + PLACA_H / 2), 0];
    placa.scale = [1, 1, PLACA_GROSOR];

    // Escalamos las capas de soporte de la placa (madera, oro y cantera) al nuevo tamaño `PLACA_W × PLACA_H`,
    // dejando fuera el nodo de texto para escalar la tipografía por separado sin deformarla innecesariamente.
    const capas = (placa.children || []).map((c) => nodes[c]);
    const texto = capas.find((k) => /^placa_texto_oro_3d_/.test(k.name));
    const cantera = capas.find((k) => /^placa_cantera_/.test(k.name));
    capas.forEach((k) => {
      if (k === texto) return;
      k.scale = [PLACA_W / BASE_W, PLACA_H / BASE_H, 1];
    });
    cantera.mesh = conMaterial(cantera.mesh, MAT_CANTERA_BRILLO);

    // Letra: misma altura que deidades/fiestas (`sy`); angostar (`sx`) solo si el título largo no cabe en el 92 % del panel.
    const sy = ALTO_LETRA / ALTO_LETRA_BASE;
    const anchoPanel = ext(cantera, 0) * cantera.scale[0];
    const sx = Math.min(sy, (anchoPanel * 0.92) / ext(texto, 0));
    texto.scale = [sx, sy, 1];
    // Detalle tipográfico brillante: cuando una palabra lleva tilde (como "MAÍZ TOSTADO"), su caja
    // delimitadora crece hacia arriba por el acento, haciendo que el cuerpo de las mayúsculas se vea
    // ligeramente caído. Calculamos esa altura extra (`extraAcento`) y subimos el texto la mitad para centrar a ojo.
    const extraAcento = Math.max(0, ext(texto, 1) - ALTO_LETRA_BASE);
    // (la caja incluye el acento arriba, así que las mayúsculas quedan por debajo de su centro)
    texto.translation = [0, (extraAcento / 2) * sy, texto.translation?.[2] ?? 0.022];
    texto.mesh = conMaterial(texto.mesh, MAT_TEXTO_BRILLO);
    placas += 1;
    console.log(`  ✓ ${placa.name}: placa ${PLACA_W} × ${PLACA_H} m, texto ${sx.toFixed(2)} × ${sy.toFixed(2)}`);
  });
  // Validación final: deben haberse actualizado exactamente los 6 platillos de Gastronomía.
  if (placas !== 6) {
    console.error(`Error: se esperaban 6 placas de gastronomía y se encontraron ${placas}.`);
    process.exit(1);
  }
}

// ==========================================================================
// PARTE 4: EMPAQUETADO FINAL DEL GLB v16
// ==========================================================================
// ¡Último paso del episodio! Ahora que modificamos el objeto `gltf` (JSON) y anexamos
// todas las nuevas geometrías y texturas a `binBuffer`, toca volver a empaquetar todo
// en un archivo `.glb` binario 100% conforme a la especificación oficial glTF 2.0:
//
//   finalGlb = [header (12B)] + [chunk0Header (8B)] + [JSON padded a 4B]
//                             + [chunk1Header (8B)] + [BIN padded a 4B]

// Actualizamos la longitud declarada del buffer binario principal para que coincida con `binBuffer.length`.
gltf.buffers[0].byteLength = binBuffer.length;

// 1) Serializamos el árbol `gltf` modificado a una cadena UTF-8 en bytes.
let newJsonBytes = Buffer.from(JSON.stringify(gltf), 'utf8');
// La norma glTF 2.0 exige que el Chunk JSON sea múltiplo de 4 bytes y se rellene con ESPACIOS (`0x20`).
const jsonPad = (4 - (newJsonBytes.length % 4)) % 4;
if (jsonPad > 0) {
  newJsonBytes = Buffer.concat([newJsonBytes, Buffer.from(' '.repeat(jsonPad), 'utf8')]);
}

// 2) La norma glTF 2.0 exige que el Chunk BIN también sea múltiplo de 4 bytes, pero rellenado con CEROS (`0x00`).
const binPad = (4 - (binBuffer.length % 4)) % 4;
if (binPad > 0) {
  binBuffer = Buffer.concat([binBuffer, Buffer.alloc(binPad)]);
}

// Calculamos las longitudes definitivas de ambos chunks y el tamaño total del archivo `.glb`.
const newC0Len = newJsonBytes.length;
const newC1Len = binBuffer.length;
// 12 (cabecera global) + 8 (cabecera JSON) + JSON + 8 (cabecera BIN) + BIN.
const newTotalLen = 12 + 8 + newC0Len + 8 + newC1Len;

// 3) Construimos la cabecera global GLB de 12 bytes: "glTF" + versión 2 + tamaño total (uint32 LE).
const header = Buffer.alloc(12);
header.write('glTF', 0, 4, 'ascii');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(newTotalLen, 8);

// 4) Construimos la cabecera del Chunk 0 (8 bytes): longitud del JSON + identificador ASCII "JSON".
const chunk0Header = Buffer.alloc(8);
chunk0Header.writeUInt32LE(newC0Len, 0);
chunk0Header.write('JSON', 4, 4, 'ascii');

// 5) Construimos la cabecera del Chunk 1 (8 bytes): longitud del BIN + identificador ASCII "BIN\0".
const chunk1Header = Buffer.alloc(8);
chunk1Header.writeUInt32LE(newC1Len, 0);
chunk1Header.write('BIN\x00', 4, 4, 'ascii');

// Unimos las 5 piezas binarias en un solo `Buffer` contiguo en memoria.
const finalGlb = Buffer.concat([
  header,
  chunk0Header,
  newJsonBytes,
  chunk1Header,
  binBuffer
]);

// Escribimos el archivo `public/museo_wixarika_v16.glb` en disco y mostramos su tamaño en megabytes.
fs.writeFileSync(outputPath, finalGlb);
const sizeMb = (finalGlb.length / (1024 * 1024)).toFixed(2);
console.log(`\n¡Listo! Archivo generado: ${outputPath} (${sizeMb} MB)`);
