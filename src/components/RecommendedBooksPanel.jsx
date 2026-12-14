/**
 * ============================================================================
 * 🎥 EPISODIO TUTORIAL: Panel Lateral de Libros Recomendados (RecommendedBooksPanel.jsx)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a un nuevo episodio de cómo está construido BiblioVR /
 * Museo Virtual Wixárika!
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * ----------------------------------------------------------------------------
 * Cuando un visitante (como un estudiante o un adulto mayor) recorre el museo
 * 3D de la Biblioteca Pública Solón Argüello, este archivo dibuja un panel
 * lateral deslizable (estilo "cajón" o *drawer* a la derecha de la pantalla)
 * que le recomienda libros reales relacionados con la sala o pieza cultural
 * que está viendo en ese momento.
 *
 * Desde este mismo panel, el visitante puede:
 *   1. Filtrar libros según el pabellón cultural (Deidades, Gastronomía, Fiestas
 *      o Todos).
 *   2. Buscar libros en tiempo real por título, autor o cultura.
 *   3. Ver una muestra visual de platillos sagrados cuando está en la sala de
 *      Gastronomía.
 *   4. Activar un "Modo Vista Previa de Maqueta" para probar el diseño con
 *      libros de ejemplo.
 *   5. "Apartar" los libros que le gusten para pedirlos en físico al salir en el
 *      mostrador de la biblioteca, y abrir su Ficha de Salida.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER EN ESTE ARCHIVO:
 * ----------------------------------------------------------------------------
 * 1. React básico e intermedio:
 *    - Componentes funcionales y desestructuración de `props` con valores por
 *      defecto (para que el componente no falle si alguien olvida pasar un prop).
 *    - `useState` (incluyendo inicialización perezosa con función `() => ...`).
 *    - `useEffect` para cargar datos asíncronos, suscribirse a cambios en tiempo
 *      real y limpiar suscripciones al desmontar el componente (evitando fugas
 *      de memoria).
 *    - `useMemo` para memorizar cálculos costosos (como filtrar listas) y solo
 *      recalcularlos cuando cambian sus dependencias.
 * 2. Patrón Observador / Suscripción (Pub-Sub):
 *    - Cómo este componente "escucha" cambios tanto del inventario de Supabase
 *      (`subscribeInventory`) como del carrito de apartado (`subscribeRequestedBooks`).
 * 3. JSX, Tailwind CSS y Accesibilidad (a11y):
 *    - Renderizado condicional (`&&` y operador ternario `? :`), renderizado de
 *      listas con `.map()` y `key`, clases dinámicas con template strings,
 *      animación de panel deslizable (`translate-x-0` / `translate-x-full`),
 *      y atributos accesibles (`aria-label`, `role="switch"`, `aria-checked`).
 * 4. Programación defensiva en JavaScript:
 *    - Encadenamiento opcional (`activeStation?.id`), verificación de arreglos
 *      (`Array.isArray`), bandera `isMounted` contra race conditions, y datos de
 *      respaldo (*fallback*) si la base de datos aún no responde.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * ----------------------------------------------------------------------------
 * - Es renderizado (montado) por:
 *   • `src/App.jsx` -> le pasa si el panel está abierto (`isOpen`), la estación
 *     3D activa (`activeStation`), todas las estaciones (`allStations`) y los
 *     callbacks para cerrar, elegir estación o abrir el modal de Ficha de Salida.
 * - Consume servicios de:
 *   • `src/services/inventoryService.js` -> obtiene los libros reales desde
 *     Supabase (`public.libros`) o respaldo local y notifica cambios.
 *   • `src/services/counterCheckoutService.js` -> gestiona la lista temporal de
 *     libros apartados para el mostrador (que luego muestra `CounterCheckoutModal.jsx`).
 * - Usa iconos de `lucide-react` para que la interfaz sea visual e intuitiva.
 * ============================================================================
 */

// ============================================================================
// SECCIÓN 1: IMPORTACIONES (Herramientas, servicios e iconos)
// ============================================================================

// Importamos React y tres de sus "Hooks" más importantes:
// - `useState`: permite guardar estado interno que, al cambiar, vuelve a dibujar la UI.
// - `useMemo`: memoriza (guarda en caché) el resultado de un cálculo para no repetirlo
//   en cada renderizado si los datos de entrada no cambiaron.
// - `useEffect`: ejecuta efectos secundarios (pedir datos, suscribirse a eventos)
//   después de que el componente aparece en pantalla.
import React, { useState, useMemo, useEffect } from 'react';

// Importamos funciones del servicio de inventario de la biblioteca:
// - `getInventoryBooks`: función asíncrona que devuelve una Promesa con los libros
//   actuales (de Supabase o respaldo local).
// - `subscribeInventory`: nos permite registrar una función que se ejecutará cada vez
//   que el inventario se actualice (por ejemplo, si el bibliotecario edita un libro).
import {
  getInventoryBooks,
  subscribeInventory
} from '../services/inventoryService';

// Importamos funciones del servicio de "apartado en mostrador" (el carrito de la visita):
// - `addRequestedBook`: agrega un libro a la lista de apartados.
// - `removeRequestedBook`: quita un libro de la lista usando su `id`.
// - `isBookRequested`: devuelve `true` o `false` según si un libro ya está apartado.
// - `getRequestedBooks`: lee la lista actual de libros apartados.
// - `subscribeRequestedBooks`: nos avisa en tiempo real cada vez que la lista cambia.
import {
  addRequestedBook,
  removeRequestedBook,
  isBookRequested,
  getRequestedBooks,
  subscribeRequestedBooks
} from '../services/counterCheckoutService';

