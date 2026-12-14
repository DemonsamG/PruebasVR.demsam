/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: CATÁLOGO CULTURAL Y POSICIONAMIENTO 3D DE OBRAS
 * Archivo: src/components/wixarika/wixarikaArtworksData.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * 👋 ¡Bienvenidas y bienvenidos! En este archivo vas a aprender cómo se organiza
 * toda la información cultural y espacial de las piezas interactivas del museo.
 *
 * 🎯 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * En lugar de escribir los títulos, descripciones, rutas de imágenes y posiciones
 * 3D regados por todos los componentes visuales, aquí concentramos la "fuente
 * única de verdad" (catálogo maestro) del acervo del museo:
 *   1. La pieza interactiva de la Sala de Bienvenida (el Ojo de Dios / Tsikuri).
 *   2. Los 9 cuadros sagrados del salón principal (6 deidades primordiales y
 *      3 fiestas ceremoniales tradicionales del Kalihuey).
 *   3. Los 4 platillos de la exposición de Gastronomía Tradicional de Nayarit.
 *   4. Las funciones auxiliares para encontrar una obra a partir del nombre del
 *      objeto 3D que tocó o miró el visitante, y para calcular en qué coordenada
 *      y ángulo exacto debe flotar la ficha informativa 3D (modal).
 *
 * 🧠 CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ DESDE CERO:
 *   - Módulos ES (`import` / `export`) para compartir datos y funciones entre archivos.
 *   - Arreglos (`[]`), objetos (`{}`), funciones flecha (`=>`) y operador spread (`...`).
 *   - Búsqueda segura en arreglos con `.find()` y encadenamiento opcional (`?.`).
 *   - Coordenadas 3D `[x, y, z]` en metros y vectores con Three.js (`THREE.Vector3`).
 *   - Normalización de vectores y trigonometría (`Math.atan2`) para orientar un
 *     panel 3D siempre de frente hacia el centro del museo.
 *   - Adaptación ergonómica de distancias entre pantalla de PC y visor VR (WebXR).
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 *   - Importa `ARTWORK_SOURCES` desde `./referencesData.js` para ligar cada obra
 *     con sus fuentes bibliográficas verificadas (INAH, INPI, Chapela, etc.).
 *   - Se reexporta desde `src/components/wixarika/index.js` para facilitar imports.
 *   - `src/components/MuseumModel.jsx` usa estos catálogos para identificar cada
 *     malla 3D del archivo GLB del museo y volverla interactiva.
 *   - `src/components/MuseumScene.jsx` llama a `calculateArtworkModalTransform()`
 *     para colocar `WixarikaArtworkModal` frente a la obra seleccionada.
 *   - `src/components/wixarika/WixarikaGastronomyExhibition.jsx` consume
 *     `WIXARIKA_GASTRONOMY_DISHES` para la zona gastronómica.
 *   - `src/services/assetPreloader.js` lee las rutas `image` de aquí para precargar
 *     todas las texturas antes de que el visitante recorra el museo.
 *   - `src/components/wixarika/wixarika.test.jsx` y `src/components/pendientesEquipo.test.js`
 *     validan la integridad de los textos, conteos, búsquedas y cálculos matemáticos.
 * ============================================================================
 */

// Importamos todo el espacio de nombres de Three.js bajo el alias `THREE`.
// Three.js es el motor 3D que vive debajo de React Three Fiber; aquí lo usamos
// principalmente para trabajar con `THREE.Vector3` (vectores de posición y dirección 3D).
import * as THREE from 'three';

// Importación nombrada (entre llaves `{}`) de `ARTWORK_SOURCES` desde el archivo
// vecino `referencesData.js`. Este objeto actúa como un diccionario donde cada ID
// de obra apunta a los identificadores de sus fuentes bibliográficas oficiales.
import { ARTWORK_SOURCES } from './referencesData.js';

/**
 * Acervo Cultural de los 9 Cuadros Sagrados del Museo Wixárika
 * 6 Deidades Primordiales y 3 Fiestas Tradicionales del Kalihuey
 * Fuentes: Instituto Nacional de Antropología e Historia (INAH) e INPI
 */

// ============================================================================
// SECCIÓN 0: PIEZAS INTERACTIVAS DE LA SALA DE BIENVENIDA
// ============================================================================
/**
 * Piezas de la sala de Bienvenida que también abren su ficha (fuera de los 9 cuadros sagrados).
 * La ilustración del ojo de Dios procede de Chapela (2021, p. 10).
 *
 * Nota didáctica sobre la estructura de cada objeto del catálogo:
 * Cada elemento de estos arreglos es un objeto literal de JavaScript (`{ clave: valor }`)
 * que describe una pieza completa:
 *   - `id`: identificador único en código (clave estable para búsquedas y referencias).
 *   - `order`: número de orden en el recorrido o categoría.
 *   - `stationName`: nombre del grupo/estación padre dentro del modelo 3D (`.glb`).
 *   - `canvasNodeName`: nombre exacto del nodo del lienzo/imagen en el modelo 3D.
 *   - `stationPosition`: coordenadas `[X, Y, Z]` en metros dentro de la escena 3D
 *     (X = izquierda/derecha, Y = altura desde el piso, Z = profundidad adelante/atrás).
 *   - `category`, `alias`, `title`, `nativeName`, `subtitle`: textos que se muestran
 *     en los encabezados de la ficha 3D (usando caracteres Latin-1 seguros para texto 3D).
 *   - `image`: ruta pública (desde `/public`) hacia la textura/ilustración de la obra.
 *   - `matcher`: función flecha `(name) => boolean` usada como respaldo flexible para
 *     reconocer nodos 3D por palabras clave dentro de su nombre.
 *   - `sourceIds`: arreglo de IDs bibliográficos tomados de `ARTWORK_SOURCES`.
 *   - `keywords`: 3 viñetas cortas de lectura rápida (ideal para visitantes de biblioteca).
 *   - `description`: texto explicativo principal, claro y conciso.
 */
