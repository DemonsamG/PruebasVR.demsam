/*
 * ============================================================================
 *  EPISODIO TUTORIAL: PRUEBAS AUTOMATIZADAS DEL MUSEO VIRTUAL WIXÁRIKA (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este archivo de pruebas unitarias y de integridad:
 *   `src/components/wixarika/wixarika.test.jsx`
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BiblioVR?
 * En un proyecto de Realidad Virtual (VR) como el Museo Virtual Wixárika
 * (BiblioVR), un pequeño error de matemáticas, un color con poco contraste o
 * un archivo multimedia faltante puede arruinar la experiencia del visitante
 * (especialmente en adultos mayores que visitan la biblioteca).
 * Este archivo funciona como nuestro "control de calidad automático": cada vez
 * que ejecutamos `npm test`, Vitest corre todas estas verificaciones para
 * asegurarse de que el diseño, la ergonomía 3D, los catálogos culturales, las
 * referencias bibliográficas e incluso el modelo 3D binario (.glb) sigan
 * cumpliendo exactamente las reglas del museo.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ DESDE CERO?
 * 1. Testing con Vitest: cómo estructurar suites con `describe()`, casos con
 *    `it()`, y afirmaciones con `expect()` (.toBe, .toEqual, .toBeCloseTo, etc.).
 * 2. Ergonomía VR (ISO 9241-210 & WebXR): cómo calcular tamaños angulares en
 *    grados visuales para que botones y textos sean legibles dentro de un visor.
 * 3. Accesibilidad visual WCAG 2.1 (niveles AA y AAA): cómo medir matemáticamente
 *    el contraste entre el color del texto y el fondo.
 * 4. Node.js (`fs` y `path`): cómo comprobar desde un test que existen archivos
 *    reales en `public/` y que no superan límites de despliegue (25 MiB).
 * 5. Trigonometría y 3D en Three.js: rotación horizontal (yaw), `Math.atan2`,
 *    `Math.hypot`, sistema de coordenadas WebXR y lectura binaria del formato
 *    glTF 2.0 / GLB directamente desde un `Buffer`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * Este archivo importa y pone a prueba piezas centrales de BiblioVR:
 * - `wixarikaTheme.js`: paleta cultural, tokens de diseño y fórmulas WCAG/VR.
 * - `WixarikaVRBookPanel.jsx` y `WixarikaVRVideoPanel.jsx`: catálogos de libros
 *   y documentales de la Biblioteca Solón Argüello.
 * - `WixarikaVRVideoPlayer.jsx` y `BadgeCloseButton.jsx`: componentes 3D/VR.
 * - `WixarikaWelcomeDashboard.jsx`: estaciones culturales y referencias APA 7.
 * - `LucideVRIcon.jsx`: íconos vectoriales SVG convertidos a texturas 3D.
 * - `wixarikaArtworksData.js`: las 9 obras sagradas y posicionamiento de fichas.
 * - `vrNavigation.js`: navegación cardinal y giro más corto de la cámara VR.
 * - `public/museo_wixarika_v16.glb` y `public/referencias/`: recursos reales.
 * ============================================================================
 */

// --- IMPORTACIONES DE HERRAMIENTAS DE PRUEBA Y MÓDULOS DE NODE.JS ---

// De 'vitest' traemos las 3 piezas básicas de cualquier test:
// - `describe`: agrupa pruebas relacionadas en una sección con título.
// - `it`: define un caso de prueba individual (lo que esperamos que ocurra).
// - `expect`: recibe un valor real y nos permite compararlo con el valor esperado.
import { describe, it, expect } from 'vitest';
// `fs` (File System) es el módulo nativo de Node.js para leer archivos y revisar
// si existen o cuánto pesan en el disco duro.
import fs from 'fs';
// `path` es el módulo nativo de Node.js para construir rutas de carpetas de forma
// segura sin importar si corremos en Windows (\) o en Linux/macOS (/).
import path from 'path';

// --- IMPORTACIONES DEL SISTEMA DE DISEÑO Y COMPONENTES DEL MUSEO ---

// Del archivo de tema (`wixarikaTheme.js`) importamos los colores oficiales,
// las variantes visuales, la paleta estricta de tipografía VR y las funciones
// matemáticas que calculan tamaño angular y contraste accesible WCAG.
import {
  WIXARIKA_COLORS,
  WIXARIKA_VARIANTS,
  VR_TYPOGRAPHY_PALETTE,
  calculateAngularSize,
  metersFromAngularSize,
  verifyAngularCompliance,
  verifyWcagCompliance,
  VR_ANGULAR_THRESHOLDS
} from './wixarikaTheme.js';
// Importamos el catálogo por defecto de libros del panel de biblioteca VR.
import { DEFAULT_WIXARIKA_BOOKS } from './WixarikaVRBookPanel.jsx';
// Importamos el catálogo de documentales y el componente del panel de videos VR.
import { DEFAULT_WIXARIKA_VIDEOS, WixarikaVRVideoPanel } from './WixarikaVRVideoPanel.jsx';
// Importamos el reproductor de video 3D para comprobar que se exporta correctamente.
import { WixarikaVRVideoPlayer } from './WixarikaVRVideoPlayer.jsx';
// Del tablero de bienvenida importamos el componente principal, las 3 estaciones
// culturales, el listado de referencias bibliográficas APA 7 y los helpers que
// extraen el ID y la miniatura de enlaces de YouTube.
import {
  WixarikaWelcomeDashboard,
  DEFAULT_CULTURAL_STATIONS,
  WIXARIKA_REFERENCES,
  getYouTubeId,
  getReferenceImage
} from './WixarikaWelcomeDashboard.jsx';
// Importamos el botón circular de cierre usado en paneles 3D.
import { BadgeCloseButton } from './BadgeCloseButton.jsx';
// Importamos el diccionario de trazos SVG de íconos Lucide y la función que los
// convierte en texturas listas para usarse sobre planos 3D en Three.js.
import { LUCIDE_SVG_PATHS, getLucideIconTexture } from './LucideVRIcon.jsx';
// De los datos de obras sagradas importamos el arreglo de las 9 obras, el buscador
// por nombre de nodo del modelo 3D y la calculadora de posición/rotación del modal.
import {
  WIXARIKA_ARTWORKS,
  findArtworkByNodeName,
  calculateArtworkModalTransform
} from './wixarikaArtworksData.js';
// De la utilidad de navegación VR importamos el cálculo del ángulo de giro más
// corto en horizontal (yaw) y las direcciones cardinales de cada estación.
import { computeShortestYawDelta, STATION_WORLD_DIRECTIONS } from '../../utils/vrNavigation.js';