// Importamos los iconos vectoriales (SVG) desde la librería `lucide-react`.
// Cada icono es un componente de React al que podemos pasarle `size` y `className`:
// - BookOpen: libro abierto (cabecera del panel)
// - Sparkles: destellos (indicador de datos simulados / vista previa)
// - X: tache (botón cerrar panel)
// - Search: lupa (barra de búsqueda)
// - CheckCircle2: palomita en círculo (libros apartados)
// - Bookmark: separador de libro (icono reservado para marcado/catálogo)
// - Layers: capas (selector de elemento cultural / pabellón)
// - ChevronRight: flecha derecha (botón apartar libro)
// - Info: icono de información (tarjeta de estado del Sprint)
// - Library: biblioteca (ilustración del estado vacío)
// - Eye: ojo (insignia "Enfocado en 3D")
// - SlidersHorizontal: controles deslizantes (modo vista previa)
// - Bell: campana (opción de abrir automáticamente al enfocar)
// - Utensils: cubiertos (sección de alimentos sagrados en Gastronomía)
import {
  BookOpen,
  Sparkles,
  X,
  Search,
  CheckCircle2,
  Bookmark,
  Layers,
  ChevronRight,
  Info,
  Library,
  Eye,
  SlidersHorizontal,
  Bell,
  Utensils
} from 'lucide-react';

// ============================================================================
// SECCIÓN 2: DATOS DE RESPALDO / MAQUETA Y PREVISUALIZACIÓN CULTURAL
// ============================================================================
// Definimos dos arreglos constantes fuera del componente. Al declararlos fuera
// de `RecommendedBooksPanel`, JavaScript los crea una sola vez al cargar el
// módulo (y no los recrea en memoria cada vez que React vuelve a renderizar).

/**
 * Libros del fondo oficial de la Biblioteca Solón Argüello
 */
// `MOCK_RECOMMENDED_BOOKS` sirve como catálogo de respaldo (*fallback*) y también
// como conjunto de prueba cuando el usuario activa el "Modo Vista Previa de Maqueta".
// Cada objeto representa un libro con sus metadatos bibliográficos:
// - id: identificador único interno para React (`key`) y el servicio de apartado.
// - stationId: pabellón 3D con el que se relaciona ('deidades', 'fiestas', etc.).
// - titulo, autor, editorial, anio: ficha bibliográfica principal.
// - isbn / codigo: identificador internacional y código de clasificación.
// - stock / disponible: cuántas copias físicas hay en la biblioteca.
// - cultura / seccion: pueblo originario y sala física donde se ubica.
// - portadaUrl: ruta relativa a la carpeta `public/` para mostrar la imagen.
// - descripcionCorta: resumen breve (también usado por el filtro de palabras clave).
const MOCK_RECOMMENDED_BOOKS = [
  // Libro de ejemplo 1: vinculado al pabellón de deidades y tradición oral wixárika.
  {
    id: 'relatos-huicholes',
    stationId: 'deidades',
    titulo: 'Relatos Huicholes',
    autor: 'Lucila Mondragón, Jacqueline Tello y Argelia Valdez (Compiladoras)',
    editorial: 'Consejo Nacional para la Cultura y las Artes (CONACULTA)',
    anio: 1996,
    isbn: '968-29-8518-8',
    codigo: '968-29-8518-8',
    stock: 4,
    disponible: true,
    cultura: 'Wixárika',
    seccion: 'Sala de Culturas Vivas & VR (SEC-VR-01)',
    portadaUrl: '/portadas/portada_relatos_huicholes.jpg',
    descripcionCorta: 'Recopilación bilingüe de la tradición oral, mitos del origen del sol y la luna, el fuego de Tatewari y el maíz sagrado.'
  },
  // Libro de ejemplo 2: vinculado al pabellón de fiestas y cultura contemporánea.
  {
    id: 'cultura-wixarika-desafios',
    stationId: 'fiestas',
    titulo: 'La cultura wixárika ante los desafíos del mundo actual',
    autor: 'Sarah Corona Berkin & Rozenn Le Mûr (Coordinadoras)',
    editorial: 'Consejo Nacional para la Cultura y las Artes (CONACULTA)',
    anio: 2015,
    isbn: '978-607-8423-62-0',
    codigo: '978-607-8423-62-0',
    stock: 3,
    disponible: true,
    cultura: 'Wixárika',
    seccion: 'Sala de Culturas Vivas & VR (SEC-VR-01)',
    portadaUrl: '/portadas/portada_cultura_wixarika_desafios.jpg',
    descripcionCorta: 'Análisis antropológico sobre la identidad, comunicación intercultural y negociación del pueblo wixárika frente a la sociedad contemporánea.'
  }
];

// `GASTRONOMY_DISHES_PREVIEW` se exporta (`export const`) para poder reutilizarlo
// o probarlo desde otros módulos. Contiene 4 tarjetas visuales de alimentos y bebidas
// sagradas de Nayarit que se muestran arriba de los libros cuando el visitante
// selecciona o enfoca la sala de Gastronomía (`gastronomia`).
// Estructura de cada platillo:
// - id: clave única para el `.map()` de React.
// - title: nombre en español del platillo.
// - nativeName: nombre tradicional / ceremonial en lengua originaria o denominación local.
// - image: ruta de la fotografía dentro de `public/gastronomia/`.
// - desc: explicación corta sobre su preparación y significado cultural.
export const GASTRONOMY_DISHES_PREVIEW = [
  // Platillo 1: Tortillas ceremoniales de maíz criollo azul.
  {
    id: 'gastro-tortillas',
    title: 'Tortillas de Maíz Criollo',
    nativeName: '«Mewi» · Tortillas Ceremoniales',
    image: '/gastronomia/gastro_tortillas.png',
    desc: 'Maíz criollo azul nixtamalizado y cocido a mano sobre comal de barro.'
  },
  // Platillo 2: Tamales envueltos en hoja seca de maíz (totomoxtle).
  {
    id: 'gastro-tamales',
    title: 'Tamales de Totomoxtle',
    nativeName: '«Tamales Tradicionales» de Maíz',
    image: '/gastronomia/gastro_tamales.jpg',
    desc: 'Cocción al vapor en hoja de totomoxtle, ofrenda a deidades y ancestros.'
  },
  // Platillo 3: Bebida sagrada de maíz (atole y tejuino).
  {
    id: 'gastro-atole',
    title: 'Atole de Maíz y Tejuino',
    nativeName: '«Nawá» · Bebida Ceremonial Sagrada',
    image: '/gastronomia/gastro_atole.jpg',
    desc: 'Bebida sagrada tradicional servida en jícaras artesanales de barro.'
  },
  // Platillo 4: Maíz tostado y pinole usados en la peregrinación a Wirikuta.
  {
    id: 'gastro-tostado',
    title: 'Maíz Tostado y Pinole',
    nativeName: '«Haute» · Bastimento del Caminante',
    image: '/gastronomia/gastro_maiz_tostado.jpg',
    desc: 'Mazorcas criollas de diversos colores para la travesía sagrada a Wirikuta.'
  }
];