// `export const` declara una constante (no se reasigna) y la expone para que
// otros archivos (como `MuseumModel.jsx` o `assetPreloader.js`) puedan importarla.
export const WIXARIKA_WELCOME_PIECES = [
  {
    // Identificador único de la pieza de bienvenida.
    id: 'bienvenida_ojo_de_dios',
    // Posición en el orden de piezas de bienvenida (1 = primera pieza).
    order: 1,
    // Nombre del nodo completo del cuadro dentro del archivo 3D GLB del museo.
    stationName: 'cuadro_bienvenida_ojo_de_dios',
    // Nombre del nodo específico del lienzo/textura sobre el que el usuario puede hacer clic.
    canvasNodeName: 'lienzo_ojo_de_dios_bienvenida',
    // Ubicación 3D en metros [X, Y, Z]: a 3.87 m a la derecha, 2.28 m de alto, 6.703 m hacia la entrada.
    stationPosition: [3.87, 2.28, 6.703],
    // Categoría cultural mostrada como etiqueta superior en la ficha informativa.
    category: 'Objeto Sagrado',
    // Nombre alternativo o término tradicional wixárika.
    alias: 'Tsikuri',
    // Título principal en mayúsculas para fácil lectura en VR y en pantalla.
    title: 'OJO DE DIOS',
    // Nombre en lengua wixárika o denominación tradicional.
    nativeName: 'Tsikuri',
    // Subtítulo corto que resume el significado simbólico de la pieza.
    subtitle: 'MIRILLA DE LOS DIOSES',
    // Ruta de la imagen dentro de la carpeta `public/texturas/` (Vite sirve `public/` desde `/`).
    image: '/texturas/ojo_de_dios_bienvenida.jpg',
    // Función flecha ("arrow function"): recibe el nombre en minúsculas de un nodo 3D
    // y devuelve `true` si contiene el texto `'ojo_de_dios'`, o `false` en caso contrario.
    matcher: (name) => name.includes('ojo_de_dios'),
    // Acceso por corchetes al diccionario `ARTWORK_SOURCES` usando el ID exacto de esta pieza.
    sourceIds: ARTWORK_SOURCES['bienvenida_ojo_de_dios'],
    // Lista de 3 ideas clave cortas que facilitan el escaneo visual de la ficha.
    keywords: [
      'Estambre sobre una cruz de varas',
      'Al centro, un nierika',
      'Protege a los niños'
    ],
    // Descripción principal. Nota: `\'` escapa la comilla simple en `mara'akame`
    // para que JavaScript no crea que la cadena de texto terminó ahí.
    description:
      'El ojo de Dios (tsikuri) se hace enrollando estambre de colores sobre una cruz de varas y dejando un hueco al centro. Ese hueco es un nierika: una mirilla por la que los dioses se asoman a la tierra. El mara\'akame lo coloca sobre la cabeza de los niños pequeños para presentarlos a los dioses, que desde entonces los protegen.'
  }
];

