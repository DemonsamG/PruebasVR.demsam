/* ============================================================================
 * 🎬 EPISODIO TUTORIAL — WixarikaVRBookPanel.jsx
 * ============================================================================
 * ¡Hola y bienvenido a este episodio de BiblioVR / Museo Virtual Wixárika!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Este archivo construye el "Panel 3D de Libros y Fomento Lector" dentro de la
 * experiencia de Realidad Virtual (VR) de la Biblioteca Pública Profesor Solón
 * Argüello (Tepic, Nayarit).
 * Su misión es conectar el recorrido virtual del museo con los libros FÍSICOS
 * reales de la biblioteca: cuando un visitante explora un tema (por ejemplo,
 * "Deidades" o "Fiestas"), puede abrir este panel flotante en 3D para ver la
 * portada original, el título, el autor y el código/cota con el que puede pedir
 * el libro en la biblioteca. Está diseñado pensando en usuarios reales,
 * incluyendo adultos mayores: tipografía grande, alto contraste y pocos botones.
 *
 * ¿QUÉ CONCEPTOS CLAVE APRENDERÁS AQUÍ?
 * 1. React básico e intermedio:
 *    - `useState` (incluyendo inicialización perezosa con función) para manejar
 *      el libro actual, la lista cargada y la textura de portada.
 *    - `useEffect` para efectos secundarios: cargar imágenes en GPU, pedir
 *      datos a Supabase y limpiar recursos al desmontar (`AbortController` y
 *      `texture.dispose()`).
 *    - `useMemo` para memorizar el filtrado de libros y no recalcularlo en cada
 *      render innecesariamente.
 *    - Renderizado condicional (`&&` y operadores ternarios `? :`).
 * 2. Three.js y React Three Fiber (R3F):
 *    - Sistema de coordenadas 3D `[x, y, z]` medido en metros dentro del espacio VR.
 *    - Primitivas 3D: `<group>`, `<mesh>`, `<planeGeometry>` y `<meshBasicMaterial>`.
 *    - Carga de texturas con `THREE.TextureLoader`, manejo de CORS y espacio de
 *      color `THREE.SRGBColorSpace` para que los colores de la portada se vean fieles.
 *    - Separación en el eje Z (capas) para evitar el parpadeo llamado *z-fighting*.
 * 3. Interacción WebXR / VR:
 *    - Cómo se propagan `onRegister`, `onUnregister`, `registerMesh`,
 *      `unregisterMesh`, `hoveredId` y `fuseProgress` para que el raycaster
 *      (puntero láser o mirada en visor VR) detecte los botones 3D.
 * 4. Resiliencia de datos (Online + Offline):
 *    - Carga remota desde Supabase con respaldo local (`DEFAULT_WIXARIKA_BOOKS`)
 *      por si no hay conexión a internet.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Usa `VRText.jsx` para renderizar texto 3D legible dentro del visor VR.
 * - Se apoya en `WixarikaVRFloatingPanel.jsx` (el marco del panel),
 *   `WixarikaVRButton.jsx` (botones interactivos VR) y `TsikuriDiamond.jsx`
 *   (adornos wixárikas Ojo de Dios).
 * - Reproduce sonidos con `audioService.js` y consulta Supabase con `bookService.js`.
 * - Las escenas del museo VR montan este componente (siempre envuelto en su
 *   propio `<Suspense>` y en `DrawOnTop`).
 * ============================================================================ */