// ============================================================================
// SECCIÓN 3: COMPONENTE PRINCIPAL `RecommendedBooksPanel`
// ============================================================================

/**
 * Panel Lateral Interactivo de Libros Recomendados en la Escena
 * Sprint 3 - Responsable: Luis Carlos Durán Ocampo
 *
 * Características solicitadas:
 * - Aparece al estar visualizando un elemento cultural o como opción adicional para ver.
 * - Listo para implementar: gestiona estado vacío cuando aún no hay libros cargados.
 * - Conmutador de vista previa de demostración para verificar el formato de las tarjetas.
 * - Filtro dinámico según la estación enfocada en la escena 3D.
 * - Consulta automática a la tabla 'libros' de Supabase con fallback seguro.
 */
// Declaramos y exportamos el componente funcional `RecommendedBooksPanel`.
// Usamos desestructuración de `props` directamente en los parámetros con valores
// por defecto (`= null`, `= []`, `= () => {}`) para evitar errores si algún padre
// no envía una prop opcional:
// - `isOpen`: booleano que indica si el cajón lateral está visible (true) u oculto (false).
// - `onClose`: función callback del padre (`App.jsx`) para cerrar el panel.
// - `activeStation`: objeto de la estación/pabellón enfocado actualmente en la escena 3D (o `null`).
// - `allStations`: arreglo con todas las estaciones culturales disponibles para generar botones de filtro.
// - `onSelectStation`: callback para avisar al padre cuando el usuario elige una estación desde este panel.
// - `autoOpenOnFocus`: booleano que indica si el panel debe abrirse solo al mirar/enfocar un objeto 3D.
// - `onToggleAutoOpen`: callback que actualiza la preferencia de auto-apertura en `App.jsx`.
// - `onOpenCheckout`: callback que abre el modal de Ficha de Salida para mostrador (`CounterCheckoutModal`).
export function RecommendedBooksPanel({
  isOpen,
  onClose,
  activeStation = null,
  allStations = [],
  onSelectStation = () => {},
  autoOpenOnFocus = true,
  onToggleAutoOpen = () => {},
  onOpenCheckout = () => {}
}) {
  // --------------------------------------------------------------------------
  // 3.1 ESTADOS LOCALES CON `useState`
  // --------------------------------------------------------------------------
  // En React, `useState(valorInicial)` devuelve un par `[valorActual, funcionParaCambiarlo]`.
  // Cuando llamamos a la función `set...`, React programa un nuevo renderizado con el dato actualizado.

  // Guarda los libros reales que llegan del servicio de inventario (Supabase o localStorage).
  // Inicia como arreglo vacío `[]` mientras carga la consulta asíncrona.
  const [inventoryBooks, setInventoryBooks] = useState([]);

  // Controla el interruptor de "Modo Vista Previa de Maqueta".
  // Si es `true`, forzamos a mostrar `MOCK_RECOMMENDED_BOOKS` para probar el diseño visual.
  const [showDemoPreview, setShowDemoPreview] = useState(false);

  // Almacena el texto que el visitante escribe en el buscador (input controlado).
  const [searchQuery, setSearchQuery] = useState('');

  // Guarda el filtro de pabellón elegido manualmente por el usuario mediante las píldoras.
  // Por defecto es `'all'` (mostrar libros de todas las salas).
  const [selectedStationFilter, setSelectedStationFilter] = useState('all');

  // Almacena la lista de libros apartados para el mostrador en la sesión actual.
  // Fíjate en el truco pro de React: pasamos una función `() => getRequestedBooks()`
  // en lugar de llamar `getRequestedBooks()` directamente. Esto se llama
  // "inicialización perezosa" (lazy initializer) y hace que `getRequestedBooks()`
  // solo se ejecute UNA VEZ al montar el componente, y no en cada re-render.
  const [requestedList, setRequestedList] = useState(() => getRequestedBooks());

  // --------------------------------------------------------------------------
  // 3.2 EFECTOS SECUNDARIOS (`useEffect`) — SUSCRIPCIONES EN TIEMPO REAL
  // --------------------------------------------------------------------------

  // EFECTO 1: Suscripción a la lista de libros apartados para mostrador.
  // El arreglo de dependencias vacío `[]` al final indica: "ejecuta esto solo
  // una vez cuando el componente se monta en pantalla".
  useEffect(() => {
    // Nos suscribimos a `counterCheckoutService`. Cada vez que un libro se aparta,
    // se quita o se vacía la ficha en cualquier parte de la app, se ejecuta este callback
    // y actualiza `requestedList` para refrescar botones y el banner superior.
    const unsub = subscribeRequestedBooks((list) => {
      setRequestedList(list);
    });
    // Función de limpieza (*cleanup*): React la ejecuta automáticamente cuando este
    // componente se desmonta, cancelando la suscripción para evitar fugas de memoria.
    return () => unsub();
  }, []);

  // EFECTO 2: Consulta reactiva al inventario de libros (Supabase + fallback)
  // También corre una sola vez al montar (`[]`), pero maneja tanto la carga inicial
  // asíncrona como actualizaciones futuras en vivo.
  useEffect(() => {
    // Bandera de seguridad `isMounted`: como `getInventoryBooks()` es asíncrono
    // (tarda milisegundos en responder desde Supabase), podría terminar después de
    // que el usuario cierre o desmonte el componente. Con esta bandera evitamos
    // llamar `setInventoryBooks` sobre un componente que ya no existe.
    let isMounted = true;

    // Solicitamos el inventario inicial. `.then(...)` se ejecuta cuando la Promesa se resuelve.
    getInventoryBooks().then((books) => {
      // Validamos 3 cosas antes de actualizar el estado:
      // 1) El componente sigue montado (`isMounted`),
      // 2) Lo recibido es realmente un arreglo (`Array.isArray(books)`),
      // 3) Tiene al menos un libro (`books.length > 0`).
      if (isMounted && Array.isArray(books) && books.length > 0) {
        setInventoryBooks(books);
      }
    });

    // Además de la carga inicial, nos suscribimos al inventario por si el bibliotecario
    // agrega, edita o borra libros mientras la app está abierta.
    const unsub = subscribeInventory((books) => {
      if (isMounted && Array.isArray(books) && books.length > 0) {
        setInventoryBooks(books);
      }
    });

    // Limpieza al desmontar: marcamos `isMounted = false` y cancelamos la suscripción.
    return () => {
      isMounted = false;
      unsub();
    };
  }, []);

  // --------------------------------------------------------------------------
  // 3.3 DATOS DERIVADOS MEMORIZADOS CON `useMemo`
  // --------------------------------------------------------------------------

  // Fuente de libros: inventario sincronizado con Supabase o maqueta base.
  // `useMemo` guarda el resultado y solo vuelve a evaluar esta lógica si cambia
  // `showDemoPreview` o `inventoryBooks`.
  const rawBooks = useMemo(() => {
    // Prioridad 1: si el usuario encendió el modo maqueta, siempre usamos los libros de ejemplo.
    if (showDemoPreview) return MOCK_RECOMMENDED_BOOKS;
    // Prioridad 2: si ya cargaron libros reales del inventario, usamos esos.
    if (inventoryBooks && inventoryBooks.length > 0) return inventoryBooks;
    // Prioridad 3 (respaldo seguro): si el inventario todavía no llega o viene vacío,
    // mostramos los libros oficiales base para que la experiencia no quede rota.
    return MOCK_RECOMMENDED_BOOKS;
  }, [showDemoPreview, inventoryBooks]);

  // Filtrar según el tema enfocado en la escena 3D, el pabellón elegido o el texto de búsqueda.
  // Gracias a `useMemo`, no filtramos toda la lista en cada render irrelevante; solo cuando
  // cambia la fuente de libros, la estación activa, el filtro de píldora o la búsqueda.
  const filteredBooks = useMemo(() => {
    // Determinamos qué estación debemos usar como filtro objetivo:
    // - Si hay una estación enfocada en el museo 3D (`activeStation?.id`), esa manda.
    //   (`?.` es encadenamiento opcional: si `activeStation` es `null`, devuelve `undefined` sin lanzar error).
    // - Si no, usamos el filtro manual (`selectedStationFilter`) siempre que no sea `'all'`.
    // - Si ambos están vacíos o en `'all'`, queda `null` (sin filtro por estación).
    const targetStationId = activeStation?.id || (selectedStationFilter !== 'all' ? selectedStationFilter : null);

    // Creamos un nuevo arreglo `matches` conservando solo los libros que cumplan las condiciones.
    const matches = rawBooks.filter((book) => {
      // PASO A: Coincidencia con el cuadro de búsqueda de texto.
      // Si `searchQuery` está vacío (`!searchQuery`), pasa automáticamente (`true`).
      // Si el usuario escribió algo, comparamos todo en minúsculas (`.toLowerCase()`)
      // contra el título, el autor o la cultura del libro para que no importe si escribió
      // en MAYÚSCULAS o minúsculas.
      const matchQuery =
        !searchQuery ||
        (book.titulo && book.titulo.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (book.autor && book.autor.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (book.cultura && book.cultura.toLowerCase().includes(searchQuery.toLowerCase()));

      // Si no coincide con la búsqueda escrita, descartamos este libro de inmediato.
      if (!matchQuery) return false;

      // PASO B: Coincidencia con la estación/pabellón cultural.
      // Si no hay ninguna estación seleccionada (`!targetStationId`), mostramos el libro.
      if (!targetStationId) return true;

      // Preparamos una cadena unificada en minúsculas con título + sinopsis/descripción
      // para detectar relevancia temática aunque el libro en Supabase no tenga `stationId` explícito.
      const titleLower = (book.titulo || '').toLowerCase();
      const synopsisLower = (book.sinopsis || book.descripcionCorta || '').toLowerCase();
      const text = `${titleLower} ${synopsisLower}`;

      // Reglas de coincidencia para el pabellón "Deidades" (cosmovisión y elementos sagrados wixárikas).
      if (targetStationId === 'deidades') {
        return (
          book.stationId === 'deidades' ||
          text.includes('fuego') ||
          text.includes('mara\'akame') ||
          text.includes('tatewari') ||
          text.includes('venado') ||
          text.includes('wirikuta') ||
          text.includes('cosmovisión') ||
          text.includes('chaquira') ||
          text.includes('sagrado')
        );
      }

      // Reglas de coincidencia para el pabellón "Gastronomía" (cocina tradicional, maíz y etnobotánica).
      if (targetStationId === 'gastronomia') {
        return (
          book.stationId === 'gastronomia' ||
          text.includes('sabor') ||
          text.includes('cocina') ||
          text.includes('etnobotánica') ||
          text.includes('maíz') ||
          text.includes('alimento') ||
          text.includes('gastronom')
        );
      }

      // Reglas de coincidencia para el pabellón "Fiestas" (ritos, ceremonias, danzas y música).
      if (targetStationId === 'fiestas') {
        return (
          book.stationId === 'fiestas' ||
          text.includes('fiesta') ||
          text.includes('rito') ||
          text.includes('ceremonia') ||
          text.includes('danza') ||
          text.includes('mitote') ||
          text.includes('judea') ||
          text.includes('tambor')
        );
      }

      // Si aparece cualquier otra estación futura no contemplada arriba, dejamos pasar el libro.
      return true;
    });

    // Si el filtro específico por estación no arroja libros pero el catálogo sí tiene, mostrar el acervo completo
    // (solo cuando el usuario NO escribió una búsqueda manual, porque si buscó algo inexistente sí conviene mostrar 0 resultados).
    if (matches.length === 0 && !searchQuery) {
      return rawBooks;
    }

    // Devolvemos la lista final de libros filtrados.
    return matches;
  }, [rawBooks, activeStation, selectedStationFilter, searchQuery]);

  // --------------------------------------------------------------------------
  // 3.4 MANEJADOR DE EVENTOS (INTERACCIÓN DE APARTADO)
  // --------------------------------------------------------------------------
  // Función que se ejecuta al hacer clic en el botón "Apartar para Mostrador" de una tarjeta.
  // Funciona como un interruptor (*toggle*): si el libro ya estaba apartado, lo quita;
  // si no estaba apartado, lo agrega. El servicio notificará automáticamente a nuestro
  // `useEffect` para actualizar `requestedList` y redibujar el botón.
  const handleToggleRequestBook = (book) => {
    if (isBookRequested(book.id)) {
      removeRequestedBook(book.id);
    } else {
      addRequestedBook(book);
    }
  };

  // --------------------------------------------------------------------------
  // 3.5 RENDERIZADO DE LA INTERFAZ (JSX)
  // --------------------------------------------------------------------------
  // Todo lo que devolvemos dentro de `return (...)` es JSX: una sintaxis parecida
  // a HTML que React transforma en elementos reales del navegador (DOM).
  // Usamos `<aside>` (etiqueta semántica HTML5 para paneles laterales complementarios):
  // - `aria-label`: etiqueta invisible para lectores de pantalla (accesibilidad).
  // - Clases Tailwind:
  //   * `fixed top-0 right-0 z-50 h-full`: pegado a la derecha, cubriendo toda la altura y por encima de la escena 3D (`z-50`).
  //   * `w-full sm:w-[420px] lg:w-[460px]`: ancho completo en móvil y ancho fijo cómodo en pantallas medianas/grandes.
  //   * `bg-[#0B1A30]/95 backdrop-blur-xl`: fondo azul marino institucional semitransparente con efecto vidrio esmerilado.
  //   * `transition-transform duration-300 ease-in-out`: animación suave de 300ms al abrir/cerrar.
  //   * Expresión ternaria con `isOpen`: si está abierto usa `translate-x-0` (visible en su sitio);
  //     si está cerrado usa `translate-x-full` (deslizado fuera de pantalla a la derecha) y
  //     `pointer-events-none` para que no bloquee los clics sobre la escena 3D.
  return (
    <aside
      aria-label="Panel lateral de Libros Recomendados"
      className={`fixed top-0 right-0 z-50 h-full w-full sm:w-[420px] lg:w-[460px] bg-[#0B1A30]/95 backdrop-blur-xl border-l border-slate-700/80 shadow-2xl transition-transform duration-300 ease-in-out flex flex-col text-slate-100 ${
        isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
      }`}
    >
      {/* ==================================================================== */}
      {/* 1. CABECERA DEL PANEL (Título, estación actual y botón de cerrar)    */}
      {/* ==================================================================== */}
      <div className="p-4 sm:p-5 border-b border-slate-800 bg-[#0B1A30]/90 flex items-start justify-between gap-3">
        {/* Bloque izquierdo: icono de libro + título + subtítulo dinámico */}
        <div className="flex items-center gap-3">
          {/* Contenedor decorativo dorado (#E5A00D) para el icono principal */}
          <div className="p-2.5 rounded-xl bg-[#E5A00D]/15 border border-[#E5A00D]/40 text-[#E5A00D]">
            <BookOpen size={20} />
          </div>
          <div>
            {/* Fila con el título del panel y la etiqueta identificadora del Sprint */}
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white tracking-wide">
                Libros Recomendados
              </h3>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#E5A00D] text-slate-950 uppercase tracking-wider">
                Sprint 3
              </span>
            </div>
            {/* Subtítulo condicional con operador ternario (`condicion ? si : no`):
                Si el usuario tiene una estación enfocada en 3D (`activeStation`), mostramos
                su nombre resaltado en ámbar; si no, mostramos una descripción general. */}
            <p className="text-xs text-slate-400 mt-0.5">
              {activeStation ? (
                <span>
                  Elemento en escena: <strong className="text-amber-300">{activeStation.name}</strong>
                </span>
              ) : (
                'Catálogo bibliográfico vinculado al recorrido virtual'
              )}
            </p>
          </div>
        </div>

        {/* Botón Cerrar: al hacer clic invoca `onClose` (recibido por prop desde App.jsx) */}
        <button
          onClick={onClose}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
          title="Cerrar panel lateral"
          aria-label="Cerrar panel lateral"
        >
          <X size={18} />
        </button>
      </div>

      {/* ==================================================================== */}
      {/* 2. BARRA DE ESTADO DE ELEMENTO CULTURAL / SELECTOR DE PABELLÓN       */}
      {/* ==================================================================== */}
      <div className="px-4 py-3 bg-slate-900/60 border-b border-slate-800/80 space-y-2">
        {/* Encabezado de la barra de filtros + insignia verde si hay foco activo en 3D */}
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400 font-medium flex items-center gap-1.5">
            <Layers size={13} className="text-[#E5A00D]" />
            <span>Filtrar por elemento cultural:</span>
          </span>
          {/* Renderizado condicional con `&&`: en JSX, `condicion && (<Elemento />)`
              solo dibuja el elemento cuando `condicion` es verdadera (`activeStation` existe). */}
          {activeStation && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-950/70 text-emerald-400 border border-emerald-800/60">
              <Eye size={11} />
              <span>Enfocado en 3D</span>
            </span>
          )}
        </div>

        {/* Píldoras horizontales deslizables (`overflow-x-auto`) para filtrar por pabellón */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
          {/* Botón "Todos": limpia el filtro local a `'all'` y, si había una estación
              enfocada en el museo, avisa al padre con `onSelectStation(null)` para quitar el filtro */}
          <button
            onClick={() => {
              setSelectedStationFilter('all');
              if (activeStation) onSelectStation(null);
            }}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all cursor-pointer ${
              !activeStation && selectedStationFilter === 'all'
                ? 'bg-[#E5A00D] text-slate-950 font-bold shadow-sm'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            Todos
          </button>
          {/* Recorremos el arreglo `allStations` con `.map()` para crear un botón por cada sala.
              Recuerda: en React, cada elemento generado dentro de `.map()` DEBE llevar un prop
              `key` único (aquí `st.id`) para que React sepa exactamente qué elemento cambió. */}
          {allStations.map((st) => {
            // Determinamos si esta píldora está activa (por foco 3D o por selección manual).
            const isSelected = activeStation?.id === st.id || selectedStationFilter === st.id;
            return (
              <button
                key={st.id}
                onClick={() => {
                  // Guardamos el ID en el estado local y avisamos al padre (`App.jsx`) para sincronizar la escena.
                  setSelectedStationFilter(st.id);
                  onSelectStation(st);
                }}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all cursor-pointer flex items-center gap-1 ${
                  isSelected
                    ? 'bg-[#E5A00D] text-slate-950 font-bold shadow-sm'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span>{st.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. BARRA DE HERRAMIENTAS: BÚSQUEDA, AUTO-APERTURA Y CONMUTADOR DEMO  */}
      {/* ==================================================================== */}
      <div className="p-4 border-b border-slate-800/70 bg-[#0B1A30]/50 space-y-3">
        {/* Caja de búsqueda: contenedor `relative` para posicionar el icono de lupa (`absolute`) encima a la izquierda */}
        <div className="relative">
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
          {/* Input controlado de React: su valor siempre viene del estado `searchQuery`
              y cada tecla pulsada dispara `onChange`, actualizando `searchQuery` con `e.target.value`. */}
          <input
            type="text"
            placeholder="Buscar por título, autor o cultura..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-900/90 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#E5A00D] transition-colors"
          />
        </div>

        {/* Opciones de Comportamiento y Vista Previa */}
        <div className="space-y-2">
          {/* Opción adicional: casilla (`checkbox`) para decidir si el panel se abre
              automáticamente cuando el visitante enfoca un elemento en la escena 3D */}
          <div className="flex items-center justify-between text-xs text-slate-300 px-1">
            <span className="flex items-center gap-1.5">
              <Bell size={12} className="text-[#E5A00D]" />
              <span>Abrir al enfocar un elemento en 3D</span>
            </span>
            {/* Checkbox controlado: lee `autoOpenOnFocus` y notifica el nuevo booleano `e.target.checked` */}
            <input
              type="checkbox"
              checked={autoOpenOnFocus}
              onChange={(e) => onToggleAutoOpen(e.target.checked)}
              className="accent-[#E5A00D] cursor-pointer"
            />
          </div>

          {/* Interruptor tipo "switch" para simular o probar cómo se verá cuando se carguen libros */}
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={14} className="text-[#E5A00D]" />
              <div>
                <p className="text-xs font-semibold text-slate-200">
                  Modo Vista Previa de Maqueta
                </p>
                <p className="text-[11px] text-slate-400">
                  Muestra tarjetas de libros de prueba en el diseño
                </p>
              </div>
            </div>
            {/* Botón interruptor accesible (`role="switch"` y `aria-checked`):
                Al hacer clic usamos la forma funcional `setShowDemoPreview((prev) => !prev)`
                que invierte el booleano anterior de forma segura. */}
            <button
              onClick={() => setShowDemoPreview((prev) => !prev)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                showDemoPreview ? 'bg-[#E5A00D]' : 'bg-slate-700'
              }`}
              role="switch"
              aria-checked={showDemoPreview}
            >
              {/* Bolita interior del switch: se desliza a la derecha (`translate-x-4`) cuando está activo */}
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-slate-950 shadow ring-0 transition duration-200 ease-in-out ${
                  showDemoPreview ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* BANNER DE LIBROS APARTADOS PARA MOSTRADOR (SPRINT 5)                 */}
      {/* ==================================================================== */}
      {/* Solo aparece si el visitante ya apartó al menos 1 libro (`requestedList.length > 0`).
          Muestra el conteo en singular/plural y un botón directo para abrir la Ficha de Salida. */}
      {requestedList.length > 0 && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 text-xs text-amber-300 font-bold">
            <CheckCircle2 size={16} className="text-amber-400 shrink-0" />
            {/* Pluralización sencilla con operador ternario: "1 libro apartado" vs "2 libros apartados" */}
            <span>{requestedList.length} {requestedList.length === 1 ? 'libro apartado' : 'libros apartados'} para mostrador</span>
          </div>
          {/* Botón que dispara `onOpenCheckout` en `App.jsx` para mostrar el modal con folio y lista */}
          <button
            onClick={onOpenCheckout}
            className="px-3 py-1 bg-[#E5A00D] hover:bg-amber-400 text-[#0B1A30] font-black text-xs rounded-lg transition-all shadow-xs cursor-pointer shrink-0"
          >
            Ficha de Salida →
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 4. CONTENIDO PRINCIPAL: LISTADO DE LIBROS O ESTADO VACÍO PREPARADO   */}
      {/* ==================================================================== */}
      {/* `flex-1 overflow-y-auto`: toma todo el espacio vertical sobrante del panel
          y activa barra de desplazamiento vertical independiente para el listado. */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {/* MUESTRA DE ALIMENTOS SAGRADOS Y TRADICIONALES EN SALA GASTRONÓMICA */}
        {/* Este bloque aparece únicamente cuando el visitante está viendo o filtró
            la sala de Gastronomía (`gastronomia`), ofreciendo contexto visual antes de los libros. */}
        {(activeStation?.id === 'gastronomia' || selectedStationFilter === 'gastronomia') && (
          <div className="p-3 rounded-xl bg-gradient-to-b from-[#1c130b] to-[#0f172a] border border-amber-500/40 shadow-sm space-y-2.5">
            {/* Título de la galería gastronómica con icono de cubiertos */}
            <div className="flex items-center gap-2 pb-1.5 border-b border-amber-600/30">
              <Utensils size={15} className="text-[#E5A00D]" />
              <h4 className="text-xs font-bold text-amber-200">
                Alimentos Sagrados de Nayarit
              </h4>
            </div>
            {/* Cuadrícula responsiva de 2 columnas (`grid-cols-2`) con los 4 platillos */}
            <div className="grid grid-cols-2 gap-2">
              {/* Iteramos sobre la constante `GASTRONOMY_DISHES_PREVIEW` definida arriba */}
              {GASTRONOMY_DISHES_PREVIEW.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg bg-slate-900/90 border border-amber-900/40 p-2 flex flex-col gap-1.5 hover:border-[#E5A00D]/60 transition-colors shadow-xs"
                >
                  {/* Fotografía en proporción 4:3 (`aspect-4/3`) con carga diferida (`loading="lazy"`)
                      para no descargar imágenes hasta que sean visibles y ahorrar ancho de banda */}
                  <div className="relative aspect-4/3 w-full rounded overflow-hidden bg-black/50 border border-amber-700/40">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  {/* Textos de la tarjeta gastronómica: `line-clamp-1` y `line-clamp-2`
                      recortan con "..." si el texto excede 1 o 2 líneas para mantener tarjetas parejas */}
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold text-amber-100 line-clamp-1">{item.title}</p>
                    <p className="text-[10px] text-amber-400 font-medium italic line-clamp-1">{item.nativeName}</p>
                    <p className="text-[9px] text-slate-300 line-clamp-2 leading-tight">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Operador ternario principal:
            - Si `filteredBooks.length > 0`, mostramos el contador y todas las tarjetas de libros.
            - Si es 0 (por ejemplo, una búsqueda sin coincidencias), mostramos el Estado Vacío (Sección 5). */}
        {filteredBooks.length > 0 ? (
          // Fragmento de React (`<>...</>`): agrupa varios elementos hermanos sin añadir un `<div>` extra al DOM.
          <>
            {/* Fila resumen con la cantidad de recomendaciones visibles y aviso si estamos en modo maqueta */}
            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span>
                Mostrando <strong className="text-white">{filteredBooks.length}</strong> recomendación(es)
              </span>
              {showDemoPreview && (
                <span className="text-amber-400 text-[11px] font-medium flex items-center gap-1">
                  <Sparkles size={11} /> Datos simulados
                </span>
              )}
            </div>

            {/* Recorremos cada libro filtrado para dibujar su tarjeta bibliográfica (`<article>`) */}
            {filteredBooks.map((book) => {
              // Resolvemos la imagen de portada con una cadena de respaldo (*fallback*):
              // 1) `book.portada_url` (nombre de columna en PostgreSQL/Supabase, snake_case)
              // 2) `book.portadaUrl` (nombre de propiedad en JS/maqueta, camelCase)
              // 3) Si falta la URL, inferimos la portada local a partir de los ISBN oficiales conocidos
              // 4) Si nada coincide, queda `null` y simplemente ocultamos el recuadro de portada.
              const coverImg =
                book.portada_url ||
                book.portadaUrl ||
                (book.isbn === '968-29-8518-8'
                  ? '/portadas/portada_relatos_huicholes.jpg'
                  : book.isbn === '978-607-8423-62-0'
                  ? '/portadas/portada_cultura_wixarika_desafios.jpg'
                  : null);

              return (
                <article
                  key={book.id}
                  className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-[#E5A00D]/50 hover:bg-slate-900 transition-all shadow-sm flex flex-col justify-between gap-3"
                >
                  {/* Cuerpo superior de la tarjeta: portada a la izquierda + ficha a la derecha */}
                  <div className="flex gap-3.5 items-start">
                    {/* Solo renderizamos la miniatura de portada si `coverImg` tiene una ruta válida */}
                    {coverImg && (
                      <div className="w-16 h-22 shrink-0 rounded-lg overflow-hidden border border-amber-600/40 bg-black/50 shadow-md">
                        <img
                          src={coverImg}
                          alt={book.titulo || book.title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    )}
                    {/* `flex-1 min-w-0` permite que el texto se ajuste correctamente dentro de un contenedor flex */}
                    <div className="space-y-1.5 flex-1 min-w-0">
                      {/* Título del libro: soporta tanto `titulo` (español/Supabase) como `title` (fallback) */}
                      <h4 className="text-sm sm:text-base font-bold text-white leading-snug">
                        {book.titulo || book.title}
                      </h4>

                      {/* Autor: soporta tanto `autor` como `author` */}
                      <p className="text-xs text-amber-300 font-medium">
                        Autor: <span className="text-slate-200">{book.autor || book.author}</span>
                      </p>

                      {/* Metadatos en etiquetas ("chips"): Cultura, Código/ISBN y Existencias en sala */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {/* Chip de cultura originaria (solo si el libro trae ese dato) */}
                        {book.cultura && (
                          <span className="px-2 py-0.5 rounded-md bg-[#0B1A30] border border-amber-500/40 text-[11px] font-semibold text-amber-300">
                            {book.cultura}
                          </span>
                        )}
                        {/* Chip de código de clasificación o ISBN en fuente monoespaciada (`font-mono`) */}
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-300">
                          {book.codigo || book.isbn || book.callNumber || 'SEC-VR-01'}
                        </span>
                        {/* Chip de disponibilidad física: primero comprobamos `typeof book.stock === 'number'`
                            para diferenciar entre `0` (sí es número: "En préstamo") y `undefined` (sin dato).
                            Verde si hay ejemplares (`book.stock > 0`), rojo/rosa si está en 0. */}
                        {typeof book.stock === 'number' && (
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            book.stock > 0
                              ? 'bg-emerald-950/70 border border-emerald-800/80 text-emerald-400'
                              : 'bg-rose-950/70 border border-rose-800/80 text-rose-400'
                          }`}>
                            {book.stock > 0 ? `${book.stock} en sala` : 'En préstamo'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Botón de Acción Interactivo (Apartar / Quitar del Mostrador) */}
                  <div className="pt-2 border-t border-slate-800/60 flex items-center justify-end">
                    {/* Aquí se usa una IIFE (Immediately Invoked Function Expression: `(() => { ... })()`)
                        dentro de JSX para declarar la variable local `isRequested` y luego devolver el `<button>`.
                        Así evitamos llamar a `isBookRequested(book.id)` dos veces (una para estilos y otra para el texto). */}
                    {(() => {
                      // Consultamos al servicio si este libro ya está en la lista de apartados del visitante.
                      const isRequested = isBookRequested(book.id);
                      return (
                        <button
                          onClick={() => handleToggleRequestBook(book)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            isRequested
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                              : 'bg-[#E5A00D] hover:bg-amber-400 text-slate-950 shadow-sm'
                          }`}
                        >
                          {/* Contenido del botón según si el libro ya fue apartado o aún no */}
                          {isRequested ? (
                            <>
                              <CheckCircle2 size={13} />
                              <span>¡Apartado en Mostrador! (Quitar)</span>
                            </>
                          ) : (
                            <>
                              <span>Apartar para Mostrador</span>
                              <ChevronRight size={13} />
                            </>
                          )}
                        </button>
                      );
                    })()}
                  </div>
                </article>
              );
            })}
          </>
        ) : (
          /* ================================================================== */
          /* 5. ESTADO VACÍO PREPARADO                                          */
          /* (REQUERIMIENTO: "Aun no hay ningún libro, solo déjalo listo")      */
          /* Se muestra cuando `filteredBooks` no tiene elementos (por ejemplo, */
          /* una búsqueda sin resultados o un catálogo aún vacío).              */
          /* ================================================================== */
          <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center p-6 rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/30">
            {/* Icono ilustrativo de biblioteca en recuadro dorado */}
            <div className="w-14 h-14 rounded-2xl bg-[#E5A00D]/10 border border-[#E5A00D]/30 flex items-center justify-center text-[#E5A00D] mb-4 shadow-inner">
              <Library size={28} />
            </div>

            {/* Mensaje principal del estado vacío */}
            <h4 className="text-sm sm:text-base font-bold text-white mb-2">
              Aún no hay libros vinculados a este elemento
            </h4>

            {/* Explicación técnica amigable sobre la tabla `public.libros` de Supabase */}
            <p className="text-xs text-slate-400 max-w-xs leading-relaxed mb-4">
              El panel lateral interactivo se encuentra completamente configurado y listo para recibir los registros bibliográficos desde la tabla <code className="text-amber-300 bg-slate-900 px-1 py-0.5 rounded">public.libros</code> de Supabase.
            </p>

            {/* Tarjeta informativa de diagnóstico del estado de implementación */}
            <div className="w-full max-w-xs p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-left space-y-1.5 mb-4 text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
                <Info size={12} className="text-[#E5A00D]" />
                <span>Estado de Implementación (Sprint 3)</span>
              </div>
              <p className="text-slate-400">
                • Responsable: <strong>Luis Carlos Durán Ocampo</strong>
              </p>
              <p className="text-slate-400">
                • Elemento en escena:{' '}
                <strong className="text-amber-300">
                  {activeStation ? activeStation.name : 'Ninguno (General)'}
                </strong>
              </p>
              <p className="text-slate-400">
                • Conexión lista: <span className="text-emerald-400">Props & Hooks activos</span>
              </p>
            </div>

            {/* Botón de acceso rápido que enciende `showDemoPreview` para visualizar las tarjetas de muestra */}
            <button
              onClick={() => setShowDemoPreview(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-slate-950 bg-[#E5A00D] hover:bg-amber-400 transition-all shadow-md cursor-pointer"
            >
              <Sparkles size={14} />
              <span>Ver Vista Previa de Demostración</span>
            </button>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* 6. PIE DE PANEL: INDICACIÓN ERGONÓMICA / CRÉDITOS INSTITUCIONALES    */}
      {/* ==================================================================== */}
      <div className="p-3.5 bg-slate-950 border-t border-slate-800 text-center text-[11px] text-slate-400">
        <span>Biblioteca Pública Solón Argüello • Experiencia WebXR</span>
      </div>
    </aside>
  );
}

// ============================================================================
// SECCIÓN 4: EXPORTACIÓN POR DEFECTO
// ============================================================================
// Además del `export function RecommendedBooksPanel` (exportación nombrada),
// incluimos `export default RecommendedBooksPanel` para que otros archivos puedan
// importarlo de cualquiera de las dos maneras:
//   import { RecommendedBooksPanel } from './components/RecommendedBooksPanel';
//   import RecommendedBooksPanel from './components/RecommendedBooksPanel';
export default RecommendedBooksPanel;