// ============================================================================
// CATÁLOGO PRINCIPAL: LOS 9 CUADROS SAGRADOS DEL SALÓN CIRCULAR (KALIHUEY)
// ============================================================================
// Arreglo exportado con las 9 obras principales dispuestas alrededor del muro
// curvo del museo circular (radio ≈ 7.3 metros, altura Y = 2.95 metros).
// Los primeros 6 elementos son Deidades Sagradas (ubicadas en el arco norte,
// con Z negativo) y los últimos 3 son Fiestas Ceremoniales (arco oeste, con X negativo).
export const WIXARIKA_ARTWORKS = [
  // =========================================================================
  // 1. LAS 6 DEIDADES PRIMORDIALES DEL PANTEÓN WIXÁRIKA
  // =========================================================================
  // --- OBRA 1 DE 9: TATEWARI (Nuestro Abuelo Fuego) ---
  // Inicia el arco de deidades en el extremo noreste (X positivo, Z negativo).
  {
    // Identificador interno estable para esta deidad.
    id: 'deidad_tatewari',
    // Número de estación en el recorrido museográfico (del 1 al 9).
    order: 1,
    // Nombre del grupo contenedor de la estación en el modelo GLB.
    stationName: 'estacion_deidad_1_tatewari',
    // Nombre de la malla/lienzo pintado que muestra la imagen del nierika.
    canvasNodeName: 'lienzo_tatewari_nierika',
    // Posición [X, Y, Z] en el muro circular (simétrica en X con Tatei Haramara, orden 6).
    stationPosition: [5.273, 2.95, -5.048],
    // Categoría usada tanto para la ficha visual como para filtrar en pruebas (`wixarika.test.jsx`).
    category: 'Deidad Sagrada',
    // Traducción / apelativo tradicional en español.
    alias: 'Nuestro Abuelo Fuego',
    // Título principal en la ficha 3D.
    title: 'TATEWARI',
    // Nombre o significado tradicional mostrado bajo el título.
    nativeName: 'Nuestro Abuelo Fuego',
    // Subtítulo breve de contexto.
    subtitle: 'EL FUEGO DEL TEMPLO TUKI',
    // Textura PNG servida desde `public/texturas/` y precargada por `assetPreloader.js`.
    image: '/texturas/tatewari_nierika.png',
    // ¡OJO AQUÍ! Operador lógico AND (`&&`) y negación (`!`):
    // Reconoce nodos que contengan `'tatewari'`, PERO descarta explícitamente cualquier
    // nodo que contenga `'oculo'` (el óculo/tragaluz de Tatewari en el techo del museo)
    // para que mirar o hacer clic en el techo NO abra por accidente la ficha de este cuadro.
    matcher: (name) => name.includes('tatewari') && !name.includes('oculo'),
    // Arreglo de referencias bibliográficas ligadas a Tatewari en `referencesData.js`.
    sourceIds: ARTWORK_SOURCES['deidad_tatewari'],
    // Tres puntos clave breves mostrados como viñetas en la ficha.
    keywords: [
      'Fuego del fogón del templo tuki',
      'Su morada es Teekata, en Santa Catarina',
      'Teekata es el centro del territorio wixárika'
    ],
    // Párrafo descriptivo curado con base en fuentes INAH / INPI.
    description: 'Tatewari, Nuestro Abuelo Fuego, es el fuego que arde en el fogón del templo tuki. Su morada es Teekata, en Santa Catarina, el centro del territorio wixárika al que se considera el corazón de la tierra.'
  },
  // --- OBRA 2 DE 9: TAYAU (Nuestro Padre Sol) ---
  // Avanza a lo largo del arco norte hacia el centro (simétrica en X con Tatei Niwetsika, orden 5).
  {
    id: 'deidad_tayau',
    order: 2,
    stationName: 'estacion_deidad_2_tayau',
    canvasNodeName: 'lienzo_tayau_nierika',
    // Coordenadas [X, Y, Z] en el muro norte-noreste, a la misma altura estándar Y = 2.95 m.
    stationPosition: [3.399, 2.95, -6.460],
    category: 'Deidad Sagrada',
    alias: 'Nuestro Padre Sol',
    title: 'TAYAU',
    nativeName: 'Nuestro Padre Sol',
    subtitle: 'EL SOL',
    image: '/texturas/tayau_sol_nierika.png',
    // Coincide con cualquier nombre de nodo 3D que contenga la subcadena `'tayau'`.
    matcher: (name) => name.includes('tayau'),
    sourceIds: ARTWORK_SOURCES['deidad_tayau'],
    keywords: [
      'Nuestro Padre, el Sol',
      'Hijo del Abuelo Fuego',
      'Kauyumari lo subió al cielo'
    ],
    description: 'Tayau, Nuestro Padre Sol, es hijo del Abuelo Fuego. Castiga a quien se porta mal y da fuerza a quien sigue la costumbre. Un relato cuenta que el Hermano Mayor Venado lo subió al cielo con sus cuernos.'
  },
  // --- OBRA 3 DE 9: KAUYUMARI (Nuestro Hermano Mayor) ---
  // Ubicada justo a la derecha del eje central norte (simétrica en X con Takutsi Nakawe, orden 4).
  {
    id: 'deidad_kauyumari',
    order: 3,
    stationName: 'estacion_deidad_3_kauyumari',
    canvasNodeName: 'lienzo_kauyumari_nierika',
    // Coordenadas [X, Y, Z]: X = +1.173 m, Z = -7.205 m (casi al fondo norte del círculo).
    stationPosition: [1.173, 2.95, -7.205],
    category: 'Deidad Sagrada',
    alias: 'Nuestro Hermano Mayor',
    title: 'KAUYUMARI',
    nativeName: 'Nuestro Hermano Mayor',
    subtitle: 'TAMATSI KAUYUMARI',
    image: '/texturas/kauyumari_venado_nierika.jpg',
    // Coincide con cualquier nodo cuyo nombre incluya `'kauyumari'`.
    matcher: (name) => name.includes('kauyumari'),
    sourceIds: ARTWORK_SOURCES['deidad_kauyumari'],
    keywords: [
      'Puede aparecer como venado',
      'Venado, maíz y peyote',
      'Protagonista de relatos tradicionales'
    ],
    // Igual que antes, `\'` escapa la comilla simple dentro de `'mara\'akame'`.
    description: 'Tamatsi Kauyumari, Nuestro Hermano Mayor, puede aparecer como venado, águila o mara\'akame. El venado, el maíz y el peyote forman una tríada sagrada: son el sustento que alimenta el cuerpo y el espíritu.'
  },
  // --- OBRA 4 DE 9: TAKUTSI NAKAWE (Nuestra Abuela Crecimiento) ---
  // Espejo exacto en X de Kauyumari (`-1.173` frente a `+1.173`), al fondo norte-noroeste.
  {
    id: 'deidad_takutsi',
    order: 4,
    stationName: 'estacion_deidad_4_takutsi_nakawe',
    canvasNodeName: 'lienzo_takutsi_nierika',
    stationPosition: [-1.173, 2.95, -7.205],
    category: 'Deidad Sagrada',
    alias: 'Nuestra Abuela Crecimiento',
    title: 'TAKUTSI NAKAWE',
    nativeName: 'Nuestra Abuela Crecimiento',
    subtitle: 'MADRE DE LOS DIOSES',
    image: '/texturas/takutsi_nakawe_nierika.jpg',
    // Reconoce nodos 3D que contengan `'takutsi'`.
    matcher: (name) => name.includes('takutsi'),
    sourceIds: ARTWORK_SOURCES['deidad_takutsi'],
    keywords: [
      'Madre de las diosas y los dioses',
      'Diosa del mundo húmedo',
      'Vigila los nacimientos y la salud'
    ],
    description: 'Takutsi Nakawe, Nuestra Abuela Crecimiento, es la madre de las diosas y los dioses. Es la diosa más poderosa del mundo húmedo: se expresa en la lluvia, los truenos y las nubes, y vigila los nacimientos y la salud.'
  },
  // --- OBRA 5 DE 9: TATEI NIWETSIKA (Nuestra Madre Maíz) ---
  // Espejo exacto en X de Tayau (`-3.399` frente a `+3.399`), siguiendo el arco noroeste.
  {
    id: 'deidad_niwetsika',
    order: 5,
    stationName: 'estacion_deidad_5_tatei_niwetsika',
    canvasNodeName: 'lienzo_niwetsika_nierika',
    stationPosition: [-3.399, 2.95, -6.460],
    category: 'Deidad Sagrada',
    alias: 'Nuestra Madre Maíz',
    title: 'TATEI NIWETSIKA',
    nativeName: 'Nuestra Madre Maíz',
    subtitle: 'DEIDAD DEL MAÍZ',
    image: '/texturas/tatei_niwetsika_nierika.jpg',
    // Reconoce nodos 3D que contengan `'niwetsika'`.
    matcher: (name) => name.includes('niwetsika'),
    sourceIds: ARTWORK_SOURCES['deidad_niwetsika'],
    keywords: [
      'Una de las madres o tateteima',
      'Su efigie se forma con maíz',
      'Celebrada antes de la siembra'
    ],
    description: 'Tatei Niwetsika, Nuestra Madre Maíz, es una de las deidades femeninas o tateteima. En la fiesta Namawita Neixa los jicareros forman con maíz una gran efigie suya, y después de la ceremonia comienza la siembra.'
  },
  // --- OBRA 6 DE 9: TATEI HARAMARA (Nuestra Madre el Mar) ---
  // Cierra el arco de las 6 deidades en el extremo noroeste (`-5.273`, espejo de Tatewari).
  {
    id: 'deidad_haramara',
    order: 6,
    stationName: 'estacion_deidad_6_tatei_haramara',
    canvasNodeName: 'lienzo_haramara_nierika',
    stationPosition: [-5.273, 2.95, -5.048],
    category: 'Deidad Sagrada',
    alias: 'Nuestra Madre el Mar',
    title: 'TATEI HARAMARA',
    nativeName: 'Nuestra Madre el Mar',
    subtitle: 'SITIO SAGRADO DEL OESTE',
    image: '/texturas/tatei_haramara_mar_nierika.jpg',
    // Reconoce nodos 3D que contengan `'haramara'`.
    matcher: (name) => name.includes('haramara'),
    sourceIds: ARTWORK_SOURCES['deidad_haramara'],
    keywords: [
      'El mar, en las costas de Nayarit',
      'Sitio sagrado del oeste',
      'Por ahí llegaron los dioses'
    ],
    description: 'Tatei Haramara, Nuestra Madre el Mar, está al oeste, en las costas de Nayarit. Los cantadores cuentan que los dioses llegaron al territorio wixárika por Haramara, donde viven la diosa del mar y la del maíz.'
  },

  // =========================================================================
  // 2. LAS 3 GRANDES FIESTAS Y CEREMONIAS TRADICIONALES
  // =========================================================================
  // Estas 3 obras se ubican sobre la pared oeste del salón circular (X ≈ -6.92 a -7.30 m),
  // dispuestas de forma simétrica alrededor de Z = 0.000 m.
  // --- OBRA 7 DE 9: NAMAWITA NEIXA (Fiesta de las lluvias y la siembra) ---
  {
    id: 'fiesta_namawita',
    order: 7,
    stationName: 'estacion_fiesta_1_namawita_neixa',
    canvasNodeName: 'lienzo_fiesta_namawita_neixa',
    // Posición [X, Y, Z] en el muro oeste-noroeste (simétrica en Z con Hikuri Neixa).
    stationPosition: [-6.923, 2.95, -2.316],
    // Categoría distinta a 'Deidad Sagrada' para agrupar las 3 ceremonias del ciclo agrícola.
    category: 'Fiesta Ceremonial',
    alias: 'Fiesta de las lluvias y la siembra',
    title: 'NAMAWITA NEIXA',
    nativeName: 'Fiesta de las lluvias y la siembra',
    subtitle: 'SE RECIBEN LAS LLUVIAS',
    image: '/texturas/cuadro_fiesta_tambor.jpg',
    // Aquí usamos el operador lógico OR (`||`): devuelve `true` si el nombre del nodo
    // incluye `'namawita'` O incluye `'fiesta_1'` (útil para variaciones de nombres en el GLB).
    matcher: (name) => name.includes('namawita') || name.includes('fiesta_1'),
    sourceIds: ARTWORK_SOURCES['fiesta_namawita'],
    keywords: [
      'Finales de mayo o junio',
      'Se recibe el agua y se prepara la tierra',
      'El tambor suena de noche en el tuki'
    ],
    description: 'Se celebra a finales de mayo o en junio, cuando llegan las lluvias. En ella se recibe el agua y se prepara la tierra para sembrar. El tambor tepo solo suena de noche, dentro del templo tuki.'
  },
  // --- OBRA 8 DE 9: TATEI NEIXA (Fiesta del tambor) ---
  {
    id: 'fiesta_tatei',
    order: 8,
    stationName: 'estacion_fiesta_2_tatei_neixa',
    canvasNodeName: 'lienzo_fiesta_tatei_neixa',
    // Justo en el punto central del muro oeste: X = -7.300 m (el radio del salón), Z = 0.000 m.
    stationPosition: [-7.300, 2.95, 0.000],
    category: 'Fiesta Ceremonial',
    alias: 'Fiesta del tambor',
    title: 'TATEI NEIXA',
    nativeName: 'Fiesta del tambor',
    subtitle: 'DANZA DE NUESTRA MADRE',
    image: '/texturas/cuadro_fiesta_tatei_neixa.jpg',
    // Acepta `'tatei_neixa'` (completo, para no confundirse con las deidades `tatei_*`) o `'fiesta_2'`.
    matcher: (name) => name.includes('tatei_neixa') || name.includes('fiesta_2'),
    sourceIds: ARTWORK_SOURCES['fiesta_tatei'],
    keywords: [
      'Finales de octubre',
      'Se despiden las lluvias',
      'Los niños y los frutos de la milpa'
    ],
    description: 'A finales de octubre se despiden las lluvias para que los frutos de la milpa terminen de madurar. Los niños y los primeros frutos son el centro de la fiesta y el tambor suena de día y de noche.'
  },
  // --- OBRA 9 DE 9: HIKURI NEIXA (Fiesta del peyote) ---
  {
    id: 'fiesta_hikuri',
    order: 9,
    stationName: 'estacion_fiesta_3_hikuri_neixa',
    canvasNodeName: 'lienzo_fiesta_hikuri_neixa',
    // Posición [X, Y, Z] en el muro oeste-suroeste (espejo en Z de Namawita Neixa: +2.316 m).
    stationPosition: [-6.923, 2.95, 2.316],
    category: 'Fiesta Ceremonial',
    alias: 'Fiesta del peyote',
    title: 'HIKURI NEIXA',
    nativeName: 'Fiesta del peyote',
    subtitle: 'REGRESO DE WIRIKUTA',
    image: '/texturas/cuadro_fiesta_hikuri_neixa.jpg',
    // Acepta nodos que contengan `'hikuri_neixa'` o `'fiesta_3'`.
    matcher: (name) => name.includes('hikuri_neixa') || name.includes('fiesta_3'),
    sourceIds: ARTWORK_SOURCES['fiesta_hikuri'],
    keywords: [
      'Finales de mayo, en secas',
      'Peregrinos que vuelven de Wirikuta',
      'Preparación de la tierra para sembrar'
    ],
    description: 'Se celebra a finales de mayo, en la época de secas. Participan los peregrinos que vuelven de Wirikuta con el peyote, y se quema y prepara el terreno para la próxima siembra.'
  }
];