// Importamos React y tres hooks fundamentales:
// - `useState`: guarda datos que cambian con el tiempo y provocan re-render.
// - `useMemo`: memoriza un cálculo costoso para repetirlo solo si cambian sus dependencias.
// - `useEffect`: ejecuta efectos secundarios (cargar texturas, llamar APIs, limpiar memoria).
import React, { useState, useMemo, useEffect } from 'react';
// Importamos `Text` desde nuestro wrapper local `VRText.jsx` (NO desde drei directo),
// porque en este proyecto `VRText` asegura contraste/color correcto dentro del visor VR.
import { Text } from './VRText.jsx';
// Importamos toda la librería `three` bajo el espacio de nombres `THREE`
// para usar `THREE.TextureLoader` y la constante `THREE.SRGBColorSpace`.
import * as THREE from 'three';
// Panel flotante 3D base que dibuja el fondo estilo cantera, encabezado y botón de cerrar.
import { WixarikaVRFloatingPanel } from './WixarikaVRFloatingPanel.jsx';
// Botón 3D interactivo compatible con mouse, mandos VR y selección por mirada (gaze/fuse).
import { WixarikaVRButton } from './WixarikaVRButton.jsx';
// Figura geométrica decorativa 3D inspirada en el Tsikuri (Ojo de Dios wixárika).
import { TsikuriDiamond } from './TsikuriDiamond.jsx';
// Servicio de efectos de sonido sintetizados/grabados (ej. clic al presionar un botón).
import { SoundFX } from '../../services/audioService.js';
// Servicio que consulta a Supabase para traer los libros recomendados más actualizados.
import { fetchRecommendedBooks } from '../../services/bookService.js';

/**
 * ============================================================================
 * SUBCOMPONENTE 1: `BookCoverMesh`
 * ============================================================================
 * Componente 3D interno (no se exporta porque solo lo usa este archivo) que
 * dibuja la portada de un libro enmarcada con estética wixárika.
 *
 * Props que recibe (todas con valores por defecto excepto `url`):
 * - `url`: ruta o URL de la imagen de la portada (ej. '/portadas/portada_...jpg').
 * - `width`: ancho de la portada en metros 3D (por defecto 0.58 m).
 * - `height`: alto de la portada en metros 3D (por defecto 0.82 m).
 * - `position`: coordenadas `[x, y, z]` relativas al grupo padre (por defecto origen `[0, 0, 0]`).
 * Se muestra únicamente si el libro tiene una URL de portada válida.
 */