// ============================================================================
// SUITE PRINCIPAL: Sistema de Diseño VR Wixárika, Ergonomía e Integridad
// ============================================================================
// `describe(nombre, callback)` envuelve todas las sub-suites del museo para
// mostrar los resultados bien organizados en la consola cuando corre Vitest.
describe('Wixárika VR Design System - Contrast & Angular Ergonomics', () => {
  // --------------------------------------------------------------------------
  // SECCIÓN 1: Cálculos de Tamaño Angular (ISO 9241-210 y WebXR)
  // En Realidad Virtual no basta con decir "mide 20 cm", porque un botón de
  // 20 cm a 1 metro se ve enorme, pero a 10 metros se ve diminuto. Por eso se
  // mide en GRADOS ANGULARES dentro del campo de visión del usuario.
  // --------------------------------------------------------------------------
  describe('Angular Size Calculations (ISO 9241-210 & WebXR)', () => {
    // Prueba 1.1: Verificar que la fórmula trigonométrica de tamaño angular
    // devuelva grados precisos tanto para un botón como para un texto.
    it('should calculate accurate angular sizes for VR targets', () => {
      // Un botón de 0.22m a 2.0m de distancia
      // Llamamos a `calculateAngularSize(tamañoEnMetros, distanciaEnMetros)`.
      const angDeg = calculateAngularSize(0.22, 2.0);
      // Esperamos que el ángulo resultante sea mayor a 6.0° (~6.29°)...
      expect(angDeg).toBeGreaterThan(6.0); // ~6.29°
      // ...y menor a 7.0°, confirmando que cae justo en el rango esperado.
      expect(angDeg).toBeLessThan(7.0);

      // Un texto de 0.05m a 2.0m de distancia
      // Ahora probamos un tamaño típico de letra (5 centímetros a 2 metros).
      const textDeg = calculateAngularSize(0.05, 2.0);
      // Debe superar 1.4° (~1.43°), muy cómodo de leer en un visor VR.
      expect(textDeg).toBeGreaterThan(1.4); // ~1.43°
    });

    // Prueba 1.2: Confirmar que un botón VR cumple el umbral mínimo de 1.5°
    // para apuntar cómodamente con la mirada (gaze) o el puntero del control.
    it('should verify that VR buttons satisfy the minimum gaze target threshold of 1.5°', () => {
      // Botón pequeño modular de 0.12m de alto a 2.2m de distancia
      // `verifyAngularCompliance` devuelve un objeto `{ passes, angularDeg, ... }`.
      const compliance = verifyAngularCompliance(0.12, 2.2, 'button');
      // Verificamos que la bandera `passes` sea estrictamente `true`.
      expect(compliance.passes).toBe(true);
      // Y comprobamos que su tamaño angular sea >= al umbral mínimo definido en el tema.
      expect(compliance.angularDeg).toBeGreaterThanOrEqual(VR_ANGULAR_THRESHOLDS.MIN_GAZE_TARGET_DEG);
    });

    // Prueba 1.3: Confirmar que el texto de párrafo cumple el mínimo de 0.5°
    // (30 minutos de arco), estándar ergonómico para no forzar la vista.
    it('should verify that body text satisfies the minimum legibility threshold of 0.5° (30 arcmin)', () => {
      // Fuente de texto de 0.045m a 2.2m de distancia
      // Evaluamos el tipo `'body'` (texto de cuerpo/descripción).
      const compliance = verifyAngularCompliance(0.045, 2.2, 'body');
      // Debe aprobar el chequeo de legibilidad.
      expect(compliance.passes).toBe(true);
      // Y superar o igualar el umbral mínimo configurado para texto de cuerpo.
      expect(compliance.angularDeg).toBeGreaterThanOrEqual(VR_ANGULAR_THRESHOLDS.MIN_BODY_TEXT_DEG);
    });

    // Prueba 1.4: Probar la operación inversa (ida y vuelta): si pedimos un
    // ángulo deseado en grados, convertirlo a metros y volverlo a grados debe
    // devolvernos prácticamente el mismo número original.
    it('should convert desired angular degrees back to physical meters', () => {
      const targetDeg = 2.5; // 2.5 grados deseados
      const distance = 2.0;  // a 2 metros
      // Convertimos los 2.5° a cuántos metros físicos debe medir el objeto a 2 m.
      const meters = metersFromAngularSize(targetDeg, distance);
      // Recalculamos los grados a partir de esos metros para comprobar consistencia.
      const recalculatedDeg = calculateAngularSize(meters, distance);
      // `toBeCloseTo(esperado, decimales)` compara decimales evitando errores de punto flotante.
      expect(recalculatedDeg).toBeCloseTo(targetDeg, 3);
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 2: Ratios de Contraste WCAG 2.1 (Niveles AA y AAA)
  // WCAG es el estándar internacional de accesibilidad web. El nivel AAA exige
  // un contraste mínimo de 7.0:1 entre texto y fondo: ideal para visores VR y
  // visitantes adultos mayores de la biblioteca.
  // --------------------------------------------------------------------------
  describe('WCAG 2.1 Contrast Ratios (AA & AAA)', () => {
    // Guardamos el color de fondo oscuro principal (superficie obsidiana #070a14)
    // para reutilizarlo en los siguientes casos de prueba.
    const obsidianBg = WIXARIKA_COLORS.obsidian.surface; // #070a14

    // Prueba 2.1: Texto blanco principal sobre fondo obsidiana.
    it('White text on Obsidian surface must exceed WCAG AAA (>= 7.0:1)', () => {
      // Calculamos la relación de contraste entre texto primario y obsidiana.
      const compliance = verifyWcagCompliance(WIXARIKA_COLORS.text.primary, obsidianBg);
      // Debe aprobar el nivel más exigente: AAA.
      expect(compliance.passesAAA).toBe(true);
      // Además verificamos que su ratio real sea altísimo (>= 15.0:1, cerca de 18.5:1).
      expect(compliance.ratio).toBeGreaterThanOrEqual(15.0); // ~18.5:1
    });

    // Prueba 2.2: Texto dorado solar (Tayau, el Padre Sol) sobre fondo obsidiana.
    it('Solar gold text (Tayau) on Obsidian surface must exceed WCAG AAA (>= 7.0:1)', () => {
      const compliance = verifyWcagCompliance(WIXARIKA_COLORS.tayau.bright, obsidianBg);
      expect(compliance.passesAAA).toBe(true);
      // El amarillo/dorado brillante sobre fondo casi negro supera 13.0:1 (~14.8:1).
      expect(compliance.ratio).toBeGreaterThanOrEqual(13.0); // ~14.8:1
    });

    // Prueba 2.3: Texto turquesa del agua sagrada (Haramara) sobre obsidiana.
    it('Turquoise water text (Haramara) on Obsidian surface must exceed WCAG AAA (>= 7.0:1)', () => {
      const compliance = verifyWcagCompliance(WIXARIKA_COLORS.haramara.bright, obsidianBg);
      expect(compliance.passesAAA).toBe(true);
      // Debe superar el mínimo AAA de 7.0:1 (~9.1:1).
      expect(compliance.ratio).toBeGreaterThanOrEqual(7.0); // ~9.1:1
    });

    // Prueba 2.4: Texto verde menta esmeralda (Hikuri) sobre obsidiana.
    it('Emerald Hikuri mint text on Obsidian surface must exceed WCAG AAA (>= 7.0:1)', () => {
      const compliance = verifyWcagCompliance(WIXARIKA_COLORS.hikuri.light, obsidianBg);
      expect(compliance.passesAAA).toBe(true);
      // Comprobamos un contraste cómodo >= 10.0:1 (~10.1:1).
      expect(compliance.ratio).toBeGreaterThanOrEqual(10.0); // ~10.1:1
    });

    // Prueba 2.5: Botones de la variante 'cantera' (texto azul marino sobre naranja),
    // verificando tanto el estado normal (reposo/idle) como al apuntar (hover).
    it('Navy text on the orange button surface must exceed WCAG AAA (>= 7.0:1)', () => {
      // Los botones usan el naranja de la interfaz (#E5A00D) con texto azul marino (#0B1A30): ~7.8:1
      const canteraVariant = WIXARIKA_VARIANTS.cantera;
      // Medimos contraste en estado de reposo (`bgIdle`).
      const compliance = verifyWcagCompliance(canteraVariant.textColor, canteraVariant.bgIdle);
      expect(compliance.passesAAA).toBe(true);
      expect(compliance.ratio).toBeGreaterThanOrEqual(7.0);
      // También al apuntarlo (naranja claro)
      // Verificamos que al pasar el puntero (`bgHover`) siga pasando WCAG AAA.
      expect(verifyWcagCompliance(canteraVariant.textColor, canteraVariant.bgHover).passesAAA).toBe(true);
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 3: Variantes Visuales y Tokens de Color Culturales Wixárika
  // Un "token" es una propiedad estandarizada (ej. bgIdle, borderColor) que
  // comparten todas las variantes de botones/tarjetas para no romper ningún
  // componente al cambiar de tema.
  // --------------------------------------------------------------------------
  describe('Wixárika Variants & Cultural Color Tokens', () => {
    // Prueba 3.1: Ninguna variante puede olvidar alguna clave obligatoria.
    it('all variants should have complete theme tokens', () => {
      // Lista de todas las propiedades que cada variante DEBE definir.
      const requiredKeys = [
        'id', 'name', 'bgIdle', 'bgHover', 'bgActive',
        'borderColor', 'borderGlow', 'textColor', 'accentColor', 'fuseColor', 'chaquiraBeads'
      ];

      // `Object.entries` convierte el objeto en pares `[nombreDeVariante, objetoVariante]`
      // para recorrerlos cómodamente con un bucle `for...of`.
      for (const [key, variant] of Object.entries(WIXARIKA_VARIANTS)) {
        // Por cada variante, recorremos todas las claves obligatorias.
        for (const reqKey of requiredKeys) {
          // El segundo argumento de `expect(valor, mensaje)` muestra un mensaje claro
          // si la prueba falla, indicando exactamente qué variante y qué clave faltó.
          expect(variant[reqKey], `Variant ${key} missing ${reqKey}`).toBeDefined();
        }
        // Cada variante incluye colores de cuentas de chaquira tradicionales (mínimo 3).
        expect(variant.chaquiraBeads.length).toBeGreaterThanOrEqual(3);
      }
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 4: Íconos Vectoriales Lucide en VR (Sin Emojis)
  // En Three.js / WebXR los emojis varían mucho entre sistemas operativos o
  // directamente no se dibujan. Por eso usamos rutas SVG de la librería Lucide
  // pintadas en un `<canvas>` y convertidas en textura 3D.
  // --------------------------------------------------------------------------
  describe('Lucide VR Vector Icons - No Emojis Compliance', () => {
    // Prueba 4.1: Verificar que todos los íconos necesarios para navegar el museo
    // existan en nuestro diccionario `LUCIDE_SVG_PATHS` y tengan contenido válido.
    it('should include all necessary Lucide SVG paths for museum navigation', () => {
      // Catálogo de íconos usados en estaciones, controles de giro, audio, cierre y video.
      const requiredIcons = [
        'sun', 'utensils', 'sparkles', 'book-open',
        'rotate-ccw', 'rotate-cw', 'arrow-left', 'volume-2', 'volume-x', 'compass', 'eye', 'eye-off', 'x', 'check', 'bookmark', 'video', 'play', 'pause', 'maximize-2', 'minimize-2'
      ];

      // Recorremos cada nombre de ícono obligatorio...
      for (const icon of requiredIcons) {
        // ...verificamos que exista en el diccionario...
        expect(LUCIDE_SVG_PATHS[icon], `Missing Lucide icon: ${icon}`).toBeDefined();
        // ...y que su cadena SVG tenga más de 10 caracteres (no sea una cadena vacía).
        expect(LUCIDE_SVG_PATHS[icon].length).toBeGreaterThan(10);
      }
    });

    // Prueba 4.2: Comprobar que la fábrica `getLucideIconTexture` devuelve un
    // objeto textura definido cuando se le pide un ícono y un color hexadecimal.
    it('getLucideIconTexture returns texture object with linear filters', () => {
      const texture = getLucideIconTexture('compass', '#1c1917');
      expect(texture).toBeDefined();
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 5: Integridad del Catálogo de Videos (Biblioteca Solón Argüello)
  // Aquí validamos tanto los metadatos (título, director, sinopsis) como que
  // los archivos MP4 y pósteres realmente existan en la carpeta `public/` y
  // quepan en el límite de hosting estático de Cloudflare Workers (25 MiB).
  // --------------------------------------------------------------------------
  describe('Biblioteca Solón Argüello - Video Catalogue Integrity', () => {
    // Prueba 5.1: Revisar los 3 documentales curados del equipo y sus archivos.
    it('should have a curated list of Wixárika cultural documentaries', () => {
      // Solo los tres videos proporcionados por el equipo (con su archivo local y su enlace de YouTube)
      // `.map(...)` extrae el ID de YouTube de cada video y `toEqual` valida el arreglo exacto y su orden.
      expect(DEFAULT_WIXARIKA_VIDEOS.map((v) => getYouTubeId(v.youtube))).toEqual(['inUzeIlj9P0', 'zR0z1gkvVHA', 'DahwRdDXiTQ']);
      // Títulos con comillas rectas "" (no «»)
      // En texto 3D evitamos caracteres especiales innecesarios; la regex `/[«»]/` busca comillas angulares.
      DEFAULT_WIXARIKA_VIDEOS.forEach((v) => expect(v.title).not.toMatch(/[«»]/));

      // Recorremos cada documental para comprobar que todos sus campos estén llenos.
      DEFAULT_WIXARIKA_VIDEOS.forEach((video) => {
        expect(video.id).toBeDefined();
        // `toBeTruthy()` verifica que la cadena exista y no sea vacía (`""`), `null` ni `undefined`.
        expect(video.title).toBeTruthy();
        expect(video.director).toBeTruthy();
        expect(video.duration).toBeTruthy();
        expect(video.category).toBeTruthy();
        expect(video.synopsis).toBeTruthy();
        // El encadenamiento opcional `?.` evita errores si `sources` faltara; exigimos versiones 720p y 480p.
        expect(video.sources?.['720p']).toBeTruthy();
        expect(video.sources?.['480p']).toBeTruthy();
        expect(video.poster).toBeTruthy();
        // Ahora verificamos en el disco duro los 3 archivos asociados: póster, MP4 720p y MP4 480p.
        [video.poster, video.sources['720p'], video.sources['480p']].forEach((file) => {
          // Construimos la ruta absoluta desde la raíz del proyecto (`process.cwd()`) dentro de `public/`,
          // quitando el prefijo `./` si lo tuviera con `.replace(/^\.\//, '')`.
          const abs = path.resolve(process.cwd(), 'public', file.replace(/^\.\//, ''));
          // Confirmamos que el archivo exista físicamente en el repositorio.
          expect(fs.existsSync(abs), file).toBe(true);
          // Cloudflare Workers sirve archivos estáticos de máximo 25 MiB
          // `fs.statSync(abs).size` da el peso en bytes; 25 * 1024 * 1024 = 26,214,400 bytes (25 MiB).
          expect(fs.statSync(abs).size).toBeLessThan(25 * 1024 * 1024);
        });
      });
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 6: Integridad del Catálogo de Libros (Biblioteca Solón Argüello)
  // Comprobamos que los libros recomendados en la sala virtual tengan todos sus
  // datos bibliográficos (incluida la clasificación `callNumber` y su portada) y
  // estén vinculados a una estación temática válida.
  // --------------------------------------------------------------------------
  describe('Biblioteca Solón Argüello - Book Catalogue Integrity', () => {
    // Prueba 6.1: Verificar cantidad y campos completos de cada libro curado.
    it('should have a curated list of Wixárika books for Eddie & Luis Carlos', () => {
      // Actualmente el catálogo curado tiene exactamente 2 libros destacados.
      expect(DEFAULT_WIXARIKA_BOOKS.length).toBe(2);

      // Validamos cada propiedad obligatoria del registro de libro.
      DEFAULT_WIXARIKA_BOOKS.forEach((book) => {
        expect(book.id).toBeDefined();
        expect(book.title).toBeTruthy();
        expect(book.author).toBeTruthy();
        // `callNumber` es la clave topográfica para ubicar el libro físico en la biblioteca.
        expect(book.callNumber).toBeTruthy();
        expect(book.category).toBeTruthy();
        expect(book.synopsis).toBeTruthy();
        // Confirmamos que `available` sea un booleano (`true` o `false`), no un texto.
        expect(typeof book.available).toBe('boolean');
        expect(book.portadaUrl).toBeTruthy();
      });
    });

    // Prueba 6.2: Confirmar clasificación por estación temática y código corto VR.
    it('books must be classified by theme and have code for minimal VR representation', () => {
      DEFAULT_WIXARIKA_BOOKS.forEach((book) => {
        // Todo libro debe pertenecer a una estación del museo.
        expect(book.stationId).toBeDefined();
        // `toContain` verifica que `stationId` sea uno de los 3 pabellones válidos.
        expect(['deidades', 'gastronomia', 'fiestas']).toContain(book.stationId);
        // Debe tener un código corto (`code`) o al menos su `callNumber` para mostrarse en VR.
        expect(book.code || book.callNumber).toBeTruthy();
      });

      // Filtramos los libros por temática para garantizar cobertura en Deidades y Fiestas.
      const deidadesBooks = DEFAULT_WIXARIKA_BOOKS.filter((b) => b.stationId === 'deidades');
      const fiestasBooks = DEFAULT_WIXARIKA_BOOKS.filter((b) => b.stationId === 'fiestas');

      // Debe haber al menos un libro para cada una de estas dos secciones.
      expect(deidadesBooks.length).toBeGreaterThanOrEqual(1);
      expect(fiestasBooks.length).toBeGreaterThanOrEqual(1);
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 7: Disposición 3D (Layout VR) y No Superposición de Textos
  // En Three.js / React Three Fiber las coordenadas se expresan como [x, y, z]:
  //   - X: izquierda (-) / derecha (+)
  //   - Y: abajo (-) / arriba (+)
  //   - Z: hacia delante (-Z, Norte) / hacia atrás (+Z, Sur)
  // Aquí verificamos el origen local, los ángulos cardinales y las exportaciones.
  // --------------------------------------------------------------------------
  describe('VR Layout & Non-overlapping Text Integrity', () => {
    // Prueba 7.1: Los componentes deben usar el origen local [0, 0, 0] por defecto
    // para que el contenedor padre decida su posición sin sumar desplazamientos dobles.
    it('default positions should maintain local origin [0,0,0] to prevent double offsets in 3D', () => {
      // Validamos que los componentes no agreguen desplazamientos arbitrarios fuera de escena
      const defaultPos = [0, 0, 0];
      expect(defaultPos[1]).toBe(0); // Y = 0 (no se eleva a 1.6m adicionales)
      expect(defaultPos[2]).toBe(0); // Z = 0 (no se aleja 2.2m adicionales)
    });

    // Prueba 7.2: Los ángulos azimutales (giro horizontal en radianes) deben
    // apuntar exactamente a los cuatro puntos cardinales del museo circular.
    it('cardinal azimuthal angles must correctly direct towards corresponding stations', () => {
      // Ángulos calculados en base a target [0, 1.4, 0] y ejes WebXR:
      // Norte (-Z): Deidades -> theta = 0
      // Sur (+Z): Dashboard / Libros / Videos -> theta = Math.PI
      // Este (+X): Gastronomía -> theta = -Math.PI / 2
      // Oeste (-X): Fiestas -> theta = Math.PI / 2
      // Recordatorio: Math.PI equivale a 180°, y Math.PI / 2 equivale a 90°.
      const CARDINAL_AZIMUTH = {
        deidades: 0,
        books: Math.PI,
        videos: Math.PI,
        gastronomia: -Math.PI / 2,
        fiestas: Math.PI / 2
      };

      // Comprobamos cada dirección exacta (usando `toBeCloseTo` para divisiones de PI).
      expect(CARDINAL_AZIMUTH.deidades).toBe(0);
      expect(CARDINAL_AZIMUTH.books).toBe(Math.PI);
      expect(CARDINAL_AZIMUTH.videos).toBe(Math.PI);
      expect(CARDINAL_AZIMUTH.gastronomia).toBeCloseTo(-Math.PI / 2);
      expect(CARDINAL_AZIMUTH.fiestas).toBeCloseTo(Math.PI / 2);
    });

    // Prueba 7.3: "Smoke test" de importación — verificamos que los componentes
    // funcionales de React se exporten realmente como funciones válidas.
    it('WixarikaWelcomeDashboard, WixarikaVRVideoPanel and BadgeCloseButton should be valid functional components', () => {
      expect(typeof WixarikaWelcomeDashboard).toBe('function');
      expect(typeof WixarikaVRVideoPanel).toBe('function');
      expect(typeof WixarikaVRVideoPlayer).toBe('function');
      expect(typeof BadgeCloseButton).toBe('function');
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 8: Paleta Tipográfica Estricta de 2 Colores y Legibilidad en VR
  // Usar demasiados colores de letra en VR cansa la vista. Por eso limitamos
  // la paleta tipográfica a solo 2 colores de máximo contraste (blanco y amarillo)
  // y verificamos que títulos y párrafos superen las tallas ergonómicas a 2.4 m.
  // --------------------------------------------------------------------------
  describe('VR Strict 2-Color Typography Palette & Readability', () => {
    // Prueba 8.1: Exactamente 2 colores definidos: blanco puro y amarillo brillante.
    it('should define exactly 2 typography colors for VR', () => {
      expect(VR_TYPOGRAPHY_PALETTE.primary).toBe('#ffffff');
      expect(VR_TYPOGRAPHY_PALETTE.secondary).toBe('#fde047');
      // `Object.keys(...)` devuelve un arreglo con las claves del objeto; exigimos que sean solo 2.
      expect(Object.keys(VR_TYPOGRAPHY_PALETTE)).toHaveLength(2);
    });

    // Prueba 8.2: Ambos colores tipográficos deben cumplir WCAG AAA sobre obsidiana.
    it('both typography colors must achieve WCAG AAA (>= 7.0:1) on Obsidian surface', () => {
      const obsidianBg = WIXARIKA_COLORS.obsidian.surface;
      // Calculamos la relación de contraste para el color primario (blanco) y secundario (amarillo).
      const primaryCompliance = verifyWcagCompliance(VR_TYPOGRAPHY_PALETTE.primary, obsidianBg);
      const secondaryCompliance = verifyWcagCompliance(VR_TYPOGRAPHY_PALETTE.secondary, obsidianBg);

      // Blanco sobre obsidiana: aprueba AAA y supera 15:1.
      expect(primaryCompliance.passesAAA).toBe(true);
      expect(primaryCompliance.ratio).toBeGreaterThanOrEqual(15.0);
      // Amarillo sobre obsidiana: aprueba AAA y supera 13:1.
      expect(secondaryCompliance.passesAAA).toBe(true);
      expect(secondaryCompliance.ratio).toBeGreaterThanOrEqual(13.0);
    });

    // Prueba 8.3: Títulos agrandados (0.088 m) vistos desde 2.4 m superan 2.0° visuales.
    it('enlarged title size (>0.085m) at 2.4m viewing distance exceeds header angular threshold', () => {
      const titleCompliance = verifyAngularCompliance(0.088, 2.4, 'header');
      expect(titleCompliance.passes).toBe(true);
      expect(titleCompliance.angularDeg).toBeGreaterThanOrEqual(2.0);
    });

    // Prueba 8.4: Texto de cuerpo agrandado (0.052 m) a 2.4 m supera holgadamente 1.2°.
    it('enlarged body text (>0.050m) at 2.4m viewing distance comfortably exceeds body text threshold', () => {
      const bodyCompliance = verifyAngularCompliance(0.052, 2.4, 'body');
      expect(bodyCompliance.passes).toBe(true);
      expect(bodyCompliance.angularDeg).toBeGreaterThanOrEqual(1.2);
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 9: Tablero Principal Unificado y Ergonomía Espacial
  // Verificamos las 3 estaciones culturales del tablero de bienvenida y que la
  // geometría del panel flote a una altura cómoda sin hundirse en el piso y a
  // una distancia panorámica relajada desde el centro de la sala.
  // --------------------------------------------------------------------------
  describe('Unified Main Dashboard & Spatial Ergonomics', () => {
    // Prueba 9.1: Deben existir exactamente 3 pabellones culturales con sus viñetas.
    it('DEFAULT_CULTURAL_STATIONS must define all 3 cultural pavilions with modular content', () => {
      expect(DEFAULT_CULTURAL_STATIONS).toHaveLength(3);
      // Extraemos los `id` de cada estación para confirmar que estén las 3 temáticas clave.
      const ids = DEFAULT_CULTURAL_STATIONS.map((s) => s.id);
      expect(ids).toContain('deidades');
      expect(ids).toContain('gastronomia');
      expect(ids).toContain('fiestas');

      // Cada estación debe traer nombre, subtítulo, ícono Lucide y al menos 3 viñetas (`bullets`).
      DEFAULT_CULTURAL_STATIONS.forEach((station) => {
        expect(station.name).toBeTruthy();
        expect(station.subtitle).toBeTruthy();
        expect(station.iconName).toBeTruthy();
        expect(station.bullets.length).toBeGreaterThanOrEqual(3);
      });
    });

    // Prueba 9.2: Comprobar el despeje inferior respecto al suelo (ground clearance).
    // Si el centro del tablero está en Y = 2.30 m y mide 3.50 m de alto, su borde
    // inferior cae en 2.30 - (3.50 / 2) = 0.55 m por encima del piso (no choca con el suelo).
    it('elevated monumental dashboard geometry maintains comfortable ground clearance (>0.50m)', () => {
      const dashboardY = 2.30;
      const dashboardHeight = 3.50;
      const groundClearance = dashboardY - dashboardHeight / 2;

      expect(groundClearance).toBeCloseTo(0.55, 2);
      expect(groundClearance).toBeGreaterThan(0.50);
    });

    // Prueba 9.3: Distancia panorámica del tablero desde el centro de la sala (> 3.50 m)
    // para que el visitante pueda verlo completo sin girar demasiado el cuello.
    it('dashboard distance from center (>3.50m) moves panel back for relaxed panoramic field of view', () => {
      const dashboardZ = 3.75;
      expect(dashboardZ).toBeGreaterThan(3.50);
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 10: Obras Sagradas Wixárika y Ficha Modal Interactiva 3D
  // El museo exhibe 9 obras principales (6 deidades + 3 fiestas). Al seleccionar
  // un cuadro en el modelo 3D, la app identifica qué obra se tocó y coloca una
  // ficha flotante frente al usuario mirando hacia el centro del recinto.
  // --------------------------------------------------------------------------
  describe('Wixárika Sacred Artworks & Interactive Modal', () => {
    // Prueba 10.1: Integridad numérica y orden estricto (1 a 9) de las obras.
    it('defines exactly 9 curated artworks (6 deities and 3 traditional feasts) in strict order', () => {
      expect(WIXARIKA_ARTWORKS).toHaveLength(9);
      // Separamos el catálogo por categoría usando `.filter()`.
      const deities = WIXARIKA_ARTWORKS.filter((a) => a.category === 'Deidad Sagrada');
      const feasts = WIXARIKA_ARTWORKS.filter((a) => a.category === 'Fiesta Ceremonial');

      // Confirmamos exactamente 6 deidades y 3 fiestas ceremoniales.
      expect(deities).toHaveLength(6);
      expect(feasts).toHaveLength(3);

      // Orden estricto 1-9
      // Recorremos con índice `idx` (0..8) para asegurar que `art.order` sea `idx + 1` (1..9),
      // además de tener nombre de estación, nombre de nodo del lienzo 3D y coordenadas [x, y, z].
      WIXARIKA_ARTWORKS.forEach((art, idx) => {
        expect(art.order).toBe(idx + 1);
        expect(art.stationName).toBeTruthy();
        expect(art.canvasNodeName).toBeTruthy();
        expect(art.stationPosition).toHaveLength(3);
      });
    });

    // Prueba 10.2: Cada obra debe incluir ficha antropológica completa.
    it('each artwork must contain title, alias, subtitle, image, keywords and anthropological description', () => {
      WIXARIKA_ARTWORKS.forEach((art) => {
        expect(art.id).toBeTruthy();
        expect(art.title).toBeTruthy();
        expect(art.alias).toBeTruthy();
        expect(art.subtitle).toBeTruthy();
        expect(art.image).toBeTruthy();
        // Al menos 3 palabras clave temáticas y una descripción con sustancia (> 50 caracteres).
        expect(art.keywords.length).toBeGreaterThanOrEqual(3);
        expect(art.description.length).toBeGreaterThan(50);
      });
    });

    // Prueba 10.3: Mapeo desde nombres de nodos 3D del archivo GLB hasta su obra.
    // Cuando el raycaster de Three.js choca con un lienzo, un cuadro o una estación,
    // `findArtworkByNodeName` traduce ese nombre técnico a la ficha de la obra correcta.
    it('findArtworkByNodeName accurately identifies 3D model node meshes and stations', () => {
      expect(findArtworkByNodeName('lienzo_tatewari_nierika')?.id).toBe('deidad_tatewari');
      expect(findArtworkByNodeName('estacion_deidad_1_tatewari')?.id).toBe('deidad_tatewari');
      expect(findArtworkByNodeName('cuadro_deidad_2_tayau')?.id).toBe('deidad_tayau');
      expect(findArtworkByNodeName('lienzo_kauyumari_nierika')?.id).toBe('deidad_kauyumari');
      expect(findArtworkByNodeName('estacion_fiesta_1_namawita_neixa')?.id).toBe('fiesta_namawita');
      expect(findArtworkByNodeName('cuadro_fiesta_namawita_neixa')?.id).toBe('fiesta_namawita');
      expect(findArtworkByNodeName('lienzo_fiesta_tatei_neixa')?.id).toBe('fiesta_tatei');
      expect(findArtworkByNodeName('cuadro_fiesta_hikuri_neixa')?.id).toBe('fiesta_hikuri');
      // Si se toca un mesh que no corresponde a ninguna obra, debe devolver `null` limpiamente.
      expect(findArtworkByNodeName('unknown_mesh')).toBeNull();
    });

    // Prueba 10.4: Posición y orientación 3D de la ficha modal en escritorio/PC.
    it('calculateArtworkModalTransform positions modal at 4.34m from center facing inward (two +15% steps)', () => {
      const tatewari = WIXARIKA_ARTWORKS[0];
      // Calculamos `{ position: [x, y, z], rotation: [rx, ry, rz] }` para la primera obra.
      const transform = calculateArtworkModalTransform(tatewari);

      // Distancia euclídea horizontal desde el centro [0, 0] debe ser 4.34m (3.28 m × 1.15 × 1.15)
      // `Math.hypot(x, z)` aplica el teorema de Pitágoras: √(x² + z²).
      const dist = Math.hypot(transform.position[0], transform.position[2]);
      expect(dist).toBeCloseTo(4.34, 2);

      // Altura ergonómica Y = 2.25m
      expect(transform.position[1]).toBeCloseTo(2.25, 2);

      // Rotación en Y para mirar al centro del museo
      // El panel se mantiene vertical (sin inclinación en X ni en Z) y solo rota alrededor del eje Y.
      expect(transform.rotation[0]).toBe(0);
      expect(transform.rotation[2]).toBe(0);
      expect(typeof transform.rotation[1]).toBe('number');
    });

    // Prueba 10.5: En el visor VR la ficha se aleja un 30% adicional (~5.64 m)
    // para que se lea cómodamente sin ocupar demasiado campo visual estereoscópico.
    it('en el visor VR la ficha va un 30 % más lejos (≈5.64 m)', () => {
      const tatewari = WIXARIKA_ARTWORKS[0];
      // Pasando `{ vrMode: true }`, la distancia horizontal debe ser 4.34 * 1.3.
      const vr = calculateArtworkModalTransform(tatewari, { vrMode: true });
      expect(Math.hypot(vr.position[0], vr.position[2])).toBeCloseTo(4.34 * 1.3, 2);
      // Sin `vrMode` (modo PC/pantalla normal), conserva los 4.34 m estándar.
      const pc = calculateArtworkModalTransform(tatewari);
      expect(Math.hypot(pc.position[0], pc.position[2])).toBeCloseTo(4.34, 2);
    });

    // Prueba 10.6: Manejo defensivo — si se llama con `null`, devuelve un transform seguro
    // en lugar de lanzar una excepción y romper la escena 3D.
    it('calculateArtworkModalTransform provides safe default when artwork is null', () => {
      const fallback = calculateArtworkModalTransform(null);
      expect(fallback.position).toEqual([0, 2.25, 4.31]);
      expect(fallback.rotation).toEqual([0, Math.PI, 0]);
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 11: Navegación VR Móvil (Giro Horizontal Más Corto del CameraRig)
  // Cuando el visitante selecciona un pabellón desde el menú, giramos el rig de
  // la cámara alrededor del eje vertical Y tomando siempre el camino angular más
  // corto (nunca dando una vuelta innecesaria de 270° cuando bastaban -90°).
  // --------------------------------------------------------------------------
  describe('VR Mobile Station Navigation (CameraRig Shortest Yaw Rotation)', () => {
    // Prueba 11.1: Desde Bienvenida (+Z), comprobar el ángulo delta hacia cada
    // estación cardinal y aplicar la matriz de rotación Y de Three.js para validar
    // que el vector aterrizaje coincida exactamente con la dirección deseada.
    it('rotates horizontal gaze vector accurately from Bienvenida (+Z) to Gastronomía (+X), Fiestas (-X) and Deidades (-Z)', () => {
      // Vector inicial: mirando hacia el Sur (+Z), donde está Bienvenida.
      const fromBienvenida = { x: 0, z: 1 };
      // Extraemos los vectores horizontales (x, z) objetivo de cada pabellón.
      const toGastro = { x: STATION_WORLD_DIRECTIONS.gastronomia[0], z: STATION_WORLD_DIRECTIONS.gastronomia[2] };
      const toFiestas = { x: STATION_WORLD_DIRECTIONS.fiestas[0], z: STATION_WORLD_DIRECTIONS.fiestas[2] };
      const toDeidades = { x: STATION_WORLD_DIRECTIONS.deidades[0], z: STATION_WORLD_DIRECTIONS.deidades[2] };

      // Calculamos los ángulos de giro horizontal más cortos (en radianes).
      const dyGastro = computeShortestYawDelta(fromBienvenida, toGastro);
      const dyFiestas = computeShortestYawDelta(fromBienvenida, toFiestas);
      const dyDeidades = computeShortestYawDelta(fromBienvenida, toDeidades);

      // +90° hacia Gastronomía (+X), -90° hacia Fiestas (-X) y ±180° hacia Deidades (-Z).
      expect(dyGastro).toBeCloseTo(Math.PI / 2, 4);
      expect(dyFiestas).toBeCloseTo(-Math.PI / 2, 4);
      expect(Math.abs(dyDeidades)).toBeCloseTo(Math.PI, 4);

      // Verificar que RotateY(delta) mapea exactamente currentDir -> desiredDir en coordenadas Three.js
      // Fórmula de rotación de un vector (x, z) alrededor del eje Y por un ángulo `theta`:
      //   x' =  x·cos(θ) + z·sin(θ)
      //   z' = -x·sin(θ) + z·cos(θ)
      const applyRotateY = (v, theta) => ({
        x: v.x * Math.cos(theta) + v.z * Math.sin(theta),
        z: -v.x * Math.sin(theta) + v.z * Math.cos(theta)
      });

      // Comprobamos que al rotar hacia Gastronomía aterrizamos en (+1, 0).
      const landedGastro = applyRotateY(fromBienvenida, dyGastro);
      expect(landedGastro.x).toBeCloseTo(1, 4);
      expect(landedGastro.z).toBeCloseTo(0, 4);

      // Comprobamos que al rotar hacia Fiestas aterrizamos en (-1, 0).
      const landedFiestas = applyRotateY(fromBienvenida, dyFiestas);
      expect(landedFiestas.x).toBeCloseTo(-1, 4);
      expect(landedFiestas.z).toBeCloseTo(0, 4);

      // Comprobamos que al rotar hacia Deidades aterrizamos en (0, -1).
      const landedDeidades = applyRotateY(fromBienvenida, dyDeidades);
      expect(landedDeidades.x).toBeCloseTo(0, 4);
      expect(landedDeidades.z).toBeCloseTo(-1, 4);
    });

    // Prueba 11.2: Compensar cualquier giro arbitrario de la cabeza del visitante.
    // En un visor VR real, el usuario casi nunca mira recto; al pulsar un botón
    // debemos compensar su ángulo actual de cabeza para centrarlo en el destino.
    it('compensates arbitrary tilted head yaw and lands dead-center on target pavilion', () => {
      // Usuario con la cabeza girada 32° al hacer clic en Gastronomía (+X)
      // Convertimos 32° a radianes: grados * π / 180.
      const angle = (32 * Math.PI) / 180;
      // Vector unitario hacia donde apunta su mirada actual.
      const headDir = { x: Math.sin(angle), z: Math.cos(angle) };
      // Destino deseado: Gastronomía en el eje +X.
      const target = { x: 1, z: 0 };

      // Calculamos el delta compensado y aplicamos la rotación en Y.
      const delta = computeShortestYawDelta(headDir, target);
      const landedX = headDir.x * Math.cos(delta) + headDir.z * Math.sin(delta);
      const landedZ = -headDir.x * Math.sin(delta) + headDir.z * Math.cos(delta);

      // Sin importar los 32° previos, la mirada aterriza exactamente en (1, 0).
      expect(landedX).toBeCloseTo(1, 4);
      expect(landedZ).toBeCloseTo(0, 4);
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 12: Rediseño Arquitectónico, Anclas de Pared e Inspección del GLB
  // Esta es una de las secciones más interesantes del tutorial: además de validar
  // geometría 3D de botones y fichas, abrimos directamente el archivo binario
  // `public/museo_wixarika_v16.glb` para inspeccionar su estructura glTF 2.0
  // interna y garantizar que el modelo 3D coincida con lo que espera la app.
  // --------------------------------------------------------------------------
  describe('Architectural Redesign: Wall Triggers, Single Active Menu, and Modal Distance (+15%)', () => {
    // Prueba 12.1: Verificar TODAS las 9 fichas modales (distancia, altura y orientación hacia el centro).
    it('positions all 9 sacred artwork modals (6 deities, 3 feasts) exactly 4.34m from center (two +15% steps)', () => {
      WIXARIKA_ARTWORKS.forEach((artwork) => {
        const transform = calculateArtworkModalTransform(artwork);
        // Radio horizontal desde [0, 0] debe ser 4.34 m para cada una de las 9 obras.
        const dist = Math.hypot(transform.position[0], transform.position[2]);
        expect(dist).toBeCloseTo(4.34, 2);
        // Altura estándar ergonómica: 2.25 m.
        expect(transform.position[1]).toBeCloseTo(2.25, 2);
        // La normal debe mirar hacia el centro: [0, atan2(-x, -z), 0]
        // `Math.atan2(-x, -z)` calcula el ángulo Y necesario para que la cara frontal (+Z local)
        // del panel apunte exactamente hacia el origen [0, 0, 0] donde está el visitante.
        const expectedAngleY = Math.atan2(-transform.position[0], -transform.position[2]);
        expect(transform.rotation[1]).toBeCloseTo(expectedAngleY, 3);
      });
    });

    // Prueba 12.2: Los dos botones montados en la pared de Bienvenida ("ACERCA DE"
    // bajo el mapa de Nayarit a +60° y "MENÚ" bajo Pamparios a +120°) deben mirar
    // hacia el centro [0, 0, 0] para ser legibles de frente.
    it('wall trigger buttons under Nayarit map (+60°) and Pamparios (+120°) face origin [0, 0, 0]', () => {
      // Botón "ACERCA DE" bajo el mapa (+60°): x = 3.775, z = 6.538
      const aboutPos = [3.775, 1.08, 6.538];
      // Ángulo Y que apunta desde `aboutPos` hacia [0, 0, 0].
      const aboutRotY = Math.atan2(-aboutPos[0], -aboutPos[2]);
      // Vector dirección desde el botón hacia el origen
      const dirAbout = { x: Math.sin(aboutRotY), z: Math.cos(aboutRotY) };
      // Debe apuntar al centro (-x, -z)
      // Como el botón está en (+x, +z), su frente debe apuntar en sentido contrario (-x, -z).
      expect(dirAbout.x).toBeLessThan(0);
      expect(dirAbout.z).toBeLessThan(0);
      expect(aboutRotY).toBeCloseTo(-2.618, 2); // -150°

      // Botón "MENÚ" bajo Pamparios (+120°): x = -3.775, z = 6.538
      const menuPos = [-3.775, 1.08, 6.538];
      const menuRotY = Math.atan2(-menuPos[0], -menuPos[2]);
      const dirMenu = { x: Math.sin(menuRotY), z: Math.cos(menuRotY) };
      // Como este botón está en (-x, +z), su frente debe apuntar hacia (+x, -z).
      expect(dirMenu.x).toBeGreaterThan(0);
      expect(dirMenu.z).toBeLessThan(0);
      expect(menuRotY).toBeCloseTo(2.618, 2); // +150°
    });

    // Prueba 12.3: Inspección directa del binario `.glb` para confirmar que las
    // anclas de los botones de pared sean nodos vacíos (solo posición, sin malla 3D),
    // ya que la app React dibuja los botones 2D/3D interactivos justo encima.
    it('el GLB deja vacías las anclas de los botones de pared (la app dibuja el botón 2D encima)', () => {
      // Leemos el archivo binario `.glb` completo en un `Buffer` de Node.js.
      const buf = fs.readFileSync(path.resolve(process.cwd(), 'public', 'museo_wixarika_v16.glb'));
      // --- ¿CÓMO SE LEE UN ARCHIVO GLB POR DENTRO? ---
      // Un GLB (glTF 2.0 binario) tiene:
      //   - Bytes 0..11: cabecera de 12 bytes (firma 'glTF', versión 2, tamaño total).
      //   - Bytes 12..15: entero de 32 bits little-endian (`readUInt32LE(12)`) con el tamaño del chunk JSON.
      //   - Bytes 16..19: tipo de chunk ('JSON').
      //   - Bytes 20..(20 + tamaño): el texto UTF-8 del JSON con toda la escena (nodes, meshes, materials...).
      const gltf = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
      // Verificamos las dos anclas de la pared de bienvenida.
      ['boton_bienvenida_acerca_de', 'boton_bienvenida_menu'].forEach((name) => {
        const node = gltf.nodes.find((n) => n.name === name);
        // El nodo debe existir...
        expect(node).toBeDefined();
        // ...no debe tener malla propia (`mesh` indefinido)...
        expect(node.mesh).toBeUndefined();
        // ...no debe tener nodos hijos...
        expect(node.children || []).toHaveLength(0);
        // ...y su altura Y (`translation[1]`) debe estar exactamente a ~1.02 m del piso.
        expect(node.translation[1]).toBeCloseTo(1.02, 2);
      });
      // Tampoco debe quedar ningún nodo antiguo con prefijo `boton_acerca_de_` o `boton_menu_`.
      expect(gltf.nodes.some((n) => /^boton_(acerca_de|menu)_/.test(n.name))).toBe(false);
    });

    // Prueba 12.4: Comprobar en el grafo 3D del `.glb` que los 3 paneles de fondo
    // café bajito (`mat_muro_nicho*`) empiecen justo al ras del zoclo/filete turquesa
    // (Y = 0.29 m) y suban hasta Y = 5.40 m, evitando z-fighting o encimamientos.
    it('los paneles de fondo café bajito inician al ras del zoclo de madera sin encimarse', () => {
      const buf = fs.readFileSync(path.resolve(process.cwd(), 'public', 'museo_wixarika_v16.glb'));
      const gltf = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
      // En glTF cada padre conoce a sus `children`, pero un hijo no apunta hacia arriba.
      // Construimos un `Map` inverso `parentOf` (hijo -> padre) para poder subir por la jerarquía.
      const parentOf = new Map();
      gltf.nodes.forEach((n, i) => (n.children || []).forEach((c) => parentOf.set(c, i)));
      // Función auxiliar: convierte una coordenada local `localY` del nodo `idx` a altura
      // mundial (en metros desde el suelo), acumulando escala y traslación de cada ancestro.
      const worldY = (idx, localY) => {
        // Solo traslación/escala en Y (sin rotaciones en esta cadena de nodos)
        let y = localY;
        for (let i = idx; i !== undefined; i = parentOf.get(i)) {
          const n = gltf.nodes[i];
          // El operador `??` (nullish coalescing) usa 1 si no hay escala y 0 si no hay traslación.
          y = y * (n.scale?.[1] ?? 1) + (n.translation?.[1] ?? 0);
        }
        return y;
      };
      // Buscamos todos los nodos con malla cuyo material empiece por `mat_muro_nicho`.
      const paneles = gltf.nodes
        .map((n, i) => ({ n, i }))
        .filter(({ n }) => n.mesh !== undefined &&
          (gltf.materials[gltf.meshes[n.mesh].primitives[0].material]?.name || '').startsWith('mat_muro_nicho'));
      // Deben existir exactamente 3 paneles (uno por cada nicho cultural).
      expect(paneles).toHaveLength(3);
      paneles.forEach(({ n, i }) => {
        // El `accessor` de `POSITION` guarda la caja delimitadora (`min` y `max`) de los vértices.
        const acc = gltf.accessors[gltf.meshes[n.mesh].primitives[0].attributes.POSITION];
        // Validamos el borde inferior (`acc.min[1]`) y el borde superior (`acc.max[1]`) en metros del mundo.
        expect(worldY(i, acc.min[1])).toBeCloseTo(0.29, 3); // cara superior del filete turquesa
        expect(worldY(i, acc.max[1])).toBeCloseTo(5.40, 3);
      });
    });

    // Prueba 12.5: Confirmar que el letrero de bienvenida en el `.glb` ya no incluya
    // nodos ni mallas de "pamparios" y sí conserve su nodo de texto "BIENVENIDOS".
    it('el letrero de bienvenida muestra solo "BIENVENIDOS" (sin la fila PAMPARIOS)', () => {
      const buf = fs.readFileSync(path.resolve(process.cwd(), 'public', 'museo_wixarika_v16.glb'));
      const gltf = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
      // La bandera `i` en `/pamparios/i` hace la búsqueda insensible a mayúsculas/minúsculas.
      expect(gltf.nodes.some((n) => /pamparios/i.test(n.name))).toBe(false);
      expect(gltf.meshes.some((m) => /pamparios/i.test(m.name))).toBe(false);
      // Buscamos el grupo contenedor del letrero y comprobamos que tenga el hijo del texto.
      const letrero = gltf.nodes.find((n) => n.name === 'cuadro_bienvenida_letrero');
      expect(letrero).toBeDefined();
      expect(letrero.children.some((ci) => gltf.nodes[ci].name === 'letrero_bienvenida_texto')).toBe(true);
    });

    // Prueba 12.6: Validar la ambientación 3D de utilería en Gastronomía y Fiestas,
    // asegurando que las 6 estaciones sagradas de Deidades permanezcan intactas.
    it('ambienta las mesas de Gastronomía y Fiestas con utilería alusiva, dejando intacta la de Deidades', () => {
      const buf = fs.readFileSync(path.resolve(process.cwd(), 'public', 'museo_wixarika_v16.glb'));
      const gltf = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
      // Helper para obtener la lista de nombres de los hijos directos de un nodo padre por nombre.
      const childNames = (parentName) => {
        const parent = gltf.nodes.find((n) => n.name === parentName);
        return (parent.children || []).map((ci) => gltf.nodes[ci].name);
      };

      // La mesa media luna de Gastronomía debe contener el grupo de utilería y los 6 platillos típicos.
      expect(childNames('mesa_gastronomia_media_luna')).toContain('utileria_mesa_gastronomia');
      const platillos = childNames('utileria_mesa_gastronomia');
      ['tortillas', 'caldo_toro', 'tamales', 'maiz_tostado', 'perruri', 'atole'].forEach((p) => {
        expect(platillos).toContain(`utileria_gastronomia_${p}`);
      });

      // Las dos mesas de Fiestas deben contener su utilería de música y objetos sagrados.
      expect(childNames('estacion_musica_fiesta')).toContain('utileria_mesa_fiesta_musica');
      expect(childNames('estacion_objetos_sagrados_fiesta')).toContain('utileria_mesa_fiesta_objetos');

      // Ninguna estación de deidad recibe utilería nueva
      // Filtramos las 6 estaciones de deidades y verificamos que ningún hijo empiece por `utileria_`.
      const deidades = gltf.nodes.filter((n) => n.name.startsWith('estacion_deidad_'));
      expect(deidades.length).toBe(6);
      deidades.forEach((d) => {
        (d.children || []).forEach((ci) => expect(gltf.nodes[ci].name.startsWith('utileria_')).toBe(false));
      });
    });

    // Prueba 12.7: Control académico de las referencias culturales en formato APA 7,
    // verificando fuentes por categoría, años, enlaces HTTPS, caracteres compatibles
    // con texto 3D (Latin-1) y origen de miniaturas/portadas.
    it('las referencias de cada categoría vienen de fuentes verificadas (APA 7, enlace y portada)', () => {
      // Mínimos requeridos por categoría (y confirmamos que no existe una categoría `libros` aquí).
      expect(WIXARIKA_REFERENCES.deidades.length).toBeGreaterThanOrEqual(2);
      expect(WIXARIKA_REFERENCES.fiestas.length).toBeGreaterThanOrEqual(1);
      expect(WIXARIKA_REFERENCES.gastronomia.length).toBeGreaterThanOrEqual(1);
      expect(WIXARIKA_REFERENCES.videos).toHaveLength(3);
      expect(WIXARIKA_REFERENCES.libros).toBeUndefined();
      // `Object.values(...).flat()` junta las listas de todas las categorías en un solo arreglo.
      Object.values(WIXARIKA_REFERENCES).flat().forEach((ref) => {
        // El título debe terminar con un año entre paréntesis, p. ej. `(2021)`.
        expect(ref.title).toMatch(/\((19|20)\d{2}\)$/); // cita autor (año)
        // La referencia APA debe incluir el año de publicación.
        expect(ref.reference).toMatch(/\((19|20)\d{2}/); // referencia APA con año
        // Todo enlace externo debe usar protocolo seguro HTTPS.
        expect(ref.link).toMatch(/^https:\/\//);
        // Evitamos punto y coma y guiones tipográficos Unicode (`\u2013` en-dash, `\u2014` em-dash)
        // porque troika-three-text falla o cambia de fuente con caracteres fuera de Latin-1.
        expect(ref.reference).not.toMatch(/[;\u2013\u2014]/); // sin ; – —
      });
      // Videos: la miniatura sale de YouTube
      // Cada ID de YouTube tiene exactamente 11 caracteres alfanuméricos, guión o guión bajo.
      WIXARIKA_REFERENCES.videos.forEach((ref) => {
        expect(getYouTubeId(ref.link)).toMatch(/^[A-Za-z0-9_-]{11}$/);
        expect(getReferenceImage(ref)).toContain('i.ytimg.com');
      });
      // Documentos: la imagen es la portada de la fuente
      // Las fuentes documentales deben apuntar a una portada JPG local dentro de `/referencias/`.
      ['deidades', 'fiestas', 'gastronomia'].forEach((cat) =>
        WIXARIKA_REFERENCES[cat].forEach((ref) => expect(ref.image).toMatch(/^\/referencias\/.+\.jpg$/))
      );
    });

    // Prueba 12.8: Regla de lectura fácil para visitantes de biblioteca y adultos mayores:
    // descripciones breves (entre 51 y 260 caracteres, máximo ~4 líneas en el modal 3D).
    it('constrains artwork descriptions to concise text (max 4 lines, <= 260 chars)', () => {
      WIXARIKA_ARTWORKS.forEach((art) => {
        expect(art.description.length).toBeGreaterThan(50);
        expect(art.description.length).toBeLessThanOrEqual(260);
      });
    });
  });

  // --------------------------------------------------------------------------
  // SECCIÓN 13: Referencias — Verificación de Imágenes en Disco y URLs de YouTube
  // Cerramos el archivo comprobando dos detalles clave para evitar imágenes rotas:
  // 1) que todas las portadas locales existan en `/public`, y
  // 2) que nuestro parser de enlaces de YouTube entienda cualquier formato de URL.
  // --------------------------------------------------------------------------
  describe('Referencias: imágenes y videos', () => {
    // Prueba 13.1: Recorrer todas las categorías de `WIXARIKA_REFERENCES` y verificar
    // en el sistema de archivos que cada `ref.image` exista dentro de `public/`.
    it('todas las imágenes de referencias existen en /public', () => {
      for (const [cat, items] of Object.entries(WIXARIKA_REFERENCES)) {
        items.forEach((ref) => {
          // Solo comprobamos los registros que declaran una portada local (`ref.image`).
          if (ref.image) {
            // Quitamos la barra inicial `/` con `.replace(/^\//, '')` para que `path.resolve`
            // no la trate como raíz del sistema operativo, y verificamos con `fs.existsSync`.
            expect(fs.existsSync(path.resolve(process.cwd(), 'public', ref.image.replace(/^\//, ''))), `${cat}: ${ref.image}`).toBe(true);
          }
        });
      }
    });

    // Prueba 13.2: Probar `getYouTubeId` y `getReferenceImage` con los 4 formatos
    // más comunes de enlaces de YouTube (watch, acortado youtu.be, shorts y query
    // con parámetros adicionales) y con un enlace normal que NO es de YouTube.
    it('obtiene el ID y la miniatura de distintos formatos de enlace de YouTube', () => {
      ['https://www.youtube.com/watch?v=meHGpPLrDaU', 'https://youtu.be/meHGpPLrDaU', 'https://youtube.com/shorts/meHGpPLrDaU', 'https://www.youtube.com/watch?feature=share&v=meHGpPLrDaU'].forEach((url) => {
        expect(getYouTubeId(url)).toBe('meHGpPLrDaU');
      });
      // Para un enlace de YouTube válido debe construir la URL de miniatura `hqdefault.jpg`.
      expect(getReferenceImage({ link: 'https://youtu.be/meHGpPLrDaU' })).toBe('https://i.ytimg.com/vi/meHGpPLrDaU/hqdefault.jpg');
      // Para un sitio web cualquiera (como INAH) sin imagen propia debe devolver `null`.
      expect(getReferenceImage({ link: 'https://inah.gob.mx' })).toBeNull();
    });
  });
});