// =========================================================================
// 3. GASTRONOMÍA TRADICIONAL Y ALIMENTOS SAGRADOS DE NAYARIT (4 PLATILLOS)
// =========================================================================
// A diferencia de los cuadros sagrados (que solo tienen un cuadro en la pared),
// cada platillo gastronómico tiene DOS elementos clicables en el modelo 3D:
//   1. Un recuadro/cuadro colgado en la pared este (X ≈ +7.4 a +7.7 m):
//      identificado por `recuadroNodeName` y `canvasNodeName`.
//   2. Un platillo 3D servido sobre la mesa de exhibición frente a esa pared:
//      identificado por `tableStationName` y `tableDishNodeName`.
// Así, sin importar si el visitante apunta al cuadro de la pared o al plato en
// la mesa, la app reconoce el mismo objeto y abre exactamente la misma ficha.
export const WIXARIKA_GASTRONOMY_DISHES = [
  // --- PLATILLO 1 DE 4: TORTILLAS DE MAÍZ ---
  {
    // ID único del platillo en el catálogo.
    id: 'gastro_tortillas',
    // Orden dentro de la sección de gastronomía (1 a 4).
    order: 1,
    // Nombre del marco/recuadro en la pared dentro del modelo GLB.
    recuadroNodeName: 'recuadro_gastronomia_tortillas',
    // Nombre de la malla con la fotografía de las tortillas dentro del marco.
    canvasNodeName: 'lienzo_gastronomia_tortillas',
    // Nombre del contenedor 3D del plato servido sobre la mesa de gastronomía.
    tableStationName: 'comida_tortillas_maiz_sagrado',
    // Nombre de la superficie/disco con textura del alimento sobre la mesa.
    tableDishNodeName: 'disco_tortillas_comal_textura',
    // Posición [X, Y, Z] en el muro este-noreste (fila superior, altura Y = 3.77 m).
    stationPosition: [7.416, 3.77, -2.071],
    category: 'Gastronomía Tradicional',
    alias: 'Base de la alimentación',
    title: 'TORTILLAS DE MAÍZ',
    nativeName: 'Base de la alimentación',
    subtitle: 'MAÍZ, FRIJOL Y CALABAZA',
    // Textura ubicada en `public/gastronomia/`.
    image: '/gastronomia/gastro_tortillas.png',
    // Reconoce cualquier nodo 3D que mencione `'tortilla'` en su nombre.
    matcher: (name) => name.includes('tortilla'),
    sourceIds: ARTWORK_SOURCES['gastro_tortillas'],
    keywords: [
      'Maíz, frijol y calabaza',
      'Cultivados en el coamil',
      'El maíz articula las ceremonias'
    ],
    description: 'La base de la dieta tradicional wixárika es el maíz, el frijol y la calabaza, que se cultivan en el coamil. El maíz también articula las ceremonias y es el centro de la identidad wixárika.'
  },
  // --- PLATILLO 2 DE 4: TAMALES ---
  {
    id: 'gastro_tamales',
    order: 2,
    recuadroNodeName: 'recuadro_gastronomia_tamales',
    canvasNodeName: 'lienzo_gastronomia_tamales',
    tableStationName: 'comida_tamales_ceremoniales',
    tableDishNodeName: 'disco_tamales_totomoxtle_textura',
    // Centro de la pared este (Z = 0.000 m), fila superior (Y = 3.77 m).
    stationPosition: [7.700, 3.77, 0.000],
    category: 'Gastronomía Tradicional',
    alias: 'Comida ceremonial',
    title: 'TAMALES',
    nativeName: 'Comida ceremonial',
    subtitle: 'ALIMENTO DE LAS FIESTAS',
    image: '/gastronomia/gastro_tamales.jpg',
    // Reconoce `'tamal'` (así cubre tanto singular `'tamal'` como plural `'tamales'`).
    matcher: (name) => name.includes('tamal'),
    sourceIds: ARTWORK_SOURCES['gastro_tamales'],
    keywords: [
      'Tamalitos ceremoniales',
      'Junto con atoles y pozole',
      'Parte de la comida ritual'
    ],
    description: 'Los tamalitos están entre los alimentos de uso ritual y ceremonial de los wixaritari, junto con los atoles, el pozole, las gorditas, las tortillas y las bolitas de masa.'
  },
  // --- PLATILLO 3 DE 4: ATOLE DE MAÍZ Y TEJUINO ---
  {
    id: 'gastro_atole',
    order: 3,
    recuadroNodeName: 'recuadro_gastronomia_atole',
    canvasNodeName: 'lienzo_gastronomia_atole',
    tableStationName: 'comida_atole_olla_bebidas',
    tableDishNodeName: 'disco_atole_espumoso_textura',
    // Espejo en Z de las tortillas (`+2.071` frente a `-2.071`), fila superior (Y = 3.77 m).
    stationPosition: [7.416, 3.77, 2.071],
    category: 'Gastronomía Tradicional',
    alias: 'Bebidas ceremoniales',
    title: 'ATOLE DE MAÍZ Y TEJUINO',
    nativeName: 'Bebidas ceremoniales',
    subtitle: 'TSINARI Y NAWA',
    image: '/gastronomia/gastro_atole.jpg',
    // Encadenamos varios `||` (OR) para detectar cualquiera de los tres nombres posibles en el GLB.
    matcher: (name) => name.includes('atole') || name.includes('tejuino') || name.includes('nawa'),
    sourceIds: ARTWORK_SOURCES['gastro_atole'],
    keywords: [
      'Atoles o tsinari',
      'Tejuino o nawa, cerveza de maíz',
      'Bebida sagrada'
    ],
    description: 'Los atoles (tsinari) y el tejuino (nawa), una cerveza ceremonial de maíz, forman parte de los alimentos de las ceremonias. Para los wixaritari el tejuino es una bebida sagrada, y la preparan tanto mujeres como hombres.'
  },
  // --- PLATILLO 4 DE 4: MAÍZ TOSTADO Y PINOLE ---
  {
    id: 'gastro_maiz_tostado',
    order: 4,
    recuadroNodeName: 'recuadro_gastronomia_maiz_tostado',
    canvasNodeName: 'lienzo_gastronomia_maiz_tostado',
    tableStationName: 'comida_maiz_tostado_xarikixa',
    tableDishNodeName: 'disco_maiz_tostado_textura',
    // Centro de la pared este (Z = 0.000 m), debajo de los tamales (altura Y = 1.99 m).
    stationPosition: [7.700, 1.99, 0.000],
    category: 'Gastronomía Tradicional',
    alias: 'Alimentos tradicionales de maíz',
    title: 'MAÍZ TOSTADO Y PINOLE',
    nativeName: 'Alimentos tradicionales de maíz',
    subtitle: 'PALOMITAS, PINOLE Y GUACHALA',
    image: '/gastronomia/gastro_maiz_tostado.jpg',
    // Coincide si el nodo 3D contiene `'tostado'`, `'pinole'` o `'haute'`.
    matcher: (name) => name.includes('tostado') || name.includes('pinole') || name.includes('haute'),
    sourceIds: ARTWORK_SOURCES['gastro_maiz_tostado'],
    keywords: [
      'Maíz tostado o palomitas',
      'Pinole',
      'Guachala, tortas de elote seco'
    ],
    description: 'Entre los alimentos tradicionales y ceremoniales wixaritari están el maíz tostado (palomitas), el pinole, los totopos y la guachala, unas tortas hechas de elote seco.'
  }
];