function BookCoverMesh({ url, width = 0.58, height = 0.82, position = [0, 0, 0] }) {
  // Estado local que almacena la textura de Three.js una vez descargada la imagen.
  // Empieza en `null` mientras carga o si ocurre algún error.
  const [texture, setTexture] = useState(null);

  // Efecto encargado de descargar la imagen y convertirla en textura WebGL cada vez que cambia `url`.
  useEffect(() => {
    // Cláusula de guarda: si no hay URL, limpiamos la textura y salimos de inmediato.
    if (!url) {
      setTexture(null);
      return;
    }

    // Bandera de seguridad: evita llamar `setTexture` si el usuario cerró el panel
    // antes de que la imagen terminara de descargarse (previene fugas de estado).
    let isMounted = true;
    // Creamos un cargador oficial de texturas de Three.js.
    const loader = new THREE.TextureLoader();
    // Configuramos CORS como 'anonymous' para permitir cargar imágenes externas
    // sin contaminar el canvas WebGL (si el servidor remoto lo permite).
    loader.setCrossOrigin('anonymous');
    // Iniciamos la carga asíncrona de la imagen. `.load()` recibe 4 argumentos:
    // 1) URL, 2) callback al terminar, 3) callback de progreso (aquí `undefined`), 4) callback de error.
    loader.load(
      url,
      (loadedTex) => {
        // Solo aplicamos la textura si el componente sigue montado en escena.
        if (isMounted) {
          // Indicamos a Three.js que la imagen viene en espacio de color sRGB (el estándar
          // de fotos JPG/PNG) para que no se vea lavada ni demasiado oscura en WebGL.
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          // Guardamos la textura lista en el estado, lo que dispara un nuevo render.
          setTexture(loadedTex);
        }
      },
      undefined,
      (err) => {
        // Si la imagen falla (404, sin red, etc.), registramos una advertencia en consola
        // sin romper la aplicación y dejamos `texture` en `null` para mostrar el fondo de respaldo.
        console.warn('[BookCoverMesh] Error cargando portada:', url, err);
        if (isMounted) setTexture(null);
      }
    );

    // Función de limpieza (cleanup) de `useEffect`: React la ejecuta cuando el componente
    // se desmonta o justo antes de volver a correr el efecto con una nueva `url`.
    return () => {
      // Marcamos que ya no está montado para ignorar respuestas tardías.
      isMounted = false;
      // En Three.js las texturas viven en la memoria de la tarjeta gráfica (VRAM);
      // llamar `.dispose()` libera esa memoria para evitar que el visor VR se quede sin RAM.
      if (texture) texture.dispose();
    };
  }, [url]);

  // Devolvemos la jerarquía de objetos 3D en JSX (React Three Fiber traduce esto a objetos Three.js).
  return (
    // `<group>` es como un `<div>` invisible en 3D: agrupa varias mallas para moverlas juntas.
    <group position={position}>
      {/* 1. Marco exterior de madera / cantera.
          Nota clave de 3D: colocamos `z = -0.003` (3 milímetros detrás) y le sumamos 0.04 m
          a ancho y alto para que sobresalga como un marco sin chocar en el mismo plano Z (evita z-fighting). */}
      <mesh position={[0, 0, -0.003]}>
        {/* `<planeGeometry args={[ancho, alto]} />` crea un rectángulo plano 2D en el espacio 3D. */}
        <planeGeometry args={[width + 0.04, height + 0.04]} />
        {/* `<meshBasicMaterial>` no depende de luces de la escena, ideal para UI 3D siempre legible. */}
        <meshBasicMaterial color="#5c381e" />
      </mesh>

      {/* 2. Filete de oro ceremonial: segunda capa intermedia en `z = -0.002` (un poco más pequeña que el marco). */}
      <mesh position={[0, 0, -0.002]}>
        <planeGeometry args={[width + 0.016, height + 0.016]} />
        <meshBasicMaterial color="#d4af37" />
      </mesh>

      {/* 3. Superficie de la portada con textura o fondo de respaldo en `z = 0`.
          Si `texture` ya cargó, aplicamos `map={texture}` para pintar la imagen sobre el rectángulo;
          mientras carga o si falló, pintamos un color sólido azul pizarra oscuro (`#1e293b`). */}
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[width, height]} />
        {texture ? (
          <meshBasicMaterial map={texture} />
        ) : (
          <meshBasicMaterial color="#1e293b" />
        )}
      </mesh>

      {/* 4. Rombos Tsikuri decorativos en las 4 esquinas, adelantados en `z = 0.003`
          para flotar limpiamente por encima de la portada.
          Como un `<planeGeometry>` se centra en `[0, 0]`, sus bordes están en `±width/2` y `±height/2`. */}
      <group position={[0, 0, 0.003]}>
        {/* Esquina superior izquierda: X negativo, Y positivo */}
        <TsikuriDiamond
          size={0.024}
          position={[-width / 2 + 0.018, height / 2 - 0.018, 0]}
          colors={['#d4af37', '#b45309', '#ffffff']}
        />
        {/* Esquina superior derecha: X positivo, Y positivo */}
        <TsikuriDiamond
          size={0.024}
          position={[width / 2 - 0.018, height / 2 - 0.018, 0]}
          colors={['#d4af37', '#b45309', '#ffffff']}
        />
        {/* Esquina inferior izquierda: X negativo, Y negativo */}
        <TsikuriDiamond
          size={0.024}
          position={[-width / 2 + 0.018, -height / 2 + 0.018, 0]}
          colors={['#d4af37', '#b45309', '#ffffff']}
        />
        {/* Esquina inferior derecha: X positivo, Y negativo */}
        <TsikuriDiamond
          size={0.024}
          position={[width / 2 - 0.018, -height / 2 + 0.018, 0]}
          colors={['#d4af37', '#b45309', '#ffffff']}
        />
      </group>

      {/* 5. Etiqueta inferior de Portada: ubicada justo debajo del borde inferior (`-height / 2 - 0.05`). */}
      <group position={[0, -height / 2 - 0.05, 0.002]}>
        {/* Fondo crema de la etiqueta, 1 milímetro detrás del texto (`z = -0.001`). */}
        <mesh position={[0, 0, -0.001]}>
          <planeGeometry args={[width, 0.08]} />
          <meshBasicMaterial color="#f3ebd6" />
        </mesh>
        {/* Texto 3D centrado horizontal (`anchorX="center"`) y verticalmente (`anchorY="middle"`). */}
        <Text
          fontSize={0.054}
          color="#78350f"
          anchorX="center"
          anchorY="middle"
        >
          PORTADA ORIGINAL
        </Text>
      </group>
    </group>
  );
}

