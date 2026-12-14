/**
 * ============================================================================
 * 🎬 EPISODIO: PRUEBAS AUTOMATIZADAS DE LOS PENDIENTES DEL EQUIPO (BiblioVR)
 * Archivo: src/components/pendientesEquipo.test.js
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este recorrido línea por línea de uno de los archivos
 * más útiles del proyecto Museo Virtual Wixárika (BiblioVR).
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Imagina que el equipo revisa la aplicación pensando en visitantes reales de
 * una biblioteca (incluyendo adultos mayores) y detecta acuerdos importantes:
 *   - Que los tutoriales tengan frases súper cortas para entrar sin leer mucho.
 *   - Que si se va el internet, el reproductor de video muestre un aviso amable
 *     y no un mensaje técnico de "error".
 *   - Que el texto en el visor VR sea negro y el resaltado de botones sea azul.
 *   - Que el modelo 3D (.glb) tenga placas gruesas con brillo, logos luminosos
 *     y el cuadro de Bienvenida del Ojo de Dios con la ilustración correcta.
 *   - Que al abrir un panel flotante 3D (menú o ficha), el clic/puntero elija
 *     primero ese panel aunque haya un mueble más cerca en la sala.
 *   - Que ningún texto 3D use caracteres fuera de Latin-1 (porque la fuente 3D
 *     de Troika fallaría al dibujarlos).
 *   - Que todos los íconos VR, videos MP4, pósters y citas bibliográficas APA 7
 *     existan y cumplan con las reglas acordadas.
 *
 * Este archivo convierte cada uno de esos acuerdos en una PRUEBA AUTOMATIZADA
 * (regression test). Así, cada vez que alguien ejecuta `npm test`, la máquina
 * revisa todo en segundos y avisa de inmediato si un cambio rompió algo.
 *
 * ¿QUÉ CONCEPTOS CLAVE APRENDERÁS AQUÍ?
 *   1. Vitest: cómo estructurar pruebas con `describe`, `it`, `expect` y
 *      distintos comparadores (matchers) como `toBe`, `toEqual`, `toMatch`,
 *      `toHaveLength`, `toContain`, `toBeGreaterThan`, `.not`, etc.
 *   2. Node.js (`node:fs` y `node:path`): cómo leer archivos reales del disco,
 *      verificar si existen, medir su tamaño en bytes y construir rutas seguras.
 *   3. Anatomía binaria de un archivo `.glb` (glTF 2.0): cómo extraer el JSON
 *      interno y los bytes exactos de una textura desde un `Buffer` binario.
 *   4. JavaScript asíncrono (`async` / `await`) e imports dinámicos (`import()`).
 *   5. Three.js en pruebas: crear objetos 3D (`Group`, `Mesh`, `userData`) en
 *      memoria sin abrir un navegador para probar prioridad de raycasting.
 *   6. React + DOM en pruebas: montar un componente real con `createRoot` y
 *      `act`, simular `window.matchMedia` (mouse vs táctil) y limpiar el DOM.
 *   7. Expresiones regulares (RegExp) y validación de caracteres Latin-1.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 *   - Lee constantes y componentes de:
 *       * src/components/Tutorial2D.jsx
 *       * src/components/DrawOnTop.jsx
 *       * src/components/wixarika/WixarikaVRTutorialPanel.jsx
 *       * src/components/wixarika/WixarikaVRVideoPlayer.jsx
 *       * src/components/wixarika/VRText.jsx
 *       * src/components/wixarika/ButtonShadow.jsx
 *       * src/components/wixarika/WixarikaWallButtons.jsx
 *       * src/components/wixarika/WixarikaWelcomeDashboard.jsx
 *       * src/components/wixarika/LucideVRIcon.jsx
 *       * src/components/wixarika/wixarikaArtworksData.js
 *       * src/components/wixarika/referencesData.js
 *   - Inspecciona activos reales generados en `public/`:
 *       * public/museo_wixarika_v16.glb
 *       * public/texturas/ojo_de_dios_bienvenida.jpg
 *       * Los videos .mp4 y pósters del tutorial 2D.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// SECCIÓN 1: IMPORTS (HERRAMIENTAS DE PRUEBA, NODE.JS Y CONSTANTES DE LA APP)
// ----------------------------------------------------------------------------

// De Vitest (el motor de pruebas del proyecto) traemos tres piezas básicas:
// - `describe`: agrupa varias pruebas relacionadas bajo un mismo título.
// - `it`: define un caso de prueba individual (lo que queremos verificar).
// - `expect`: crea una afirmación ("espero que X sea igual a Y").
import { describe, it, expect } from 'vitest';

// `node:fs` (File System) es el módulo nativo de Node.js para interactuar con
// archivos del disco duro: leer archivos, revisar si existen y medir su tamaño.
import fs from 'node:fs';

// `node:path` es el módulo nativo de Node.js para unir y resolver rutas de
// carpetas de forma segura sin importar si estás en Windows, Mac o Linux.
import path from 'node:path';

// Traemos los textos de los pasos del tutorial 2D (tanto para mouse en PC como
// para pantalla táctil en celular/tablet) definidos en Tutorial2D.jsx.
import { TUTORIAL_2D_MOUSE_STEPS, TUTORIAL_2D_TOUCH_STEPS } from './Tutorial2D.jsx';

// Traemos los textos de los pasos del tutorial que aparece dentro del visor VR.
import { VR_TUTORIAL_STEPS } from './wixarika/WixarikaVRTutorialPanel.jsx';

// Traemos el mensaje que se muestra cuando no hay internet para cargar el video.
import { VIDEO_UNAVAILABLE_MSG } from './wixarika/WixarikaVRVideoPlayer.jsx';

// Traemos el color oficial que usa nuestro componente VRText para textos 3D.
import { VR_TEXT_COLOR } from './wixarika/VRText.jsx';

// Traemos el color azul que resalta botones seleccionados o apuntados en VR.
import { HOVER_BLUE } from './wixarika/ButtonShadow.jsx';

// ----------------------------------------------------------------------------
// SECCIÓN 2: FUNCIONES AUXILIARES PARA INSPECCIONAR EL ARCHIVO 3D (.glb)
// ----------------------------------------------------------------------------

// Lee del disco el archivo binario `public/museo_wixarika_v16.glb` y devuelve
// un `Buffer` (una secuencia cruda de bytes en memoria).
// `path.resolve('public', 'museo_wixarika_v16.glb')` construye la ruta absoluta
// partiendo de la raíz del proyecto.
const readGlb = () => fs.readFileSync(path.resolve('public', 'museo_wixarika_v16.glb'));

// Extrae y convierte a objeto JavaScript la parte JSON que vive dentro del GLB.
// ¿Cómo funciona un archivo GLB por dentro? (Especificación oficial glTF 2.0):
//   - Bytes 0..11  (12 bytes): Cabecera global del archivo GLB ("glTF", versión, longitud total).
//   - Bytes 12..15 (4 bytes) : Tamaño en bytes del bloque JSON (entero sin signo Little-Endian de 32 bits).
//   - Bytes 16..19 (4 bytes) : Tipo de bloque ("JSON").
//   - Bytes 20..(20 + tamaño): El texto JSON en UTF-8 que describe nodos, mallas, materiales y texturas.
// Si no le pasamos `buf`, el parámetro por defecto llama automáticamente a `readGlb()`.
const readGltf = (buf = readGlb()) => JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));

// ----------------------------------------------------------------------------
// SECCIÓN 3: SUITE PRINCIPAL — PENDIENTES ACORDADOS EN LA REVISIÓN DEL EQUIPO
// ----------------------------------------------------------------------------

// `describe` abre un bloque temático que agrupa 6 pruebas de acuerdos generales.
describe('Pendientes del equipo (revisión de la app)', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1: Longitud y claridad de los tutoriales (accesibilidad)
  // --------------------------------------------------------------------------
  it('tutoriales mínimos: pocas frases y cortas, para entrar sin leer mucho', () => {
    // Recorremos con un bucle `for...of` las tres listas de instrucciones:
    // mouse 2D, táctil 2D y visor VR.
    for (const steps of [TUTORIAL_2D_MOUSE_STEPS, TUTORIAL_2D_TOUCH_STEPS, VR_TUTORIAL_STEPS]) {
      // Cada tutorial debe tener como máximo 4 pasos (`<= 4`) para no abrumar.
      expect(steps.length).toBeLessThanOrEqual(4);
      // Para cada frase (`line`), la partimos por espacios (`split(' ')`) para
      // contar palabras y exigimos que ninguna supere las 9 palabras.
      steps.forEach((line) => expect(line.split(' ').length).toBeLessThanOrEqual(9));
    }
    // Además, el tutorial dentro del visor VR debe tener exactamente 3 pasos.
    expect(VR_TUTORIAL_STEPS).toHaveLength(3);
    // En VR se menciona que también se puede usar el botón del visor.
    // `.some(...)` devuelve `true` si AL MENOS una línea cumple la condición;
    // la expresión regular `/botón del visor/i` ignora mayúsculas y minúsculas (`/i`).
    expect(VR_TUTORIAL_STEPS.some((l) => /botón del visor/i.test(l))).toBe(true);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Mensaje amigable sin conexión en el reproductor de video
  // --------------------------------------------------------------------------
  it('sin internet el video muestra un aviso neutro, no un error técnico', () => {
    // Pasamos el texto a minúsculas con `.toLowerCase()` para que la búsqueda
    // no dependa de mayúsculas, y con `.not.toContain(...)` garantizamos que
    // NO aparezcan palabras alarmantes o técnicas como "error" ni "no se pudo".
    expect(VIDEO_UNAVAILABLE_MSG.toLowerCase()).not.toContain('error');
    expect(VIDEO_UNAVAILABLE_MSG.toLowerCase()).not.toContain('no se pudo');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Paleta de alto contraste en VR (texto negro y hover azul)
  // --------------------------------------------------------------------------
  it('texto negro en el visor y resaltado azul de lo seleccionado', () => {
    // `toBe` verifica igualdad estricta (`===`): el texto 3D debe ser negro puro.
    expect(VR_TEXT_COLOR).toBe('#000000');
    // `toMatch` valida contra una regex: el azul de resaltado debe ser `#2563eb`
    // (aceptando mayúsculas o minúsculas gracias a la bandera `i`).
    expect(HOVER_BLUE).toMatch(/^#2563eb$/i);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 4: Inspección directa del modelo 3D GLB (placas y logos)
  // --------------------------------------------------------------------------
  it('GLB: placas de deidades y fiestas con brillo y más gruesas; logos con brillo', () => {
    // Cargamos el árbol JSON del modelo 3D actual.
    const gltf = readGltf();
    // Filtramos todos los nodos (`gltf.nodes`) cuyo nombre empiece (`^`) por
    // `placa_deidad_` o `placa_fiesta_`.
    const placas = gltf.nodes.filter((n) => /^placa_(deidad|fiesta)_/.test(n.name));
    // Deben existir exactamente 9 placas en el museo.
    expect(placas).toHaveLength(9);
    // Revisamos las propiedades geométricas y de material de cada placa `p`.
    placas.forEach((p) => {
      // En 3D, `p.scale` es un arreglo `[escalaX, escalaY, escalaZ]`.
      // Aquí confirmamos que el grosor en Z (`scale[2]`) sea más del doble que X (`scale[0]`),
      // y que la altura en Y (`scale[1]`) sea mayor que X (`scale[0]`).
      expect(p.scale[2]).toBeGreaterThan(p.scale[0] * 2); // el doble de grosor
      expect(p.scale[1]).toBeGreaterThan(p.scale[0]); // más altas
      // Ahora averiguamos qué materiales usan las piezas hijas de esta placa:
      // 1. `p.children` guarda los índices de los nodos hijos; los traducimos a objetos nodo.
      // 2. `.filter((k) => k.mesh !== undefined)` deja solo hijos que tienen geometría (malla).
      // 3. Navegamos la estructura glTF: nodo -> malla -> primera primitiva -> índice de material -> nombre del material.
      const mats = p.children.map((c) => gltf.nodes[c]).filter((k) => k.mesh !== undefined)
        .map((k) => gltf.materials[gltf.meshes[k.mesh].primitives[0].material].name);
      // Cada placa debe usar tanto el material de cantera con brillo como el texto dorado con brillo.
      expect(mats).toContain('mat_placa_cantera_brillo');
      expect(mats).toContain('mat_placa_texto_oro_brillo');
    });
    // Ahora filtramos en `gltf.materials` los materiales de los 3 logos institucionales
    // de la sala de bienvenida: ITT, CECAN y Solón Argüello.
    const logos = gltf.materials.filter((m) => /^mat_logo_(itt|cecan|solon_arguello)_bienvenida$/.test(m.name));
    // Confirmamos que están los 3 logos.
    expect(logos).toHaveLength(3);
    // Cada logo debe tener una textura emisiva (`emissiveTexture`) y un factor
    // emisivo positivo en el canal rojo (`emissiveFactor[0] > 0`) para verse iluminado.
    logos.forEach((m) => {
      expect(m.emissiveTexture).toBeDefined();
      expect(m.emissiveFactor[0]).toBeGreaterThan(0);
    });
  });

  // --------------------------------------------------------------------------
  // PRUEBA 5: Cuadro de Bienvenida "Ojo de Dios" (nodo, ficha, medidas y textura)
  // --------------------------------------------------------------------------
  // Nota el `async`: esta prueba usa `await import(...)` para cargar otros
  // módulos dinámicamente dentro del cuerpo de la prueba.
  it('Bienvenida: el ojo de Dios abre su ficha, muestra la ilustración de Chapela y cita sus páginas', async () => {
    // Leemos el binario completo del GLB una sola vez y lo reutilizamos para sacar el JSON.
    const glb = readGlb();
    const gltf = readGltf(glb);
    // Pequeña función de ayuda para encontrar un nodo por su nombre exacto en `gltf.nodes`.
    const byName = (n) => gltf.nodes.find((node) => node.name === n);
    // El antiguo mapa de Nayarit ya no debe existir en la escena 3D.
    expect(gltf.nodes.some((n) => /mapa_nayarit/.test(n.name))).toBe(false);
    // Obtenemos la estación interactiva del cuadro del Ojo de Dios.
    const station = byName('cuadro_bienvenida_ojo_de_dios');
    // Sacamos la lista con los nombres de todos sus nodos hijos (`|| []` evita error si no hubiera hijos).
    const childNames = (station.children || []).map((i) => gltf.nodes[i].name);
    // El lienzo de la ilustración SÍ debe ser hijo de la estación (para abrir la ficha al tocarlo).
    expect(childNames).toContain('lienzo_ojo_de_dios_bienvenida');
    // En cambio, el logo del CECAN NO debe estar dentro de la estación (para que tocar el logo no abra la ficha).
    expect(childNames).not.toContain('logo_cecan_bienvenida'); // el logo no abre la ficha
    // Importamos dinámicamente los datos de obras de bienvenida y la función que formatea citas.
    const { WIXARIKA_WELCOME_PIECES } = await import('./wixarika/wixarikaArtworksData.js');
    const { artworkSourceLabel } = await import('./wixarika/referencesData.js');
    // `toEqual` compara el contenido interno de arreglos/objetos (no solo su referencia en memoria).
    // Confirmamos que la pieza registrada en bienvenida apunta justo a `cuadro_bienvenida_ojo_de_dios`.
    expect(WIXARIKA_WELCOME_PIECES.map((p) => p.stationName)).toEqual(['cuadro_bienvenida_ojo_de_dios']);
    // Confirmamos que la etiqueta bibliográfica cita exactamente a Chapela (2021) y sus páginas.
    expect(artworkSourceLabel('bienvenida_ojo_de_dios')).toBe(
      'Fuente: Chapela (2021, pp. 10, 29, 46)'
    );
    // Ahora verificamos que la geometría del lienzo encaje exactamente dentro de su marco.
    // Obtenemos el nodo del lienzo y su primitiva de malla (donde viven vértices y material).
    const lienzo = byName('lienzo_ojo_de_dios_bienvenida');
    const lienzoPrimitiva = gltf.meshes[lienzo.mesh].primitives[0];
    // Los cuadros gemelos de Bienvenida tienen el mismo espacio interior.
    // Comparamos contra el panel gemelo (`letrero_bienvenida_fondo_cantera`).
    const panelGemelo = gltf.meshes[byName('letrero_bienvenida_fondo_cantera').mesh].primitives[0];
    // En glTF, `accessors[attributes.POSITION]` trae las coordenadas `min: [x, y, z]`
    // y `max: [x, y, z]` de la caja delimitadora (bounding box) de los vértices.
    const marcoInterior = gltf.accessors[panelGemelo.attributes.POSITION];
    const ilustracion = gltf.accessors[lienzoPrimitiva.attributes.POSITION];
    // Con `.slice(0, 2)` tomamos solo `[x, y]` (ancho y alto) y comprobamos que coinciden al milímetro.
    expect(ilustracion.min.slice(0, 2)).toEqual(marcoInterior.min.slice(0, 2));
    expect(ilustracion.max.slice(0, 2)).toEqual(marcoInterior.max.slice(0, 2));
    // Por último, comprobamos BYTE POR BYTE que la textura incrustada en el GLB sea
    // exactamente el archivo `public/texturas/ojo_de_dios_bienvenida.jpg`.
    // Seguimos la cadena glTF: primitiva -> material -> textura de color base -> imagen -> bufferView.
    const material = gltf.materials[lienzoPrimitiva.material];
    const textura = gltf.textures[material.pbrMetallicRoughness.baseColorTexture.index];
    const vista = gltf.bufferViews[gltf.images[textura.source].bufferView];
    // El bloque binario sigue a la cabecera GLB y al bloque JSON, cada bloque con su cabecera:
    //   12 bytes (cabecera GLB)
    // +  8 bytes (cabecera del chunk JSON)
    // +  glb.readUInt32LE(12) (longitud exacta del chunk JSON)
    // +  8 bytes (cabecera del chunk BIN)
    // +  vista.byteOffset (posición de esta imagen dentro del chunk BIN)
    const inicio = 12 + 8 + glb.readUInt32LE(12) + 8 + vista.byteOffset;
    // Leemos el archivo original `.jpg` desde la carpeta `public/texturas/`.
    const imagen = fs.readFileSync(path.resolve('public', 'texturas', 'ojo_de_dios_bienvenida.jpg'));
    // Recortamos ese rango exacto del Buffer del GLB con `subarray` y comparamos igualdad binaria con `.equals()`.
    expect(glb.subarray(inicio, inicio + vista.byteLength).equals(imagen)).toBe(true);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 6: Botones montados en las paredes del museo
  // --------------------------------------------------------------------------
  it('botones de pared: mismo botón que el resto, con "Referencias" y "Menú"', async () => {
    // Leemos el JSON del GLB para verificar la existencia de los nodos ancla.
    const gltf = readGltf();
    // Comprobamos que el botón "Acerca de" de bienvenida esté presente en el GLB.
    expect(gltf.nodes.some((n) => n.name === 'boton_bienvenida_acerca_de')).toBe(true);
    // Importamos la lista de botones de pared configurados en React.
    const { WALL_BUTTONS } = await import('./wixarika/WixarikaWallButtons.jsx');
    // Verificamos que sus etiquetas sean exactamente 'Referencias' y 'Menú' en ese orden.
    expect(WALL_BUTTONS.map((b) => b.label)).toEqual(['Referencias', 'Menú']);
    // Cada botón define un `anchor` (nombre del nodo 3D donde se cuelga); todos deben existir en el GLB.
    WALL_BUTTONS.forEach((b) => expect(gltf.nodes.some((n) => n.name === b.anchor)).toBe(true));
  });
});

// ----------------------------------------------------------------------------
// SECCIÓN 4: PRIORIDAD DE SELECCIÓN (RAYCASTING) EN PANELES "DRAW ON TOP"
// ----------------------------------------------------------------------------

// En 3D, un "raycaster" lanza un rayo invisible desde el puntero o el control VR
// y devuelve todos los objetos que atraviesa ordenados del más cercano al más lejano.
// Cuando mostramos un menú o ficha con `DrawOnTop` (dibujado siempre encima de la sala),
// queremos que el usuario pueda hacer clic en sus botones aunque una mesa esté más cerca.
describe('Paneles dibujados encima: también se seleccionan primero', () => {
  it('las intersecciones de un panel (menú/ficha) van antes que las de la sala, aunque estén más lejos', async () => {
    // Importamos Three.js para construir objetos 3D reales en memoria y la función a probar.
    const THREE = await import('three');
    const { prioritizeOnTopHits } = await import('./DrawOnTop.jsx');
    // Creamos un `THREE.Group` que representa un panel flotante (menú o ficha).
    const panel = new THREE.Group();
    // En Three.js, `userData` es un objeto libre para guardar etiquetas personalizadas;
    // aquí marcamos el panel con `drawOnTop = true`, igual que hace el componente `DrawOnTop`.
    panel.userData.drawOnTop = true;
    // Creamos un `THREE.Mesh` para simular un botón y lo metemos dentro del panel.
    const boton = new THREE.Mesh();
    panel.add(boton);
    // Creamos otro `THREE.Mesh` suelto para simular una mesa normal de la sala.
    const mesa = new THREE.Mesh();
    // Simulamos los impactos (`hits`) tal como los entrega el raycaster de Three.js:
    // la mesa está más cerca (4.2 m) que el botón del panel (4.34 m).
    const hits = [
      { object: mesa, distance: 4.2 },
      { object: boton, distance: 4.34 }
    ];
    // Pasamos los impactos por `prioritizeOnTopHits` para reordenarlos.
    const ordered = prioritizeOnTopHits(hits);
    // Confirmamos que `boton` subió al primer lugar (`[0]`) y `mesa` bajó al segundo (`[1]`).
    expect(ordered[0].object).toBe(boton);
    expect(ordered[1].object).toBe(mesa);
    // Sin paneles, el orden por distancia no cambia.
    expect(prioritizeOnTopHits([hits[0]])).toEqual([hits[0]]);
  });
});

// ----------------------------------------------------------------------------
// SECCIÓN 5: COMPATIBILIDAD DE CARACTERES LATIN-1 EN EL MANUAL DE USO 3D
// ----------------------------------------------------------------------------

// El texto 3D en BiblioVR usa Troika Text con una fuente local Latin-1.
// Si metemos símbolos fuera de Latin-1 (códigos mayores a 255 / 0xff, como la viñeta "•"),
// Troika intenta descargar una fuente extra de internet y el texto puede quedar invisible.
describe('Acerca de: manual de uso', () => {
  it('el manual reutiliza los pasos de los tutoriales y solo usa caracteres que la fuente 3D ya trae', async () => {
    // Importamos la línea específica de controles táctiles que muestra el panel "Acerca de".
    const { MANUAL_TOUCH_LINE } = await import('./wixarika/WixarikaWelcomeDashboard.jsx');
    // Juntamos en un solo arreglo todas las frases del manual usando el operador spread (`...`).
    const lines = [...TUTORIAL_2D_MOUSE_STEPS, MANUAL_TOUCH_LINE, ...VR_TUTORIAL_STEPS];
    // Nada fuera de Latin-1 (p. ej. "•" obligaba a descargar otra fuente y el texto no aparecía).
    // `[...l]` separa la cadena en caracteres individuales y `.every(...)` comprueba
    // que el código numérico de cada carácter (`charCodeAt(0)`) sea menor o igual a `0xff` (255).
    lines.forEach((l) => expect([...l].every((ch) => ch.charCodeAt(0) <= 0xff)).toBe(true));
    // Reafirmamos que el bloque VR del manual sigue mencionando el botón del visor.
    expect(VR_TUTORIAL_STEPS.some((l) => /botón del visor/i.test(l))).toBe(true);
  });
});

// ----------------------------------------------------------------------------
// SECCIÓN 6: ÍCONOS LUCIDE DEL TUTORIAL DENTRO DEL VISOR VR
// ----------------------------------------------------------------------------

describe('Tutorial del visor con íconos', () => {
  it('cada paso tiene su ícono de Lucide', async () => {
    // Importamos los nombres de íconos asignados a cada paso VR y el catálogo SVG 3D.
    const { VR_TUTORIAL_ICONS } = await import('./wixarika/WixarikaVRTutorialPanel.jsx');
    const { LUCIDE_SVG_PATHS } = await import('./wixarika/LucideVRIcon.jsx');
    // Debe existir exactamente un ícono por cada paso del tutorial VR.
    expect(VR_TUTORIAL_ICONS).toHaveLength(VR_TUTORIAL_STEPS.length);
    // Cada nombre listado en `VR_TUTORIAL_ICONS` debe existir como clave en `LUCIDE_SVG_PATHS`
    // (si no existiera, `LUCIDE_SVG_PATHS[name]` sería `undefined` y fallaría el test).
    VR_TUTORIAL_ICONS.forEach((name) => expect(LUCIDE_SVG_PATHS[name]).toBeDefined());
  });
});

// ----------------------------------------------------------------------------
// SECCIÓN 7: VIDEOS MP4, PÓSTERS Y RENDERIZADO REAL DEL COMPONENTE TUTORIAL 2D
// ----------------------------------------------------------------------------

describe('Videos del tutorial 2D', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 7.1: Verificación física de archivos .mp4 y pósters en `public/`
  // --------------------------------------------------------------------------
  it('cada paso de 2D tiene su archivo mp4 y poster en public/', async () => {
    // Importamos las listas de videos/pósters para computadora (mouse) y celular (touch).
    const { TUTORIAL_2D_MOUSE_VIDEOS, TUTORIAL_2D_TOUCH_VIDEOS } = await import('./Tutorial2D.jsx');

    // Cada lista de videos debe coincidir en longitud con su respectiva lista de pasos de texto.
    expect(TUTORIAL_2D_MOUSE_VIDEOS).toHaveLength(TUTORIAL_2D_MOUSE_STEPS.length);
    expect(TUTORIAL_2D_TOUCH_VIDEOS).toHaveLength(TUTORIAL_2D_TOUCH_STEPS.length);

    // Unimos ambos arreglos en uno solo para validar todos los archivos con un único recorrido.
    const allMedia = [...TUTORIAL_2D_MOUSE_VIDEOS, ...TUTORIAL_2D_TOUCH_VIDEOS];
    // Desestructuramos `{ src, poster }` de cada entrada y revisamos ambos archivos.
    allMedia.forEach(({ src, poster }) => {
      [src, poster].forEach((file) => {
        // `toBeTruthy()` garantiza que la ruta no esté vacía, `null` ni `undefined`.
        expect(file).toBeTruthy();
        // Quitamos el prefijo `./` (si lo tiene) y construimos la ruta absoluta dentro de `public/`.
        // `process.cwd()` devuelve la carpeta raíz desde donde se ejecutan las pruebas.
        const abs = path.resolve(process.cwd(), 'public', file.replace(/^\.\//, ''));
        // Verificamos que el archivo exista realmente en disco. El segundo argumento `file`
        // es un mensaje personalizado que Vitest muestra si la prueba falla, indicando cuál faltó.
        expect(fs.existsSync(abs), file).toBe(true);
        // Obtenemos los metadatos del archivo con `fs.statSync(abs)` y leemos su peso en bytes.
        const size = fs.statSync(abs).size;
        // Debe pesar más de 1 KB (1024 bytes) para detectar archivos vacíos o corruptos.
        expect(size).toBeGreaterThan(1024);
        // Debe pesar menos de 25 MB para que la aplicación cargue ágil en la biblioteca.
        expect(size).toBeLessThan(25 * 1024 * 1024);
      });
    });
  });

  // --------------------------------------------------------------------------
  // PRUEBA 7.2: Renderizado real en React (DOM virtual) para PC y móvil
  // --------------------------------------------------------------------------
  it('Tutorial2D renderiza un video en silencio y bucle por cada paso', async () => {
    // Importamos React, su utilidad `act` (para sincronizar renders en pruebas),
    // `createRoot` (API moderna de React 18+ para montar componentes en el DOM)
    // y el componente `Tutorial2D` junto con sus arreglos de medios.
    const React = await import('react');
    const { act } = React;
    const { createRoot } = await import('react-dom/client');
    const { Tutorial2D, TUTORIAL_2D_TOUCH_VIDEOS, TUTORIAL_2D_MOUSE_VIDEOS } = await import('./Tutorial2D.jsx');

    // Bandera oficial que le dice a React: "estamos dentro de un entorno de pruebas con `act()`",
    // evitando advertencias en consola al usar `act` sin Testing Library.
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    // Guardamos la implementación original de `window.matchMedia` para restaurarla al final
    // (¡regla de oro al mockear objetos globales: deja todo como lo encontraste!).
    const originalMatchMedia = window.matchMedia;

    // Probamos ambos tipos de dispositivo en un bucle:
    // - `fine = true`: puntero fino (computadora con ratón).
    // - `fine = false`: puntero grueso (celular o tablet táctil).
    for (const fine of [true, false]) {
      // Simulamos (mockeamos) `window.matchMedia` devolviendo el valor de `fine`.
      window.matchMedia = () => ({ matches: fine });
      // Creamos un `<div>` contenedor en el documento virtual y lo añadimos al `<body>`.
      const container = document.createElement('div');
      document.body.appendChild(container);
      // Creamos una raíz de React sobre ese contenedor.
      const root = createRoot(container);
      // Montamos `<Tutorial2D onClose={() => {}} />` dentro de `act(...)` para que React
      // termine de pintar el DOM antes de nuestras verificaciones.
      act(() => root.render(React.createElement(Tutorial2D, { onClose: () => {} })));

      // Elegimos qué lista de videos esperar según el modo simulado (operador ternario).
      const expected = fine ? TUTORIAL_2D_MOUSE_VIDEOS : TUTORIAL_2D_TOUCH_VIDEOS;
      // Buscamos todas las etiquetas `<video>` pintadas y convertimos el NodeList a arreglo con `[...]`.
      const videos = [...container.querySelectorAll('video')];
      // La cantidad de `<video>` renderizados debe coincidir con la cantidad esperada.
      expect(videos).toHaveLength(expected.length);
      // Revisamos cada etiqueta `<video>` (`v`) en su posición (`idx`).
      videos.forEach((v, idx) => {
        // Verificamos que los atributos `src` y `poster` apunten al archivo correcto.
        expect(v.getAttribute('src')).toBe(expected[idx].src);
        expect(v.getAttribute('poster')).toBe(expected[idx].poster);
        // `muted`: obligatorio en silencio (no molesta en biblioteca y permite autoplay en navegadores).
        expect(v.muted).toBe(true);
        // `loop`: el clip se repite continuamente mientras el visitante lo observa.
        expect(v.loop).toBe(true);
        // `playsInline`: evita que navegadores móviles (como Safari en iOS) abran el video en pantalla completa.
        expect(v.playsInline || v.hasAttribute('playsinline')).toBe(true);
      });

      // Limpiamos la escena de prueba: desmontamos React y borramos el `<div>` del DOM.
      act(() => root.unmount());
      container.remove();
    }

    // Restauramos `window.matchMedia` a su valor original para no afectar otras pruebas.
    window.matchMedia = originalMatchMedia;
  });
});

// ----------------------------------------------------------------------------
// SECCIÓN 8: RIGOR ACADÉMICO — REFERENCIAS BIBLIOGRÁFICAS APA 7 VERIFICADAS
// ----------------------------------------------------------------------------

// Cada ficha del museo (obras, platillos gastronómicos y piezas de bienvenida)
// debe respaldar su contenido cultural con fuentes reales, recientes y bien citadas.
describe('Referencias APA 7 verificadas', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 8.1: Todas las fichas tienen fuente válida y formato correcto
  // --------------------------------------------------------------------------
  it('cada ficha tiene fuentes existentes y su etiqueta "Fuente: Autor (año, p. X)"', async () => {
    // Importamos el catálogo de fuentes, el mapa obra->fuentes y el formateador de etiquetas.
    const { SOURCES, ARTWORK_SOURCES, artworkSourceLabel } = await import('./wixarika/referencesData.js');
    // Importamos los tres catálogos de fichas del museo.
    const { WIXARIKA_ARTWORKS, WIXARIKA_GASTRONOMY_DISHES, WIXARIKA_WELCOME_PIECES } = await import('./wixarika/wixarikaArtworksData.js');
    // Unimos los tres catálogos con spread (`...`) y revisamos cada ficha `a`.
    [...WIXARIKA_ARTWORKS, ...WIXARIKA_GASTRONOMY_DISHES, ...WIXARIKA_WELCOME_PIECES].forEach((a) => {
      // Buscamos la lista de identificadores de fuente asociados al `id` de esta ficha.
      const ids = ARTWORK_SOURCES[a.id];
      // Debe existir y tener al menos una fuente (`length > 0`).
      expect(ids && ids.length).toBeGreaterThan(0);
      // Cada identificador listado debe existir realmente dentro del diccionario `SOURCES`.
      ids.forEach((id) => expect(SOURCES[id]).toBeDefined());
      // Generamos la etiqueta final que verá el usuario en la ficha.
      const label = artworkSourceLabel(a.id);
      // Validamos con expresión regular que siga exactamente el patrón:
      // "Fuente:" o "Fuentes:", autor, año de 4 dígitos (19xx o 20xx) y página (`p. X` / `pp. X, Y`)
      // o marca de tiempo de video (`m:ss`).
      expect(label).toMatch(/^Fuentes?: .+\((19|20)\d{2}, (pp?\. [\d, -]+|\d+:\d{2})\)$/);
      // No debe contener punto y coma (`;`), según el estilo acordado para lectura simple.
      expect(label).not.toMatch(/;/);
    });
  });

  // --------------------------------------------------------------------------
  // PRUEBA 8.2: Vigencia de fuentes (>= 2016) y pruebas de `citeWithPages`
  // --------------------------------------------------------------------------
  it('no se usan fuentes anteriores a 2016 (Lumholtz 1900 retirada)', async () => {
    // Importamos las fuentes y la función auxiliar que agrega número de página o minuto a una cita.
    const { SOURCES, citeWithPages } = await import('./wixarika/referencesData.js');
    // Confirmamos que la fuente antigua `lumholtz1900` fue retirada del catálogo.
    expect(SOURCES.lumholtz1900).toBeUndefined();
    // Recorremos todos los objetos de `SOURCES` con `Object.values(...)`.
    Object.values(SOURCES).forEach((src) => {
      // Extraemos los 4 dígitos del año al final de `src.cita` (grupo de captura `[1]`),
      // los convertimos a número con `Number(...)` y verificamos que sean >= 2016.
      expect(Number(src.cita.match(/\((\d{4})\)$/)[1])).toBeGreaterThanOrEqual(2016);
    });
    // Probamos los tres formatos que produce `citeWithPages`:
    // 1. Una sola página -> usa `p.`
    expect(citeWithPages('chapela2021', '10')).toBe('Chapela (2021, p. 10)');
    // 2. Varias páginas -> usa `pp.`
    expect(citeWithPages('chapela2021', '56, 64')).toBe('Chapela (2021, pp. 56, 64)');
    // 3. Marca de tiempo de video -> se muestra tal cual (`0:29`), sin `p.`
    expect(citeWithPages('aztecanoticias2025', '0:29')).toBe('Azteca Noticias (2025, 0:29)');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 8.3: Enlaces HTTPS, formato APA limpio y compatibilidad Latin-1
  // --------------------------------------------------------------------------
  it('las fuentes usan enlaces https, APA sin ";" ni guiones largos y solo caracteres Latin-1', async () => {
    // Importamos todas las fuentes bibliográficas registradas.
    const { SOURCES } = await import('./wixarika/referencesData.js');
    // Validamos cada fuente una por una.
    Object.values(SOURCES).forEach((src) => {
      // Toda URL debe comenzar con `https://` (enlaces seguros y válidos).
      expect(src.url).toMatch(/^https:\/\//);
      // Toda cita corta debe cerrar con un año entre paréntesis de 1900 o 2000, ej. `(2021)`.
      expect(src.cita).toMatch(/\((19|20)\d{2}\)$/);
      // Revisamos tanto la referencia completa (`src.apa`) como la cita corta (`src.cita`):
      [src.apa, src.cita].forEach((t) => {
        // Sin punto y coma (`;`) ni guiones tipográficos largos (`–` en-dash, `—` em-dash).
        expect(t).not.toMatch(/[;–—]/);
        // Todos los caracteres deben pertenecer a Latin-1 (`<= 0xff`) para mostrarse bien en 3D.
        expect([...t].every((ch) => ch.charCodeAt(0) <= 0xff)).toBe(true);
      });
    });
  });
});