// ============================================================================
// CATÁLOGO UNIFICADO DEL SALÓN PRINCIPAL (13 ELEMENTOS)
// ============================================================================
// Aquí usamos el operador "spread" (`...`) de JavaScript moderno (ES6+).
// ¿Qué hace `...arreglo`? "Desempaqueta" todos los elementos de un arreglo dentro
// de un arreglo nuevo, sin modificar los originales.
// Resultado: un solo arreglo plano con los 9 cuadros + los 4 platillos (13 piezas).
// Nota: `WIXARIKA_WELCOME_PIECES` (el Ojo de Dios de la entrada) se mantiene aparte
// y se combina explícitamente donde hace falta (por ejemplo, en `MuseumModel.jsx`).
export const ALL_WIXARIKA_EXHIBITION_ITEMS = [
  ...WIXARIKA_ARTWORKS,
  ...WIXARIKA_GASTRONOMY_DISHES
];

// ============================================================================
// FUNCIONES DE BÚSQUEDA DE OBRAS (INTERACCIÓN CON EL MODELO 3D)
// ============================================================================
/**
 * Busca y retorna la obra correspondiente al nombre de una estación, lienzo o identificador
 *
 * ¿Cuándo se llama esta función?
 * Cuando el visitante hace clic (en PC) o apunta con la retícula/control (en VR)
 * sobre un objeto del modelo GLB, Three.js nos da el `name` de esa malla 3D
 * (por ejemplo `'lienzo_tatewari_nierika'` o `'disco_tamales_totomoxtle_textura'`).
 * Esta función traduce ese nombre técnico al objeto cultural completo del catálogo.
 */