/**
 * ============================================================================
 * CATÁLOGO DE RESPALDO LOCAL: `DEFAULT_WIXARIKA_BOOKS`
 * ============================================================================
 * Catálogo base de libros de la cultura Wixárika disponibles en la Biblioteca
 * Pública Profesor Solón Argüello (Tepic, Nayarit), clasificados por
 * tema/pabellón cultural para su consulta en VR.
 *
 * ¿Por qué existe este arreglo si también cargamos libros desde Supabase?
 * Porque en una biblioteca pública o feria escolar puede fallar el Wi-Fi; tener
 * este catálogo incrustado garantiza que el panel SIEMPRE muestre libros reales.
 *
 * Estructura de cada objeto libro:
 * - `id`: identificador único del libro.
 * - `stationId` / `themeId`: clave del pabellón temático ('deidades', 'fiestas', etc.) para filtrar.
 * - `title`: título oficial de la obra.
 * - `author`: nombre de los autores.
 * - `callNumber` / `code`: ISBN o código de clasificación física para ubicarlo en estantería.
 * - `category`: categoría cultural mostrada como respaldo de tema.
 * - `badge`: etiqueta editorial del acervo.
 * - `available`: bandera booleana indicando disponibilidad.
 * - `year`: año de publicación.
 * - `variant`: variante visual temática ('solar', 'hikuri').
 * - `portadaUrl`: ruta a la imagen local dentro de `public/portadas/`.
 * - `synopsis`: breve resumen del contenido del libro.
 */
export const DEFAULT_WIXARIKA_BOOKS = [
  // Libro 1: enfocado en el pabellón de Deidades / Cosmovisión y Mitos.
  {
    id: 'book-1',
    stationId: 'deidades',
    themeId: 'deidades',
    title: 'Relatos Huicholes',
    author: 'Lucila Mondragón, Jacqueline Tello y Argelia Valdez',
    callNumber: '968-29-8518-8',
    code: '968-29-8518-8',
    category: 'Cosmovisión y Mitos',
    badge: 'ACERVO SAGRADO',
    available: true,
    year: '1996',
    variant: 'solar',
    portadaUrl: '/portadas/portada_relatos_huicholes.jpg',
    synopsis: 'Recopilación bilingüe de la tradición oral wixárika: el origen del sol y la luna, el fuego sagrado de Tatewari y el nacimiento del maíz.'
  },
  // Libro 2: enfocado en el pabellón de Fiestas / Identidad Contemporánea.
  {
    id: 'book-2',
    stationId: 'fiestas',
    themeId: 'fiestas',
    title: 'La cultura wixárika ante los desafíos del mundo actual',
    author: 'Sarah Corona Berkin & Rozenn Le Mûr',
    callNumber: '978-607-8423-62-0',
    code: '978-607-8423-62-0',
    category: 'Identidad Contemporánea',
    badge: 'ESTUDIOS ACTUALES',
    available: true,
    year: '2015',
    variant: 'hikuri',
    portadaUrl: '/portadas/portada_cultura_wixarika_desafios.jpg',
    synopsis: 'Análisis antropológico sobre la comunicación intercultural, la educación comunitaria y la negociación del pueblo wixárika en el siglo XXI.'
  }
];