export function findArtworkByNodeName(nodeName) {
  // Cláusula de guarda (guard clause): si `nodeName` es vacío, `null` o `undefined`,
  // salimos de inmediato regresando `null` para evitar errores al llamar `.toLowerCase()`.
  if (!nodeName) return null;
  // Convertimos el nombre a minúsculas para que la búsqueda sea insensible a mayúsculas
  // (por ejemplo, `'Lienzo_Tayau_Nierika'` coincidirá igual que `'lienzo_tayau_nierika'`).
  const lower = nodeName.toLowerCase();
  // `.find(...)` recorre `ALL_WIXARIKA_EXHIBITION_ITEMS` uno por uno y devuelve el PRIMER
  // objeto cuya función de prueba regrese `true`. Si ninguno coincide, `.find()` devuelve
  // `undefined`, y gracias al `|| null` del final lo convertimos en un `null` limpio.
  return (
    ALL_WIXARIKA_EXHIBITION_ITEMS.find(
      (art) =>
        // Encadenamiento opcional (`?.`): si la propiedad no existe en este objeto
        // (por ejemplo, los cuadros sagrados no tienen `recuadroNodeName`, y los platillos
        // no tienen `stationName`), `?.` devuelve `undefined` en vez de lanzar un error.
        // 1) Coincidencia exacta con el nombre de estación del cuadro:
        art.stationName?.toLowerCase() === lower ||
        // 2) Coincidencia exacta con el lienzo pintado (cuadros y gastronomía):
        art.canvasNodeName?.toLowerCase() === lower ||
        // 3) Coincidencia exacta con el marco/recuadro de gastronomía en la pared:
        art.recuadroNodeName?.toLowerCase() === lower ||
        // 4) Coincidencia exacta con el grupo del plato sobre la mesa de gastronomía:
        art.tableStationName?.toLowerCase() === lower ||
        // 5) Coincidencia exacta con el disco texturizado del alimento en la mesa:
        art.tableDishNodeName?.toLowerCase() === lower ||
        // 6) Respaldo flexible: si la obra define una función `matcher`, la ejecutamos
        // pasando el nombre en minúsculas para buscar por palabras clave.
        (art.matcher && art.matcher(lower))
    ) || null
  );
}

/**
 * Obtiene una obra por su ID único
 *
 * Útil cuando ya conocemos el identificador estable (como `'deidad_tatewari'`
 * o `'gastro_atole'`) y queremos recuperar todos sus datos de forma directa.
 */
export function getArtworkById(id) {
  // Busca el elemento cuyo `art.id` sea estrictamente igual (`===`) al `id` solicitado;
  // si no existe en los 13 elementos del salón principal, regresa `null`.
  return ALL_WIXARIKA_EXHIBITION_ITEMS.find((art) => art.id === id) || null;
}

// ============================================================================
// MATEMÁTICAS 3D: POSICIONAMIENTO Y ORIENTACIÓN DE LA FICHA MODAL
// ============================================================================
/**
 * Calcula la posición y orientación del modal monumental frente al cuadro seleccionado.
 * Lo ubica a 4.34 m del centro del museo (3.28 m → 3.77 m → 4.34 m: dos alejamientos de 15 % pedidos por
 * el equipo; la ficha se escala igual en WixarikaArtworkModal para que no se vea más chica)
 * a una altura ergonómica de Y = 2.25m, mirando hacia el centro del museo.
 */
/** Distancia de la ficha (cuadro o platillo) al centro del museo, en metros. */
// En escritorio/PC (modo pantalla plana), la ficha flota en un círculo de radio 4.34 m.
export const ARTWORK_MODAL_DISTANCE = 4.34;
/** En el visor VR las fichas se sentían demasiado cerca: allí van un 30 % más lejos (≈5.64 m), sin agrandarlas. */
// Factor multiplicador para WebXR: 4.34 * 1.3 = 5.642 metros. En lentes VR la profundidad
// estereoscópica hace que un panel cercano se sienta muy encima de la cara, por eso se aleja.
export const ARTWORK_MODAL_VR_FACTOR = 1.3;