/**
 * ============================================================================
 * COMPONENTE PRINCIPAL EXPORTADO: `WixarikaVRBookPanel`
 * ============================================================================
 * Panel 3D de Libros y Fomento Lector en Realidad Virtual.
 * Diseñado exclusivamente con la información esencial para el visitante:
 * Título, Autor y Código de libro (más portada opcional), filtrado por el tema
 * o estación que se esté viendo en el museo.
 * Aplica una paleta estricta de 2 colores y tipografías ampliadas para VR.
 *
 * Props explicadas una por una:
 * - `books` / `initialBooksProp`: lista opcional de libros inyectada desde el padre;
 *   si no se pasa, cae al catálogo `DEFAULT_WIXARIKA_BOOKS` y luego intenta Supabase.
 * - `stationId`: identificador de la estación/tema actual ('deidades', 'gastronomia', 'fiestas', 'all' o null).
 * - `stationName`: nombre legible de la estación para mostrar en el subtítulo del panel.
 * - `initialBookId`: si se indica, el carrusel arranca directamente en ese libro.
 * - `onSelectBook`: callback opcional que avisa al componente padre cuando el usuario cambia de libro.
 * - `onClose`: callback opcional que se ejecuta al cerrar el panel y volver a la sala.
 * - `position` y `rotation`: posición `[x, y, z]` en metros y rotación `[rx, ry, rz]` en radianes.
 * - `onRegister`, `onUnregister`, `registerMesh`, `unregisterMesh`: funciones del sistema
 *   de interacción VR para registrar cada botón en el raycaster (detección de mirada/puntero).
 * - `hoveredId`: ID del botón 3D que el usuario está mirando/apuntando en este instante.
 * - `fuseProgress`: número entre `0` y `1` que indica el avance de carga del clic por mirada (gaze fuse).
 */
export function WixarikaVRBookPanel({
  books: initialBooksProp,
  books = DEFAULT_WIXARIKA_BOOKS,
  stationId = null,
  stationName = null,
  initialBookId,
  onSelectBook,
  onClose,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  onRegister,
  onUnregister,
  registerMesh,
  unregisterMesh,
  hoveredId,
  fuseProgress = 0
}) {
  // Estado principal con la lista de libros disponibles en memoria.
  // Se inicializa con la prop recibida o con el catálogo local de respaldo.
  const [loadedBooks, setLoadedBooks] = useState(initialBooksProp || books || DEFAULT_WIXARIKA_BOOKS);

  // Efecto para carga complementaria desde Supabase si está disponible y no nos
  // pasaron una lista fija desde fuera (`initialBooksProp`).
  useEffect(() => {
    // Si el padre nos entrega explícitamente libros, los usamos y evitamos la llamada de red.
    if (initialBooksProp && initialBooksProp.length > 0) {
      setLoadedBooks(initialBooksProp);
      return;
    }

    // `AbortController` es una API estándar del navegador que permite cancelar
    // una petición `fetch` en vuelo si el usuario cierra el panel antes de que responda.
    const abortCtrl = new AbortController();
    // Llamamos al servicio de Supabase pasándole la señal de cancelación.
    fetchRecommendedBooks(abortCtrl.signal).then((remoteBooks) => {
      // Solo reemplazamos el catálogo local si Supabase devolvió al menos un libro válido.
      if (remoteBooks && remoteBooks.length > 0) {
        setLoadedBooks(remoteBooks);
      }
    });

    // Limpieza: si el panel se desmonta o cambia `initialBooksProp`, abortamos la petición pendiente.
    return () => abortCtrl.abort();
  }, [initialBooksProp]);

  // 1. Determinamos la lista fuente asegurando que nunca quede vacía.
  const sourceList = loadedBooks && loadedBooks.length > 0 ? loadedBooks : (books || DEFAULT_WIXARIKA_BOOKS);

  // Filtramos los libros estrictamente según el tema/estación que el usuario esté viendo.
  // Envolvemos el filtro en `useMemo` para que solo se vuelva a calcular cuando cambien
  // `sourceList` o `stationId`, evitando trabajo repetido en cada render.
  const filteredBooks = useMemo(() => {
    // Si no hay estación activa o se pidieron todos ('all'), devolvemos la lista completa.
    if (!stationId || stationId === 'all') return sourceList;
    // Buscamos coincidencias aceptando tanto campos normalizados (`stationId`, `themeId`)
    // como el nombre de columna en español de Supabase (`seccion_id`) o categorías equivalentes.
    const matched = sourceList.filter(
      (b) =>
        b.stationId === stationId ||
        b.themeId === stationId ||
        b.seccion_id === stationId ||
        (stationId === 'deidades' && (b.category === 'Cosmovisión' || b.category === 'Historia Viva' || b.category === 'Arte Tradicional')) ||
        (stationId === 'gastronomia' && b.category === 'Gastronomía') ||
        (stationId === 'fiestas' && (b.category === 'Ceremonias' || b.category === 'Fiestas'))
    );
    // Si el filtro encontró libros, los devolvemos; si no hubo ninguno, mostramos `sourceList`
    // como respaldo para que el visitante nunca vea un panel vacío.
    return matched.length > 0 ? matched : sourceList;
  }, [sourceList, stationId]);

  // Índice del libro que se está mostrando actualmente dentro de `filteredBooks`.
  // Usamos una función de inicialización perezosa (`() => ...`) en `useState`: React solo
  // la ejecuta una sola vez al montar el componente.
  const [currentIndex, setCurrentIndex] = useState(() => {
    // Si nos pidieron abrir un libro específico (`initialBookId`), buscamos su posición.
    if (initialBookId) {
      const idx = filteredBooks.findIndex((b) => b.id === initialBookId);
      // `findIndex` devuelve `-1` cuando no encuentra coincidencias; si sí lo halló, arrancamos ahí.
      if (idx !== -1) return idx;
    }
    // Por defecto empezamos en el primer libro (índice 0).
    return 0;
  });

  // Si el usuario cambia de tema / estación en el museo, reiniciamos el carrusel al primer libro (índice 0)
  // para evitar quedar apuntando a un índice fuera de rango.
  useEffect(() => {
    setCurrentIndex(0);
  }, [stationId]);

  // Cantidad total de libros tras aplicar el filtro actual.
  const totalBooks = filteredBooks.length;
  // Libro activo actualmente, con doble respaldo por seguridad para jamás ser `undefined`.
  const currentBook = filteredBooks[currentIndex] || filteredBooks[0] || DEFAULT_WIXARIKA_BOOKS[0];

  // Manejador del botón "Anterior": navega de forma circular hacia atrás.
  const handlePrev = () => {
    // Truco clásico de aritmética modular: sumamos `totalBooks` antes del `%`
    // para que si `currentIndex` es `0`, `(0 - 1 + N) % N` nos lleve al último libro (`N - 1`).
    const nextIdx = (currentIndex - 1 + totalBooks) % totalBooks;
    setCurrentIndex(nextIdx);
    // Reproducimos el sonido de clic para dar retroalimentación auditiva en VR.
    SoundFX.playClick();
    // Usamos encadenamiento opcional (`?.`) para llamar `onSelectBook` solo si fue proporcionado.
    onSelectBook?.(filteredBooks[nextIdx]);
  };

  // Manejador del botón "Siguiente": avanza de forma circular al siguiente libro.
  const handleNext = () => {
    // Al llegar al último libro, `(N - 1 + 1) % N` vuelve automáticamente a `0`.
    const nextIdx = (currentIndex + 1) % totalBooks;
    setCurrentIndex(nextIdx);
    SoundFX.playClick();
    onSelectBook?.(filteredBooks[nextIdx]);
  };

  // Manejador para cerrar el panel: suena clic y avisa al padre mediante `onClose`.
  const handleClose = () => {
    SoundFX.playClick();
    onClose?.();
  };

  // Normalización defensiva de campos de texto:
  // Como los datos pueden venir del catálogo local (inglés: `title`, `author`, `code`)
  // o de la base de datos Supabase (español: `titulo`, `autor`, `codigo`, `isbn`),
  // probamos en orden y ofrecemos un texto seguro por defecto si faltara alguno.
  const bookTitle = currentBook?.title || currentBook?.titulo || 'Libro sin título';
  const bookAuthor = currentBook?.author || currentBook?.autor || 'Autor no especificado';
  const bookCode = currentBook?.code || currentBook?.callNumber || currentBook?.codigo || currentBook?.isbn || 'SEC-VR-01';

  // Construcción del subtítulo del panel usando operadores ternarios encadenados:
  // 1) Si tenemos `stationName`, mostramos "Tema: <estación>".
  // 2) Si no, pero el libro tiene `category`, mostramos "Tema: <categoría>".
  // 3) En último caso, mostramos el nombre de la biblioteca.
  const themeSubtitle = stationName
    ? `Tema: ${stationName}`
    : currentBook?.category
    ? `Tema: ${currentBook.category}`
    : 'Biblioteca Pública Solón Argüello';

  // Booleano que indica si conviene mostrar la barra de botones Anterior / Siguiente.
  const hasMultipleBooks = totalBooks > 1;

  // Verificación condicional: comprobamos con `Boolean(...)` y `.trim()` si el libro
  // tiene una URL de portada real (no vacía ni solo espacios) para reservarle espacio en el layout.
  const hasCover = Boolean(currentBook?.portadaUrl && currentBook.portadaUrl.trim() !== '');

  // Paleta estricta de 2 colores para máxima legibilidad en gafas VR (estilo Cantera):
  // - `color1`: carbón muy oscuro (`#1c1917`) para títulos y datos clave.
  // - `color2`: ámbar/café oscuro (`#78350f`) para el autor y acentos secundarios.
  const color1 = '#1c1917';
  const color2 = '#78350f';

  // Renderizado del panel flotante 3D completo.
  return (
    // `<WixarikaVRFloatingPanel>` dibuja el contenedor estilo cantera.
    // Fíjate en `width={hasCover ? 3.30 : 2.85}`: si hay portada ampliamos el panel
    // de 2.85 m a 3.30 m para que la imagen y los textos respiren cómodamente.
    <WixarikaVRFloatingPanel
      title="LIBROS DE LA BIBLIOTECA"
      subtitle={themeSubtitle}
      width={hasCover ? 3.30 : 2.85}
      height={1.90}
      position={position}
      rotation={rotation}
      variant="cantera"
      onClose={handleClose}
      onRegister={onRegister}
      onUnregister={onUnregister}
      registerMesh={registerMesh}
      unregisterMesh={unregisterMesh}
      hoveredId={hoveredId}
      fuseProgress={fuseProgress}
    >
      {/* 1. Barra de Navegación (Renderizado condicional con `&&`: solo aparece si hay más de 1 libro para el tema activo).
          Ubicada en la parte superior interna del panel (`y = 0.44`, adelantada en `z = 0.01`). */}
      {hasMultipleBooks && (
        <group position={[0, 0.44, 0.01]}>
          {/* Botón izquierdo "Anterior" en `x = -0.95`.
              Recibe todas las props del sistema de raycaster VR (`onRegister`, `hoveredId`, `fuseProgress`, etc.)
              y desactiva los diamantes decorativos (`showDiamonds={false}`) para mantenerlo compacto. */}
          <WixarikaVRButton
            id="btn-book-prev"
            label="Anterior"
            iconName="chevron-left"
            variant="cantera"
            width={0.68}
            height={0.17}
            position={[-0.95, 0, 0]}
            onClick={handlePrev}
            onRegister={onRegister}
            onUnregister={onUnregister}
            registerMesh={registerMesh}
            unregisterMesh={unregisterMesh}
            hoveredId={hoveredId}
            fuseProgress={fuseProgress}
            showDiamonds={false}
          />

          {/* Indicador central de posición del libro (por ejemplo: "Libro 1 de 2"). */}
          <group position={[0, 0, 0]}>
            {/* Placa de fondo color crema ligeramente semitransparente detrás del contador. */}
            <mesh position={[0, 0, -0.001]}>
              <planeGeometry args={[1.05, 0.15]} />
              <meshBasicMaterial color="#f3ebd6" transparent opacity={0.95} />
            </mesh>
            {/* Sumamos `+ 1` a `currentIndex` porque los arreglos en JS empiezan en 0, pero los humanos contamos desde 1. */}
            <Text
              position={[0, 0, 0.002]}
              fontSize={0.076}
              color={color1}
              anchorX="center"
              anchorY="middle"
            >
              {`Libro ${currentIndex + 1} de ${totalBooks}`}
            </Text>
          </group>

          {/* Botón derecho "Siguiente" en `x = +0.95`, simétrico respecto al botón Anterior. */}
          <WixarikaVRButton
            id="btn-book-next"
            label="Siguiente"
            iconName="chevron-right"
            variant="cantera"
            width={0.68}
            height={0.17}
            position={[0.95, 0, 0]}
            onClick={handleNext}
            onRegister={onRegister}
            onUnregister={onUnregister}
            registerMesh={registerMesh}
            unregisterMesh={unregisterMesh}
            hoveredId={hoveredId}
            fuseProgress={fuseProgress}
            showDiamonds={false}
          />
        </group>
      )}

      {/* 2. Área principal del Libro: Portada opcional + Título, Autor y Código en tipografías ampliadas.
          Nota el posicionamiento dinámico del `<group>`:
          - En X: si `hasCover` es verdadero, desplazamos los textos `+0.38 m` a la derecha para dejar sitio a la portada.
          - En Y: si hay barra superior (`hasMultipleBooks`), bajamos un poco a `-0.05 m`; si no, centramos en `+0.05 m`. */}
      {currentBook && (
        <group position={[hasCover ? 0.38 : 0, hasMultipleBooks ? -0.05 : 0.05, 0.01]}>
          {/* Si el libro tiene portada válida, montamos `BookCoverMesh` a la izquierda (`x = -1.10`). */}
          {hasCover && (
            <BookCoverMesh
              url={currentBook.portadaUrl}
              width={0.62}
              height={0.88}
              position={[-1.10, 0, 0]}
            />
          )}

          {/* TÍTULO DEL LIBRO (Grande, nítido, alto contraste - Color 1).
              `anchorY="top"` hace que si el título ocupa 2 líneas, crezca hacia abajo sin tapar lo de arriba.
              `maxWidth` ajusta el ancho máximo de salto de línea según si la portada ocupa espacio a la izquierda. */}
          <Text
            position={[0, 0.22, 0.005]}
            fontSize={0.096}
            color={color1}
            anchorX="center"
            anchorY="top"
            maxWidth={hasCover ? 1.75 : 2.45}
            textAlign="center"
            lineHeight={1.20}
          >
            {bookTitle}
          </Text>

          {/* AUTOR DEL LIBRO (Color 2: ámbar oscuro para diferenciarlo visualmente del título). */}
          <Text
            position={[0, 0.02, 0.005]}
            fontSize={0.082}
            color={color2}
            anchorX="center"
            anchorY="top"
            maxWidth={hasCover ? 1.75 : 2.45}
            textAlign="center"
          >
            {`Autor: ${bookAuthor}`}
          </Text>

          {/* CÓDIGO DE LIBRO (Cota o ISBN para solicitarlo en la biblioteca física - Color 1).
              Lo destacamos dentro de una pastilla con doble fondo: placa crema adelante y borde ámbar atrás. */}
          <group position={[0, -0.19, 0.005]}>
            {/* Fondo interior crema (`z = -0.001`). */}
            <mesh position={[0, 0, -0.001]}>
              <planeGeometry args={[1.65, 0.17]} />
              <meshBasicMaterial color="#f3ebd6" transparent opacity={0.95} />
            </mesh>
            {/* Borde exterior ámbar ligeramente más grande (`1.70 x 0.20`) y 1 mm más atrás (`z = -0.002`). */}
            <mesh position={[0, 0, -0.002]}>
              <planeGeometry args={[1.70, 0.20]} />
              <meshBasicMaterial color="#d97706" transparent opacity={0.8} />
            </mesh>
            {/* Texto del código con `letterSpacing={0.04}` para que los números y guiones se lean fácilmente. */}
            <Text
              position={[0, 0, 0.002]}
              fontSize={0.080}
              color={color1}
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.04}
            >
              {`Código: ${bookCode}`}
            </Text>
          </group>
        </group>
      )}

      {/* 3. Botón inferior amplio para Cerrar y Volver a la Sala (`y = -0.68`).
          Pensado para que adultos mayores y cualquier visitante encuentren siempre una salida clara y grande. */}
      <group position={[0, -0.68, 0.01]}>
        <WixarikaVRButton
          id="btn-book-close-bottom"
          label="Volver a la Sala"
          iconName="arrow-left"
          variant="cantera"
          width={1.65}
          height={0.22}
          position={[0, 0, 0]}
          onClick={handleClose}
          onRegister={onRegister}
          onUnregister={onUnregister}
          registerMesh={registerMesh}
          unregisterMesh={unregisterMesh}
          hoveredId={hoveredId}
          fuseProgress={fuseProgress}
        />
      </group>
    </WixarikaVRFloatingPanel>
  );
}

// Exportación por defecto para permitir importarlo tanto con `{ WixarikaVRBookPanel }` como por default.
export default WixarikaVRBookPanel;