// Función exportada que `MuseumScene.jsx` llama cada vez que se abre o cambia una ficha 3D.
// Fíjate en el segundo parámetro: `{ vrMode = false } = {}` usa DOS trucos de JavaScript moderno:
//   1. Desestructuración de objeto con valor por defecto (`vrMode = false`).
//   2. Objeto vacío por defecto (`= {}`), para que puedas llamarla simplemente como
//      `calculateArtworkModalTransform(obra)` sin pasar el segundo argumento y sin que falle.
export function calculateArtworkModalTransform(artwork, { vrMode = false } = {}) {
  // Si por algún motivo llega `null` o `undefined` en `artwork`, devolvemos una posición
  // y rotación de respaldo seguras: frente a la entrada (Z = +4.31 m), altura 2.25 m,
  // rotado `Math.PI` radianes (= 180 grados) en el eje Y para mirar hacia el centro.
  if (!artwork) {
    return { position: [0, 2.25, 4.31], rotation: [0, Math.PI, 0] };
  }

  // Coordenadas mundiales del cuadro en el muro.
  // Usamos operadores ternarios (`condición ? siVerdadero : siFalso`) anidados:
  //   - Prioridad 1: si `MuseumModel.jsx` ya midió la posición real del nodo en el mundo 3D
  //     (`artwork.worldPosition`), creamos un nuevo `THREE.Vector3` y la copiamos con `.copy(...)`
  //     (copiar evita mutar/alterar el vector original por accidente).
  //   - Prioridad 2: si no hay `worldPosition`, usamos las coordenadas del catálogo
  //     `artwork.stationPosition`, desempaquetando `[x, y, z]` con el operador spread (`...`).
  //   - Prioridad 3 (respaldo): si faltaran ambas, asumimos un punto al fondo norte `(0, 2.25, -7.0)`.
  const artPos = artwork.worldPosition
    ? new THREE.Vector3().copy(artwork.worldPosition)
    : (artwork.stationPosition
        ? new THREE.Vector3(...artwork.stationPosition)
        : new THREE.Vector3(0, 2.25, -7.0));

  // Dirección horizontal desde el centro del museo [0, 0, 0] hacia el cuadro.
  // Ponemos Y = 0 a propósito para proyectar la flecha sobre el plano del piso (XZ):
  // así la ficha nunca se inclina hacia arriba ni hacia abajo, siempre queda vertical.
  const dir = new THREE.Vector3(artPos.x, 0, artPos.z);
  // Verificamos si el vector mide casi cero (`lengthSq()` calcula x² + y² + z² sin hacer
  // raíz cuadrada, lo que es más rápido). Si la obra estuviera justo en el centro `[0, y, 0]`,
  // no podríamos normalizar un vector de longitud 0 (daría división entre cero), así que
  // usamos la dirección por defecto hacia el norte `(0, 0, -1)`.
  if (dir.lengthSq() < 0.001) {
    dir.set(0, 0, -1);
  } else {
    // `.normalize()` ajusta la longitud del vector a exactamente 1 metro (vector unitario)
    // manteniendo su misma dirección. Con un vector de longitud 1, multiplicarlo por
    // cualquier `distance` nos coloca a exactamente `distance` metros del centro.
    dir.normalize();
  }

  // Posicionar a ARTWORK_MODAL_DISTANCE del centro (3.28 m × 1.15 × 1.15 ≈ 4.34 m). La mesa de
  // Gastronomía (desde 4.19 m) puede quedar delante de la parte baja de la ficha: DrawOnTop la dibuja
  // siempre encima y la retícula/los clics le dan prioridad (userData.drawOnTop).
  // a una altura ergonómica en Y = 2.25m
  // Si `vrMode` es `true`, multiplicamos por 1.3 (≈5.64 m); si es `false`, multiplicamos por 1 (4.34 m).
  const distance = ARTWORK_MODAL_DISTANCE * (vrMode ? ARTWORK_MODAL_VR_FACTOR : 1);
  // Coordenada X final: avanzamos `distance` metros a lo largo de la dirección unitaria en X.
  const targetX = dir.x * distance;
  // Coordenada Y fija a 2.25 metros de altura para que quede cómoda a la vista (tanto de pie como en VR).
  const targetY = 2.25;
  // Coordenada Z final: avanzamos `distance` metros a lo largo de la dirección unitaria en Z.
  const targetZ = dir.z * distance;

  // Orientar hacia el centro del museo: la normal frontal (+Z) debe mirar hacia [0, 0, 0]
  // angleY = Math.atan2(-dir.x, -dir.z)
  // ¿Por qué el signo menos (`-dir.x`, `-dir.z`)?
  // Porque `dir` apunta DESDE el centro HACIA el cuadro; invertir sus signos nos da el vector
  // opuesto: DESDE la ficha HACIA el centro `[0, 0, 0]`. `Math.atan2(x, z)` nos devuelve el ángulo
  // en radianes alrededor del eje vertical Y para que la cara frontal (`+Z`) del panel mire
  // directamente al visitante ubicado en el centro del museo.
  const angleY = Math.atan2(-dir.x, -dir.z);

  // Devolvemos un objeto listo para pasarse como props en React Three Fiber:
  // `<group position={transform.position} rotation={transform.rotation}>`
  // donde `rotation` usa ángulos de Euler `[rotX, rotY, rotZ]` en radianes (solo rota en Y).
  return {
    position: [targetX, targetY, targetZ],
    rotation: [0, angleY, 0]
  };
}
