/*
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: WixarikaWelcomeDashboard.jsx — EL MENÚ PRINCIPAL 3D DE BIBLIOVR
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este recorrido paso a paso por uno de los componentes
 * más importantes y completos del Museo Virtual Wixárika (BiblioVR)!
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Imagina que entras al Kalihuey Sagrado (el templo ceremonial 3D de nuestro
 * museo) y frente a ti flota un tablero monumental de cantera clara y oro
 * bruñido. Ese tablero es `WixarikaWelcomeDashboard`: el ÚNICO menú flotante
 * central de toda la experiencia. Desde aquí los visitantes de la Biblioteca
 * Solón Argüello (incluyendo adultos mayores, tanto en computadora/celular
 * como en visores de Realidad Virtual) pueden:
 *   1. Navegar al catálogo de Libros Recomendados (conectado a Supabase con
 *      respaldo local si no hay internet).
 *   2. Entrar a la Sala Audiovisual (un cine VR de 7.60 × 4.30 m con videos
 *      documentales culturales).
 *   3. Activar o silenciar la música ambiental tradicional.
 *   4. Consultar las Referencias Bibliográficas y Etnográficas en formato APA 7,
 *      con portadas, paginación y un diálogo seguro antes de abrir enlaces externos.
 *   5. Leer el Manual de Uso (para 2D y VR) y conocer al equipo de Desarrolladores.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ DESDE CERO:
 *   - React: `useState` (memoria interna), `useRef` (referencias directas a
 *     objetos 3D), `useEffect` (efectos secundarios, suscripciones y limpieza),
 *     `useCallback` (memorizar funciones) y renderizado condicional de sub-vistas.
 *   - Three.js + React Three Fiber (R3F): escenas 3D declarativas con `<group>`,
 *     `<mesh>`, `<planeGeometry>` y `<meshBasicMaterial>`, coordenadas `[x, y, z]`
 *     en metros, carga de texturas con `THREE.TextureLoader`, `SRGBColorSpace`,
 *     mipmaps, anisotropía y liberación de memoria GPU con `.dispose()`.
 *   - WebXR / Interacción por mirada (Gaze Fuse) y Raycasting: cómo registramos
 *     cada botón y cada fondo bloqueador (`isBlocker`) para que el rayo de la
 *     mirada o del ratón no atraviese el panel hacia obras detrás.
 *   - Tipografía 3D adaptable (`troika-three-text` vía `VRText.jsx`): cómo medir
 *     la altura real de un bloque de texto en tiempo real (`onSync` y `blockBounds`)
 *     para que textos largos jamás se encimen ni se salgan de su tarjeta.
 *   - Diseño en cuadrícula 3D (`panelGrid.js`): usar filas (`gridRows`) y
 *     columnas (`gridCols`) al estilo CSS Grid pero en metros dentro del espacio 3D.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 *   - Lo monta la escena principal del museo pasándole `registerMesh` /
 *     `unregisterMesh`, `hoveredId`, `fuseProgress`, `vrMode` y callbacks de cierre.
 *   - Consume datos de `referencesData.js`, `developersData.js`,
 *     `WixarikaVRBookPanel.jsx`, `WixarikaVRVideoPanel.jsx`, `Tutorial2D.jsx` y
 *     `WixarikaVRTutorialPanel.jsx`.
 *   - Usa servicios externos: `bookService.js` (consulta a Supabase),
 *     `audioService.js` (`SoundFX` para clics, hover y música ambiental) y
 *     `externalLink.js` (apertura segura de fuentes en nueva pestaña).
 * ============================================================================
 */

// Importamos React y cuatro hooks fundamentales:
// - useRef: guarda una referencia mutable (como un puntero a una malla 3D) sin provocar re-renders.
// - useState: guarda datos que cambian con el tiempo (vista actual, página, textura cargada, etc.).
// - useEffect: ejecuta código después de renderizar (cargar texturas, suscribirse a audio, fetch, etc.).
// - useCallback: memoriza funciones para no recrearlas en cada render y evitar re-registros innecesarios.
import React, { useRef, useState, useEffect, useCallback } from 'react';
// Importamos nuestro componente personalizado `Text` desde VRText.jsx (envuelve troika-three-text
// y garantiza alto contraste / texto legible en visores VR, en lugar de usar el Text genérico de drei).
import { Text } from './VRText.jsx';
// Utilidades visuales de botones: sombra proyectada 3D, color azul de foco (hover) y paleta unificada.
import { ButtonShadow, HOVER_BLUE, BUTTON_COLORS } from './ButtonShadow.jsx';
// Servicio de audio del museo: reproduce clics, sonidos de hover y controla la música ambiental.
import { SoundFX } from '../../services/audioService.js';
// Renderizador de íconos vectoriales estilo Lucide en 3D con máxima nitidez para VR.
import { LucideVRIcon } from './LucideVRIcon.jsx';
// Botón estándar 3D del museo (con soporte de clic, raycaster VR y barra de progreso por mirada).
import { WixarikaVRButton } from './WixarikaVRButton.jsx';
// Botón circular con "X" en la esquina superior derecha para cerrar el panel.
import { BadgeCloseButton } from './BadgeCloseButton.jsx';
// Sistema de maquetación (layout) en metros: calcula cabecera, cuerpo, filas, columnas y tamaños estándar.
import { panelLayout, gridRows, gridCols, CLOSE_BUTTON_SIZE, MENU_BUTTON_SIZE } from './panelGrid.js';
// Reproductor de video 3D usado dentro de la sub-vista de Sala Audiovisual.
import { WixarikaVRVideoPlayer } from './WixarikaVRVideoPlayer.jsx';
// Lista predeterminada de videos culturales Wixárika (por si el padre no pasa una lista propia).
import { DEFAULT_WIXARIKA_VIDEOS } from './WixarikaVRVideoPanel.jsx';
// Importamos toda la librería Three.js (usada aquí para TextureLoader, DoubleSide, SRGBColorSpace, filtros).
import * as THREE from 'three';
// Catálogo local de libros recomendados que sirve como respaldo (fallback) si Supabase no responde.
import { DEFAULT_WIXARIKA_BOOKS } from './WixarikaVRBookPanel.jsx';
// Función asíncrona que consulta los libros recomendados desde la base de datos (Supabase).
import { fetchRecommendedBooks } from '../../services/bookService.js';
// Arreglo con los datos de los desarrolladores (nombre, correo, GitHub) para la vista "Desarrolladores".
import { DEVELOPERS } from './developersData.js';
// Diccionario de fuentes bibliográficas (SOURCES), agrupación por categoría y helper para extraer el dominio.
import { SOURCES, REFERENCES_BY_CATEGORY, linkDomain } from './referencesData.js';
// Utilidad segura para abrir URLs externas en el navegador del usuario.
import { openExternalLink } from '../../utils/externalLink.js';
// Pasos del tutorial para computadora/ratón, reutilizados aquí en el Manual de Uso para mantener consistencia.
import { TUTORIAL_2D_MOUSE_STEPS } from '../Tutorial2D.jsx';
// Pasos del tutorial para visor VR, también reutilizados en el Manual de Uso.
import { VR_TUTORIAL_STEPS } from './WixarikaVRTutorialPanel.jsx';

/**
 * ============================================================================
 * 📘 SUBCOMPONENTE 1: DashboardBookCover
 * ============================================================================
 * Renderiza la portada de un libro sobre un plano 3D cargando su imagen como
 * textura de Three.js de forma segura (sin romper la escena si falla la red).
 * Similar a `ArtworkPhoto` de `WixarikaArtworkModal`.
 *
 * Props que recibe:
 * - url: dirección de la imagen de portada (puede venir vacía o fallar).
 * - title: título del libro (se muestra en la portada genérica si falla la imagen).
 * - width / height: ancho y alto en metros dentro del mundo 3D.
 */
export function DashboardBookCover({ url, title = '', width = 1.88, height = 2.60 }) {
  // Estado que guarda la textura de Three.js una vez descargada y lista para la GPU (null mientras carga).
  const [loadedTexture, setLoadedTexture] = useState(null);
  // true si el libro no tiene portada o la imagen no se pudo cargar (enlace roto, sin internet).
  // Iniciamos con `!url` porque si ni siquiera viene URL sabemos de inmediato que debemos mostrar el fallback.
  const [failed, setFailed] = useState(!url);

  // Efecto secundario: cada vez que cambie la `url` del libro, descargamos la nueva textura.
  useEffect(() => {
    // Limpiamos la textura anterior para no mostrar momentáneamente la portada del libro previo.
    setLoadedTexture(null);
    // Si no hay URL, marcamos fallo y salimos temprano sin lanzar el cargador.
    if (!url) {
      setFailed(true);
      return undefined;
    }
    // Reiniciamos el estado de fallo mientras intentamos cargar la nueva imagen.
    setFailed(false);

    // Normalizamos rutas relativas que empiecen con "." (ej. "./img/x.jpg" -> "/img/x.jpg") para que Vite/browser la resuelva bien.
    const cleanUrl = url.startsWith('.') ? url.replace(/^\./, '') : url;
    // Creamos un TextureLoader de Three.js para transformar una imagen HTTP/local en textura WebGL.
    const loader = new THREE.TextureLoader();
    // Habilitamos CORS anónimo para poder cargar imágenes alojadas en servidores externos (ej. Supabase Storage).
    loader.setCrossOrigin('anonymous');
    // Bandera de seguridad: evita actualizar el estado de React si el usuario cambió de libro o cerró el menú antes de terminar la carga.
    let isMounted = true;
    // Guardaremos aquí la referencia a la textura creada para poder liberarla de la memoria GPU al desmontar.
    let tex = null;

    // Iniciamos la carga asíncrona: loader.load(url, onLoad, onProgress, onError).
    loader.load(
      cleanUrl,
      (t) => {
        // Si el componente ya se desmontó mientras la imagen se descargaba, liberamos la textura y cancelamos.
        if (!isMounted) {
          t.dispose();
          return;
        }
        // Guardamos la textura para la función de limpieza (cleanup) del useEffect.
        tex = t;
        // Indicamos espacio de color sRGB para que los colores de la fotografía se vean fieles y no lavados.
        t.colorSpace = THREE.SRGBColorSpace;
        // Filtro al achicar la imagen: usa mipmaps con interpolación trilineal (suave y sin parpadeos en VR).
        t.minFilter = THREE.LinearMipmapLinearFilter;
        // Filtro al agrandar la imagen: interpolación lineal suave.
        t.magFilter = THREE.LinearFilter;
        // Genera versiones reducidas progresivas (mipmaps) para mejorar calidad y rendimiento a distancia.
        t.generateMipmaps = true;
        // Filtrado anisotrópico (nivel 8): mantiene la portada nítida aunque el visitante la mire en ángulo oblicuo.
        t.anisotropy = 8;
        // Guardamos la textura en el estado de React para que el componente vuelva a renderizarse mostrándola.
        setLoadedTexture(t);
      },
      // No necesitamos callback de progreso intermedio, por eso pasamos `undefined`.
      undefined,
      () => {
        // Si hay error de red o imagen rota: sin aviso técnico alarmante, se muestra la portada genérica.
        if (isMounted) setFailed(true);
      }
    );

    // Función de limpieza de React: corre al cambiar `url` o al desmontar el componente.
    // ¡Crucial en WebGL! Sin `.dispose()` las texturas se acumulan en la memoria de video (VRAM).
    return () => {
      isMounted = false;
      tex?.dispose();
    };
  }, [url]);

  // Caso 1: La textura ya cargó correctamente -> pintamos un plano 3D con la fotografía.
  if (loadedTexture) {
    return (
      // `<mesh>` es un objeto 3D visible; z = 0.004 lo adelanta 4 milímetros para evitar parpadeo (z-fighting) con el marco.
      <mesh position={[0, 0, 0.004]}>
        {/* Geometría plana rectangular con el ancho y alto solicitados en metros */}
        <planeGeometry args={[width, height]} />
        {/* Material básico (no depende de luces): muestra la textura tal cual, sin toneMapping para colores puros, visible por ambos lados */}
        <meshBasicMaterial map={loadedTexture} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    );
  }

  // Caso 2: Portada genérica (mientras carga, si no tiene portada o si la imagen no cargó):
  // muestra un fondo beige de cantera y, si falló, un ícono de libro abierto junto con el título.
  return (
    <group position={[0, 0, 0.004]}>
      {/* Rectángulo base color pergamino/cantera clara */}
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#f4ebd8" side={THREE.DoubleSide} />
      </mesh>
      {/* Solo si confirmamos que no hay imagen o falló la descarga, mostramos el ícono y el título */}
      {failed && (
        <>
          {/* Ícono vectorial de libro abierto ubicado ligeramente por encima del centro */}
          <LucideVRIcon
            name="book-open"
            size={width * 0.34}
            color={UNIFIED_ICON_COLOR}
            position={[0, height * 0.18, 0.002]}
            strokeWidth={2.2}
          />
          {/* Título del libro centrado debajo del ícono, escalado proporcionalmente al ancho de la portada */}
          <Text
            position={[0, -height * 0.12, 0.003]}
            fontSize={Math.min(0.15, width * 0.08)}
            color="#1c1917"
            anchorX="center"
            anchorY="top"
            maxWidth={width * 0.84}
            textAlign="center"
            lineHeight={1.2}
          >
            {title}
          </Text>
        </>
      )}
    </group>
  );
}

/**
 * ============================================================================
 * 🖼️ SUBCOMPONENTE 2: ReferenceCardImage
 * ============================================================================
 * Renderiza la fotografía o portada de una fuente bibliográfica/etnográfica
 * dentro de cada tarjeta de la vista de Referencias.
 * Aplica un ajuste tipo CSS `object-fit: contain` para que la imagen nunca se
 * estire ni se recorte sin importar si es vertical (libro) u horizontal (video).
 */
function ReferenceCardImage({ url, width = 2.40, height = 1.28, frameColor = '#c69214' }) {
  // Estado donde guardamos la textura descargada.
  const [loadedTexture, setLoadedTexture] = useState(null);

  // Efecto para cargar la textura de la referencia cada vez que cambie `url`.
  useEffect(() => {
    // Si no viene URL, limpiamos textura y salimos.
    if (!url) {
      setLoadedTexture(null);
      return undefined;
    }

    // Limpiamos un posible punto inicial en rutas relativas.
    const cleanUrl = url.startsWith('.') ? url.replace(/^\./, '') : url;
    // Instanciamos el cargador de texturas de Three.js.
    const loader = new THREE.TextureLoader();
    // Bandera anti-race-condition y referencia para liberar memoria GPU al desmontar.
    let isMounted = true;
    let current = null;

    // Descargamos la imagen y configuramos su espacio de color y filtros de calidad.
    loader.load(
      cleanUrl,
      (tex) => {
        // Si el componente dejó de existir mientras cargaba, desechamos la textura.
        if (!isMounted) {
          tex.dispose();
          return;
        }
        // Colores reales sRGB y mipmaps suaves para lectura cómoda en VR.
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        current = tex;
        setLoadedTexture(tex);
      },
      undefined,
      // Si falla la carga, registramos una advertencia en consola y el plano conservará su fondo neutro.
      (err) => console.warn('Error cargando imagen de referencia:', err)
    );

    // Cleanup obligatorio para evitar fugas de memoria en la tarjeta gráfica.
    return () => {
      isMounted = false;
      current?.dispose();
    };
  }, [url]);

  // Ajuste "contain": respeta la proporción real de la imagen dentro del área disponible (`width` × `height`).
  // Extraemos ancho y alto en píxeles de la imagen original ya cargada.
  const imgW = loadedTexture?.image?.width;
  const imgH = loadedTexture?.image?.height;
  // Partimos suponiendo que ocupará todo el rectángulo permitido.
  let fitW = width;
  let fitH = height;
  if (imgW && imgH) {
    // Calculamos la relación de aspecto real (ancho / alto).
    const aspect = imgW / imgH;
    // Si el contenedor es más ancho que la imagen, fijamos la altura máxima y ajustamos el ancho.
    if (width / height > aspect) {
      fitW = height * aspect;
    } else {
      // De lo contrario, fijamos el ancho máximo y reducimos la altura proporcionalmente.
      fitH = width / aspect;
    }
  }

  return (
    <group>
      {/* Marco fino dorado (2.4 cm más grande que la foto ajustada) situado detrás en Z = 0.001 */}
      <mesh position={[0, 0, 0.001]}>
        <planeGeometry args={[fitW + 0.024, fitH + 0.024]} />
        <meshBasicMaterial color={frameColor} side={THREE.DoubleSide} />
      </mesh>
      {/* Plano frontal de la fotografía (Z = 0.003): si ya cargó muestra la textura, si no un fondo neutro */}
      <mesh position={[0, 0, 0.003]}>
        <planeGeometry args={[fitW, fitH]} />
        {loadedTexture ? (
          <meshBasicMaterial map={loadedTexture} toneMapped={false} side={THREE.DoubleSide} />
        ) : (
          <meshBasicMaterial color="#e7dec8" side={THREE.DoubleSide} />
        )}
      </mesh>
    </group>
  );
}

/**
 * ============================================================================
 * 📚 CATÁLOGO OFICIAL DE REFERENCIAS ETNOGRÁFICAS Y BIBLIOGRÁFICAS
 * ============================================================================
 * Construye el diccionario `WIXARIKA_REFERENCES` agrupado por categoría
 * (`deidades`, `gastronomia`, `fiestas`, `videos`) a partir de las fuentes
 * verificadas definidas en `referencesData.js`.
 *
 * Estructura de cada tarjeta generada:
 * - id: identificador único de tarjeta (`ref-<sourceId>`).
 * - sourceId: clave original en `SOURCES`.
 * - title: cita corta (autor y año) que aparece como encabezado de la card.
 * - reference: referencia bibliográfica completa en formato APA 7.
 * - link: URL externa que se abrirá con el botón "Ver fuente".
 * - image: portada del documento o `null` si se calculará luego (p. ej. miniatura de YouTube).
 *
 * Truco de JavaScript: `Object.entries(obj)` convierte un objeto en una lista de
 * pares `[clave, valor]`, lo transformamos con `.map(...)` y luego `Object.fromEntries(...)`
 * vuelve a armar el objeto final.
 */
export const WIXARIKA_REFERENCES = Object.fromEntries(
  Object.entries(REFERENCES_BY_CATEGORY).map(([category, ids]) => [
    category,
    ids
      // Filtramos por seguridad cualquier ID que no exista dentro del catálogo SOURCES.
      .filter((id) => SOURCES[id])
      // Convertimos cada ID en el objeto listo para pintar en la tarjeta 3D.
      .map((id) => ({
        id: `ref-${id}`,
        sourceId: id,
        title: SOURCES[id].cita,
        reference: SOURCES[id].apa,
        link: SOURCES[id].url,
        image: SOURCES[id].cover || null
      }))
  ])
);

/**
 * Extrae el ID único de 11 caracteres de un enlace de YouTube.
 * Soporta los formatos más comunes: `watch?v=`, `youtu.be/`, `shorts/`, `embed/` y `live/`.
 * Devuelve el ID (ej. "dQw4w9WgXcQ") o `null` si el enlace no es de YouTube.
 */
export const getYouTubeId = (link) => {
  // Si no hay enlace, devolvemos null inmediatamente.
  if (!link) return null;
  // Expresión regular que captura los 11 caracteres alfanuméricos/guiones del ID del video.
  const match = String(link).match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  // Si hubo coincidencia, `match[1]` contiene el primer grupo capturado (el ID); si no, `null`.
  return match ? match[1] : null;
};

/**
 * Resuelve qué imagen mostrar para una referencia bibliográfica:
 * 1. Si la referencia ya tiene una portada local o URL propia (`item.image`), la usamos.
 * 2. Si es un video de YouTube, construimos automáticamente la URL de su miniatura oficial
 *    (`hqdefault.jpg`), que tiene CORS habilitado para usarse como textura WebGL.
 */
export const getReferenceImage = (item) => {
  if (item?.image) return item.image;
  const ytId = getYouTubeId(item?.link);
  return ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null;
};

// Manual de uso: línea resumen para pantallas táctiles (los pasos de mouse y VR se importan de los tutoriales).
export const MANUAL_TOUCH_LINE = 'En celular: desliza el dedo para mirar y toca una imagen para abrirla.';

// Color unificado ceremonial (ámbar/ocre cálido) usado en TODOS los iconos del menú principal para cohesión visual.
const UNIFIED_ICON_COLOR = '#b45309';

/**
 * Convierte una URL larga en una etiqueta corta y legible (solo el dominio, sin "www.").
 * Evita que direcciones sin espacios desborden visualmente la tarjeta 3D y se encimen con la vecina.
 */
export const formatReferenceLink = (link) => {
  if (!link) return '';
  try {
    // La API nativa `new URL(link)` parsea el enlace y nos da `.hostname` de forma segura.
    const host = new URL(link).hostname.replace(/^www\./, '');
    // Unificamos el acortador `youtu.be` como `youtube.com` para que resulte más familiar al visitante.
    return host === 'youtu.be' ? 'youtube.com' : host;
  } catch {
    // Si el texto no era una URL válida (falla `new URL`), devolvemos el texto original sin romper la app.
    return link;
  }
};

/**
 * ============================================================================
 * 🔤 SUBCOMPONENTE 3: AutoFitText
 * ============================================================================
 * Texto 3D inteligente que reduce su tamaño poco a poco (multiplicando por 0.94
 * hasta llegar a `minScale`) si la altura real medida excede `maxHeight`.
 *
 * ¿Cómo sabe cuánto mide el texto en 3D?
 * `troika-three-text` (el motor detrás de `VRText`) calcula los límites exactos del
 * bloque ya envuelto en líneas y llama al evento `onSync(mesh)` entregándonos
 * `mesh.textRenderInfo.blockBounds = [minX, minY, maxX, maxY]`.
 * La altura real es simplemente `maxY - minY` (`b[3] - b[1]`).
 *
 * Además, el prop opcional `onHeight` avisa al componente padre la altura final medida.
 */
function AutoFitText({ children, fontSize, maxHeight, minScale = 0.7, onHeight, ...textProps }) {
  // Factor de escala actual de la letra (empieza en 1 = 100% del `fontSize` pedido).
  const [scale, setScale] = useState(1);
  // Altura real en metros que ocupó el texto tras el último cálculo de troika.
  const [height, setHeight] = useState(0);

  // Cuando cambia el texto (`children`), reiniciamos la escala a 1 para volver a probar a tamaño completo.
  useEffect(() => {
    setScale(1);
  }, [children]);

  // Si la altura medida rebasa el espacio máximo y todavía no tocamos el límite mínimo,
  // reducimos suavemente la escala un 6% (`* 0.94`). Eso disparará un re-render y una nueva medición `onSync`.
  useEffect(() => {
    if (height > maxHeight && scale > minScale) {
      setScale((s) => Math.max(minScale, s * 0.94));
    }
  }, [height, maxHeight, scale, minScale]);

  return (
    <Text
      {...textProps}
      fontSize={fontSize * scale}
      overflowWrap="break-word"
      onSync={(mesh) => {
        // Leemos la caja envolvente del bloque de texto ya maquetado por troika.
        const b = mesh?.textRenderInfo?.blockBounds;
        if (!b) return;
        // Altura real en metros = borde superior (b[3]) menos borde inferior (b[1]).
        const h = b[3] - b[1];
        // Solo actualizamos el estado si cambió más de 1 milímetro (evita bucles infinitos por decimales flotantes).
        setHeight((prev) => (Math.abs(prev - h) > 0.001 ? h : prev));
        // Notificamos al padre si proporcionó el callback `onHeight`.
        onHeight?.(h);
      }}
    >
      {children}
    </Text>
  );
}

/**
 * ============================================================================
 * 📐 CONSTANTES DE MAQUETACIÓN Y SUBCOMPONENTE 4: ReferenceCardBody
 * ============================================================================
 * Construye el cuerpo vertical de una tarjeta de referencia (entre el borde superior
 * de la tarjeta y el botón inferior "Ver fuente").
 *
 * Estrategia ergonómica para adultos mayores y VR:
 * 1. Primero medimos el texto INVISIBLEMENTE (`visible={false}`) con la letra normal.
 * 2. Si el texto es largo, en vez de hacer la letra chiquita de inmediato, encogemos primero
 *    la portada (desde `REF_IMAGE_MAX = 0.86 m` hasta `REF_IMAGE_MIN = 0.50 m`).
 * 3. Solo si ni reduciendo la portada cabe el texto completo, `ReferenceCardText`
 *    empieza a reducir gradualmente el tamaño de letra.
 */
// Tamaño base del título (cita autor/año) en metros.
const REF_BASE_TITLE = 0.150;
// Tamaño base de la referencia completa en formato APA 7.
const REF_BASE_REFERENCE = 0.118;
// Espacio vertical (5 cm) entre el título y la referencia APA.
const REF_TEXT_GAP = 0.05;
// Coordenada Y del borde superior donde arranca la imagen dentro de la tarjeta.
const REF_IMAGE_TOP = 1.09;
// Altura máxima y mínima permitidas para la portada de referencia (en metros).
const REF_IMAGE_MAX = 0.86;
const REF_IMAGE_MIN = 0.5;
// Límite inferior donde debe terminar el texto: 5 cm por encima del borde superior del botón "Ver fuente" (centro -0.94, alto 0.30).
const REF_TEXT_BOTTOM = -0.74; // 5 cm sobre el borde superior del botón "Ver fuente" (centro -0.94, alto 0.30)
// Separación simétrica (4.5 cm) arriba y abajo de la línea dorada divisoria entre imagen y texto.
const REF_DIVIDER_GAP = 0.045; // separación imagen | línea dorada | texto

function ReferenceCardBody({ item, imageUrl, fallbackIcon }) {
  // Guarda `{ title, reference }` con las alturas naturales medidas a tamaño de letra normal (100%).
  const [natural, setNatural] = useState(null); // { title, reference } a tamaño normal
  // Fábrica de callbacks para `onSync`: recibe la clave ('title' o 'reference') y retorna la función medidora.
  const measureNatural = (key) => (mesh) => {
    const b = mesh?.textRenderInfo?.blockBounds;
    if (!b) return;
    const h = b[3] - b[1];
    // Actualiza solo si la medida cambió significativamente (> 1 mm).
    setNatural((prev) => (prev && Math.abs((prev[key] ?? 0) - h) <= 0.001 ? prev : { ...(prev || {}), [key]: h }));
  };
  // Verdadero cuando ya tenemos medidas tanto del título como de la referencia.
  const naturalReady = natural && natural.title != null && natural.reference != null;
  // Altura total que necesita el bloque de texto a tamaño normal.
  const naturalHeight = naturalReady ? natural.title + REF_TEXT_GAP + natural.reference : 0;

  // Espacio total disponible para portada + texto (descontando los dos márgenes alrededor de la línea dorada).
  const totalSpace = REF_IMAGE_TOP - REF_TEXT_BOTTOM - 2 * REF_DIVIDER_GAP;
  // Calculamos la altura final de la imagen: la portada cede espacio al texto hasta su mínimo (`REF_IMAGE_MIN`).
  const imageH = naturalReady
    ? Math.max(REF_IMAGE_MIN, Math.min(REF_IMAGE_MAX, totalSpace - naturalHeight - 0.02))
    : REF_IMAGE_MAX;
  // Coordenada Y del centro de la imagen (recordemos que los planos en Three.js se posicionan desde su centro).
  const imageY = REF_IMAGE_TOP - imageH / 2;
  // Coordenada Y de la línea dorada divisoria, justo debajo de la imagen.
  const dividerY = REF_IMAGE_TOP - imageH - REF_DIVIDER_GAP;
  // Coordenada Y donde empezará el texto visible (`anchorY="top"`), debajo de la línea dorada.
  const textTop = dividerY - REF_DIVIDER_GAP;

  return (
    <group>
      {/* Fase 1: Medición invisible del texto con la letra normal (se desmonta en cuanto `naturalReady` es true) */}
      {!naturalReady && (
        <group visible={false}>
          <Text fontSize={REF_BASE_TITLE} lineHeight={1.12} maxWidth={2.40} overflowWrap="break-word" textAlign="center" onSync={measureNatural('title')}>
            {item.title}
          </Text>
          <Text fontSize={REF_BASE_REFERENCE} lineHeight={1.24} maxWidth={2.40} overflowWrap="break-word" textAlign="center" onSync={measureNatural('reference')}>
            {item.reference}
          </Text>
        </group>
      )}

      {/* Fase 2: Bloque superior con la fotografía de portada o un marcador de posición si no hay imagen */}
      <group position={[0, imageY, 0.002]}>
        {imageUrl ? (
          <ReferenceCardImage url={imageUrl} width={2.40} height={imageH} />
        ) : (
                      <group position={[0, 0, 0]}>
                        {/* Fondo pergamino cuando aún no existe fotografía asociada */}
                        <mesh position={[0, 0, 0]}>
                          <planeGeometry args={[2.40, 1.00]} />
                          <meshBasicMaterial color="#f0e6d2" side={THREE.DoubleSide} />
                        </mesh>
                        {/* Ícono ilustrativo de la categoría (ej. video o cubiertos) */}
                        <LucideVRIcon
                          name={fallbackIcon}
                          size={0.34}
                          color={UNIFIED_ICON_COLOR}
                          position={[0, 0.12, 0.002]}
                          strokeWidth={2.4}
                        />
                        {/* Etiqueta amigable indicando que la foto está en catalogación */}
                        <Text
                          position={[0, -0.25, 0.002]}
                          fontSize={0.095}
                          color="#78350f"
                          anchorX="center"
                          anchorY="middle"
                          letterSpacing={0.02}
                        >
                          [Fotografía en proceso de catalogación]
                        </Text>
                      </group>
        )}
      </group>

      {/* Línea divisoria dorada horizontal (4 milímetros de grosor) entre portada y texto */}
      <mesh position={[0, dividerY, 0.003]}>
        <planeGeometry args={[2.42, 0.004]} />
        <meshBasicMaterial color="#d4af37" side={THREE.DoubleSide} />
      </mesh>

      {/* Fase 3: Bloque de texto visible (título + referencia APA). La `key` incluye `imageH` para recalcular limpiamente si cambió el espacio */}
      {naturalReady && (
        <ReferenceCardText
          key={`${item.id}-${imageH.toFixed(3)}`}
          title={item.title}
          reference={item.reference}
          link={item.link}
          top={textTop}
          width={2.40}
          maxHeight={textTop - REF_TEXT_BOTTOM}
        />
      )}
    </group>
  );
}

/**
 * ============================================================================
 * 📄 SUBCOMPONENTE 5: ReferenceCardText
 * ============================================================================
 * Apila verticalmente el título (cita), la referencia APA 7 y opcionalmente el dominio
 * del enlace. Mide la altura real de cada bloque con `onSync` de troika y coloca el
 * siguiente justo debajo, evitando que textos de varias líneas jamás se encimen.
 * Si el conjunto rebasa `maxHeight`, reduce la escala paso a paso (`* 0.96`).
 */
function ReferenceCardText({ title, reference, link, top = 0, width = 2.36, maxHeight = 1.10, showLinkText = false }) {
  // Separación vertical entre los bloques de texto.
  const GAP = REF_TEXT_GAP;
  // Tamaños base equiparables al resto de menús (títulos de cards 0.14–0.15 m).
  const BASE_TITLE = REF_BASE_TITLE;
  const BASE_REFERENCE = REF_BASE_REFERENCE;
  const BASE_LINK = 0.104;
  // Escala mínima permitida (62%) para no volver ilegible la cita en un visor VR.
  const MIN_SCALE = 0.62;

  // Alturas estimadas iniciales (en metros) que enseguida serán reemplazadas por las medidas reales de troika.
  const [heights, setHeights] = useState({ title: 0.18, reference: 0.45, link: 0.12 });
  // Escala actual aplicada al bloque completo (arranca en 1 = 100%).
  const [scale, setScale] = useState(1);
  // Escala con la que se midió cada texto: solo se vuelve a reducir cuando el título y la referencia
  // ya se midieron con la escala actual (antes se seguía reduciendo con medidas viejas y la letra
  // terminaba en el mínimo aunque sobrara espacio).
  const [measuredAt, setMeasuredAt] = useState({ title: null, reference: null });

  // Función generadora de `onSync` que guarda la altura real de cada texto y registra a qué `scale` se midió.
  const measure = (key) => (mesh) => {
    const bounds = mesh?.textRenderInfo?.blockBounds;
    if (!bounds) return;
    const h = bounds[3] - bounds[1];
    setHeights((prev) => (Math.abs(prev[key] - h) > 0.001 ? { ...prev, [key]: h } : prev));
    if (key === 'title' || key === 'reference') {
      setMeasuredAt((prev) => (prev[key] === scale ? prev : { ...prev, [key]: scale }));
    }
  };

  // Calculamos la altura combinada de todos los textos activos (título + hueco + referencia + opcionalmente enlace).
  const totalHeight = heights.title + GAP + heights.reference + (link && showLinkText ? GAP + heights.link : 0);
  // Confirmamos que tanto título como referencia ya reportaron su nueva altura para la escala actual.
  const measuredCurrent = measuredAt.title === scale && measuredAt.reference === scale;
  // Si el bloque completo ya fue medido a la escala actual y todavía no cabe en `maxHeight`,
  // bajamos la escala un 4% (`* 0.96`) hasta que quepa o alcance `MIN_SCALE`.
  useEffect(() => {
    if (measuredCurrent && totalHeight > maxHeight && scale > MIN_SCALE) {
      setScale((s) => Math.max(MIN_SCALE, s * 0.96));
    }
  }, [measuredCurrent, totalHeight, maxHeight, scale]);

  // Posiciones Y dinámicas (hacia abajo en el eje Y de Three.js, donde +Y es arriba y -Y es abajo):
  // La referencia arranca justo donde termina el título menos el espacio GAP.
  const referenceY = top - heights.title - GAP;
  // El enlace opcional arrancaría justo debajo de la referencia menos otro GAP.
  const linkY = referenceY - heights.reference - GAP;

  return (
    <group>
      {/* Título / Cita corta (ej. autor y año). Nunca baja del 80% para mantener jerarquía visual */}
      <Text
        position={[0, top, 0.004]}
        fontSize={BASE_TITLE * Math.max(scale, 0.8)}
        lineHeight={1.12}
        color="#1c1917"
        anchorX="center"
        anchorY="top"
        maxWidth={width}
        overflowWrap="break-word"
        textAlign="center"
        onSync={measure('title')}
      >
        {title}
      </Text>

      {/* Texto completo de la referencia en formato APA 7 */}
      <Text
        position={[0, referenceY, 0.004]}
        fontSize={BASE_REFERENCE * scale}
        lineHeight={1.24}
        color="#44403c"
        anchorX="center"
        anchorY="top"
        maxWidth={width}
        overflowWrap="break-word"
        textAlign="center"
        onSync={measure('reference')}
      >
        {reference}
      </Text>

      {/* Etiqueta opcional con el dominio de la fuente (desactivada por defecto cuando existe botón "Ver fuente") */}
      {link && showLinkText && (
        <Text
          position={[0, linkY, 0.004]}
          fontSize={BASE_LINK * Math.max(scale, 0.8)}
          color="#b45309"
          anchorX="center"
          anchorY="top"
          maxWidth={width}
          overflowWrap="break-word"
          textAlign="center"
          onSync={measure('link')}
        >
          {`Fuente: ${formatReferenceLink(link)}`}
        </Text>
      )}
    </group>
  );
}

/**
 * ============================================================================
 * 🏛️ ESTACIONES CULTURALES OFICIALES (DEFAULT_CULTURAL_STATIONS)
 * ============================================================================
 * Arreglo exportado con la metadata de los tres pabellones principales del
 * Museo Virtual Wixárika (Deidades, Gastronomía y Fiestas y Ritos).
 * Cada objeto describe:
 * - id: identificador de sala usado para navegación y sincronización.
 * - name / subtitle: título principal y subtítulo temático.
 * - iconName: ícono vectorial Lucide asociado al pabellón.
 * - bullets / description: resúmenes culturales de las obras clave de cada sala.
 */
export const DEFAULT_CULTURAL_STATIONS = [
  {
    id: 'deidades',
    name: 'Pabellón de Deidades',
    subtitle: 'Cosmovisión y Panteón Sagrado',
    iconName: 'sun',
    bullets: [
      '• Tatewari: Abuelo Fuego Sagrado y Testigo Ancestral',
      '• Tayau: Padre Sol y Fuerza Creadora del Universo',
      '• Kauyumari: Venado Azul y Guía Espiritual del Mara\'akame'
    ],
    description: '• Tatewari: Abuelo Fuego Sagrado\n• Tayau: Padre Sol y Fuerza Creadora\n• Kauyumari: Venado Azul y Guía Espiritual'
  },
  {
    id: 'gastronomia',
    name: 'Pabellón Gastronómico',
    subtitle: 'Alimentos Tradicionales de Nayarit',
    iconName: 'utensils',
    bullets: [
      '• Maíz Criollo Sagrado y Tortillas Ceremoniales de Comal',
      '• Caldo de Toro Sagrado y Tamales Totomoxtle de la Sierra',
      '• Tejuino Ritual Fermentado y Perruri de Semillas Tostadas'
    ],
    description: '• Maíz Criollo Sagrado y Tortillas de Comal\n• Caldo de Toro Ceremonial y Tamales Totomoxtle\n• Tejuino Ritual y Perruri de Semillas'
  },
  {
    id: 'fiestas',
    name: 'Pabellón de Fiestas y Ritos',
    subtitle: 'Ceremonias de la Sierra',
    iconName: 'sparkles',
    bullets: [
      '• Fiesta del Tambor: Protección y Consagración de la Niñez',
      '• Tatei Neixa: Danza de Bendición de los Primeros Frutos',
      '• Hikuri Neixa: Danza Sagrada del Peyote en el Kalihuey'
    ],
    description: '• Fiesta del Tambor: Protección de la Niñez\n• Tatei Neixa: Bendición de Primeros Frutos\n• Hikuri Neixa: Danza Sagrada del Peyote'
  }
];

/**
 * ============================================================================
 * 👩‍💻 SUBCOMPONENTE 6: DeveloperCard
 * ============================================================================
 * Tarjeta informativa no interactiva de un integrante del equipo de desarrollo
 * (muestra avatar genérico, nombre, correo electrónico y usuario de GitHub).
 * Los campos vacíos se rellenan amablemente con "Por definir".
 */
// Ancho estándar en metros de cada tarjeta de desarrollador en la cuadrícula 2×2.
const DEVELOPER_CARD_WIDTH = 2.90;
// Calculamos un tamaño de fuente único para todos los nombres: el mayor tamaño posible (entre 0.105 y 0.15 m)
// con el que el nombre más largo del equipo `DEVELOPERS` quepa en un solo renglón sin cortarse.
const DEVELOPER_NAME_SIZE = Math.min(
  0.15,
  Math.max(0.105, (DEVELOPER_CARD_WIDTH - 0.74) / (Math.max(...DEVELOPERS.map((d) => (d.name || '').length), 12) * 0.5))
);

function DeveloperCard({ developer, index, position = [0, 0, 0], width = DEVELOPER_CARD_WIDTH, height = 1.10 }) {
  // Texto de respaldo cuando algún campo del integrante no está capturado todavía.
  const pending = 'Por definir';
  // Nombre del desarrollador o una etiqueta numerada por defecto ("Integrante 1", "Integrante 2"...).
  const name = developer?.name || `Integrante ${index + 1}`;
  // Filas de contacto que renderizaremos debajo del nombre con su ícono correspondiente.
  const rows = [
    { icon: 'mail', text: developer?.email || pending },
    { icon: 'github', text: developer?.github ? `github.com/${developer.github}` : pending }
  ];
  // Coordenada X donde arrancan todos los textos alineados a la izquierda (dejando 0.62 m para el avatar).
  const left = -width / 2 + 0.62;
  // Ancho máximo disponible para el nombre sin invadir el margen derecho.
  const nameMaxWidth = width - 0.74;

  return (
    <group position={position}>
      {/* Borde exterior dorado (3 cm más ancho y alto que la tarjeta, colocado 2 mm atrás) */}
      <mesh position={[0, 0, -0.002]}>
        <planeGeometry args={[width + 0.03, height + 0.03]} />
        <meshBasicMaterial color="#d4af37" />
      </mesh>
      {/* Fondo interior claro de cantera/marfil */}
      <mesh position={[0, 0, -0.001]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#fbf7ee" />
      </mesh>

      {/* Ícono de perfil de usuario a la izquierda de la tarjeta */}
      <LucideVRIcon
        name="user"
        size={0.40}
        color={UNIFIED_ICON_COLOR}
        position={[-width / 2 + 0.32, 0.02, 0.003]}
        strokeWidth={2.4}
      />

      {/* Nombre completo del desarrollador */}
      <Text
        position={[left, 0.30, 0.004]}
        fontSize={DEVELOPER_NAME_SIZE}
        color="#1c1917"
        anchorX="left"
        anchorY="middle"
        maxWidth={nameMaxWidth}
      >
        {name}
      </Text>

      {/* Iteramos las filas de contacto (correo y GitHub), bajando 30 cm por cada fila (`-0.04 - i * 0.30`) */}
      {rows.map((row, i) => (
        <group key={row.icon} position={[left, -0.04 - i * 0.30, 0.004]}>
          <LucideVRIcon name={row.icon} size={0.14} color={UNIFIED_ICON_COLOR} position={[0.07, 0, 0]} strokeWidth={2.4} />
          <Text
            position={[0.22, 0, 0]}
            fontSize={0.118}
            // Si el dato está pendiente usamos gris suave; si existe, carbón oscuro de alto contraste.
            color={row.text === pending ? '#a8a29e' : '#44403c'}
            anchorX="left"
            anchorY="middle"
            maxWidth={width - 0.98}
          >
            {row.text}
          </Text>
        </group>
      ))}
    </group>
  );
}

/**
 * ============================================================================
 * 🟧 SUBCOMPONENTE 7: DashboardTile
 * ============================================================================
 * Tarjeta-botón interactiva de gran formato usada en el menú principal y en la
 * vista "Acerca de / Referencias".
 *
 * ¿Cómo funciona la interacción dual (2D ratón + VR mirada)?
 * 1. En 2D / ratón: R3F dispara `onClick` y `onPointerOver` directamente sobre `<mesh>`.
 * 2. En VR (Gaze Fuse): el raycaster central del museo necesita saber qué mallas son
 *    "clicables". Por eso en `useEffect` guardamos `{ id, onClick, onSelect }` en
 *    `mesh.userData` y registramos la malla con `registerMesh(mesh)`.
 *    Cuando el visitante fija la vista en este botón, el padre pasa `hoveredId === id`
 *    y un `fuseProgress` de 0 a 1 que llena la barra de progreso inferior.
 */
function DashboardTile({
  id,
  title,
  iconName,
  accentColor = UNIFIED_ICON_COLOR,
  width = 1.80,
  height = 0.88,
  iconSize = 0.26,
  titleSize = 0.125,
  position = [0, 0, 0],
  onClick,
  registerMesh,
  unregisterMesh,
  hoveredId,
  fuseProgress = 0
}) {
  // Referencia directa al objeto `THREE.Mesh` de la superficie clicable del botón.
  const meshRef = useRef();
  // Verdadero cuando el raycaster (mirada VR o cursor central) está apuntando justo a esta tarjeta.
  const isHovered = hoveredId === id;

  // Registramos la malla en el raycaster global al montar (y la desregistramos al desmontar para no dejar fantasmas).
  useEffect(() => {
    const mesh = meshRef.current;
    if (mesh) {
      // `userData` es el diccionario libre que Three.js ofrece en cada objeto 3D para colgar metadatos propios.
      mesh.userData = { id, onClick, onSelect: onClick };
      if (registerMesh) registerMesh(mesh);
    }
    return () => {
      if (mesh && unregisterMesh) unregisterMesh(mesh);
    };
  }, [id, onClick, registerMesh, unregisterMesh]);

  // Manejador de clic directo (ratón / pantalla táctil).
  const handleClick = (e) => {
    // `stopPropagation` evita que el clic traspase hacia mallas detrás del panel.
    e.stopPropagation?.();
    try {
      // Sonido táctil de confirmación; envuelto en try/catch porque algunos navegadores bloquean audio antes del primer gesto.
      SoundFX.playClick();
    } catch (_err) {
      // Audio playback best-effort
    }
    if (onClick) onClick();
  };

  // Manejador cuando el puntero entra sobre la tarjeta: reproduce un sonido sutil de hover.
  const handlePointerOver = (e) => {
    e.stopPropagation?.();
    try {
      SoundFX.playHover();
    } catch (_err) {
      // Audio playback best-effort
    }
  };

  // Paleta de colores unificada de botón (naranja cálido en reposo, más vivo en hover y marco azul `HOVER_BLUE` al apuntar)
  // para que el visitante reconozca al instante que estas tarjetas son botones presionables.
  const bgIdle = BUTTON_COLORS.bg;
  const bgHover = BUTTON_COLORS.bgHover;
  const currentBg = isHovered ? bgHover : bgIdle;
  const borderColor = isHovered ? HOVER_BLUE : BUTTON_COLORS.border;

  // Centrado vertical dinámico y proporcionado del ícono (parte superior) y del título (parte inferior).
  const iconY = height * 0.16;
  const titleY = -height * 0.22;

  return (
    <group position={position}>
      {/* Sombra proyectada detrás de la tarjeta para darle volumen y aspecto claro de botón */}
      <ButtonShadow width={width} height={height} offset={0.045} spread={0.1} opacity={0.42} />

      {/* Marco exterior: en reposo es borde sutil; al apuntarlo se vuelve azul brillante (`HOVER_BLUE`) y crece a 6 cm extra */}
      <mesh position={[0, 0, -0.001]}>
        <planeGeometry args={[width + (isHovered ? 0.06 : 0.030), height + (isHovered ? 0.06 : 0.030)]} />
        <meshBasicMaterial color={borderColor} />
      </mesh>

      {/* Superficie principal del botón (actúa como colisionador tanto para el ratón como para el raycaster VR) */}
      <mesh
        ref={meshRef}
        onPointerDown={(e) => e.stopPropagation?.()}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        position={[0, 0, 0]}
      >
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={currentBg} toneMapped={false} />
      </mesh>



      {/* Barra de progreso de Gaze Fuse (aparece en la base del botón mientras el usuario mantiene la mirada fija en VR) */}
      {isHovered && fuseProgress > 0 && (
        <group position={[0, -height / 2 + 0.026, 0.005]}>
          {/* Carril de fondo de la barra (90% del ancho de la tarjeta) */}
          <mesh position={[0, 0, 0]}>
            <planeGeometry args={[width * 0.90, 0.024]} />
            <meshBasicMaterial color="#e7dec8" />
          </mesh>
          {/* Barra rellena que crece de izquierda a derecha: al escalar en X (`scale={[fuseProgress, 1, 1]}`) desplazamos X hacia la izquierda para anclar el origen izquierdo */}
          <mesh
            position={[-((width * 0.90) * (1 - fuseProgress)) / 2, 0, 0.001]}
            scale={[fuseProgress, 1, 1]}
          >
            <planeGeometry args={[width * 0.90, 0.022]} />
            <meshBasicMaterial color={accentColor} />
          </mesh>
        </group>
      )}

      {/* Ícono Lucide vectorial nítido en alta resolución */}
      <LucideVRIcon
        name={iconName}
        size={iconSize}
        color={BUTTON_COLORS.text}
        position={[0, iconY, 0.004]}
        strokeWidth={2.6}
      />

      {/* Título de la opción con tamaño amplio para legibilidad en VR y adultos mayores */}
      <Text
        position={[0, titleY, 0.005]}
        fontSize={titleSize}
        color={BUTTON_COLORS.text}
        anchorX="center"
        anchorY="middle"
        maxWidth={width * 0.92}
        textAlign="center"
        lineHeight={1.12}
      >
        {title}
      </Text>
    </group>
  );
}

/**
 * ============================================================================
 * 🏛️ COMPONENTE PRINCIPAL: WixarikaWelcomeDashboard
 * ============================================================================
 * Menú Principal Flotante Único del Museo Virtual Wixárika (BiblioVR).
 *
 * Ubicación en el mundo 3D:
 * - Por defecto está en el cuadrante Sur (`+Z = 3.75 m`), elevado a `Y = 2.30 m`
 *   y rotado 180° en Y (`Math.PI` radianes) para mirar hacia el centro donde se
 *   encuentra parado el visitante.
 * - Escala monumental: `6.40 m × 3.50 m` en vistas estándar, y se expande
 *   automáticamente a `7.60 m × 4.30 m` al abrir la Sala Audiovisual (`videos`).
 *
 * Props clave:
 * - position / rotation: ubicación y orientación 3D en metros y radianes.
 * - initialView: vista con la que se abre el tablero ('home', 'about', etc.).
 * - videos / books / stations: catálogos opcionales (tienen valores por defecto).
 * - onToggleAudio / onSelectStation / onClose: callbacks hacia la escena padre.
 * - registerMesh / unregisterMesh: registro de mallas para el raycaster VR.
 * - hoveredId / fuseProgress: estado en vivo de la mirada/puntero del visitante.
 * - vrMode: indica si el usuario está en visor VR (`true`) o en pantalla 2D (`false`)
 *   para adaptar los mensajes de ayuda.
 */
export function WixarikaWelcomeDashboard({
  position = [0, 2.30, 3.75],
  rotation = [0, Math.PI, 0],
  initialView = 'home',
  stations: _stations = DEFAULT_CULTURAL_STATIONS,
  videos = DEFAULT_WIXARIKA_VIDEOS,
  books: _books = DEFAULT_WIXARIKA_BOOKS,
  onToggleAudio,
  onRecenter: _onRecenter,
  onSelectStation,
  onClose,
  registerMesh,
  unregisterMesh,
  hoveredId,
  fuseProgress = 0,
  vrMode = false
}) {
  // Referencia al plano principal de fondo del dashboard para registrarlo como escudo bloqueador.
  const dashboardBgMeshRef = useRef();

  // Efecto: registramos el fondo del menú principal como bloqueador de raycast (`isBlocker: true`).
  // ¿Por qué es tan importante? Porque detrás del menú flotante hay cuadros de la galería;
  // si el rayo de la mirada o del clic atravesara el tablero, el usuario abriría sin querer
  // un cuadro oculto detrás del menú.
  useEffect(() => {
    const mesh = dashboardBgMeshRef.current;
    if (mesh) {
      mesh.userData = {
        id: 'dashboard-backdrop-blocker',
        isBlocker: true
      };
      registerMesh?.(mesh);
    }
    // Al cerrarse el menú, desregistramos el bloqueador para que los cuadros vuelvan a ser clicables.
    return () => {
      if (mesh) unregisterMesh?.(mesh);
    };
  }, [registerMesh, unregisterMesh]);

  // --------------------------------------------------------------------------
  // 🧭 1. ESTADO DE NAVEGACIÓN INTERNA Y DIMENSIONES DEL TABLERO
  // --------------------------------------------------------------------------
  // Controla cuál de las 7 sub-vistas está activa dentro del mismo tablero:
  // 'home' | 'about' | 'references_detail' | 'videos' | 'books' | 'developers' | 'manual'
  const [currentView, setCurrentView] = useState(initialView);
  // La Sala Audiovisual usa un contenedor más grande (7.60 × 4.30 m) para albergar una pantalla de 5.20 m.
  const isVideoView = currentView === 'videos';
  const panelWidth = isVideoView ? 7.60 : 6.40;
  const panelHeight = isVideoView ? 4.30 : 3.50;
  // `panelLayout` calcula nuestra cuadrícula común en metros: barra superior (botón Menú | título centrado | X)
  // y zona de cuerpo (`layout.body`), garantizando que Menú y X compartan la misma fila sin superponerse.
  const layout = panelLayout(panelWidth, panelHeight);
  // Estado booleano que refleja si la música ambiental del museo está sonando actualmente.
  const [isAudioActive, setIsAudioActive] = useState(false);

  // Sincronizar vista si el componente padre cambia `initialView` desde afuera (ej. abrir directo en 'about').
  useEffect(() => {
    if (initialView) {
      setCurrentView(initialView);
    }
  }, [initialView]);

  // Cierra el dashboard, reproduce clic, reinicia la vista a 'home' y avisa al componente padre.
  const handleClose = useCallback(() => {
    SoundFX.playClick();
    setCurrentView('home');
    onClose?.();
  }, [onClose]);

  // --------------------------------------------------------------------------
  // 📚 2. ESTADO Y CARGA DE LIBROS (SUPABASE + RESPALDO LOCAL)
  // --------------------------------------------------------------------------
  // Arrancamos inmediatamente con los libros locales para que la interfaz nunca se vea vacía.
  const [loadedBooks, setLoadedBooks] = useState(_books || DEFAULT_WIXARIKA_BOOKS);
  // Índice del libro que el visitante está leyendo en este momento (0 = primero de la lista).
  const [bookIndex, setBookIndex] = useState(0);

  // Efecto que corre una sola vez al montar (`[]`): consulta Supabase para traer el catálogo actualizado.
  // Usa `AbortController` para cancelar limpiamente la petición HTTP si el usuario cierra el menú antes de que responda.
  useEffect(() => {
    const abortCtrl = new AbortController();
    fetchRecommendedBooks(abortCtrl.signal).then((remoteBooks) => {
      // Solo reemplazamos el catálogo local si Supabase devolvió al menos un libro válido.
      if (remoteBooks && remoteBooks.length > 0) {
        setLoadedBooks(remoteBooks);
      }
    });
    return () => abortCtrl.abort();
  }, []);

  // Total de libros disponibles y el libro activo (con triple respaldo seguro para evitar `undefined`).
  const totalBooks = loadedBooks.length;
  const currentBook = loadedBooks[bookIndex] || loadedBooks[0] || DEFAULT_WIXARIKA_BOOKS[0];

  // Retroceder al libro anterior con aritmética modular circular:
  // sumar `totalBooks` antes del `%` evita índices negativos (si estabas en 0, saltas al último libro).
  const handlePrevBook = useCallback(() => {
    SoundFX.playClick();
    setBookIndex((prev) => (prev - 1 + totalBooks) % totalBooks);
  }, [totalBooks]);

  // Avanzar al siguiente libro de forma circular (al llegar al último, vuelve al 0).
  const handleNextBook = useCallback(() => {
    SoundFX.playClick();
    setBookIndex((prev) => (prev + 1) % totalBooks);
  }, [totalBooks]);

  // --------------------------------------------------------------------------
  // 🎬 3. ESTADO DE VIDEOS CULTURALES Y AUDIO AMBIENTAL
  // --------------------------------------------------------------------------
  // Índice del video documental seleccionado y resolución preferida ('720p' por defecto).
  const [videoIndex, setVideoIndex] = useState(0);
  const [videoQuality, setVideoQuality] = useState('720p');

  // Video actual en reproducción y cantidad total de videos en la lista.
  const currentVideo = videos[videoIndex] || videos[0];
  const totalVideos = videos.length;

  // Nos suscribimos a los cambios de estado del audio ambiental en `SoundFX`.
  // Así el ícono de bocina siempre dice la verdad, incluso si un video pausó la música automáticamente.
  // `subscribeAmbient` devuelve su propia función de desuscripción, que React ejecutará al desmontar.
  useEffect(() => SoundFX.subscribeAmbient(setIsAudioActive), []);

  // Alterna la música ambiental delegando en `onToggleAudio` si el padre lo pasó, o directamente en `SoundFX`.
  const handleToggleAudio = useCallback(() => {
    SoundFX.playClick();
    if (onToggleAudio) onToggleAudio();
    else SoundFX.toggleAmbient();
  }, [onToggleAudio]);

  // Navegación circular hacia el video anterior / siguiente.
  const handlePrevVideo = useCallback(() => {
    SoundFX.playClick();
    setVideoIndex((prev) => (prev - 1 + totalVideos) % totalVideos);
  }, [totalVideos]);

  const handleNextVideo = useCallback(() => {
    SoundFX.playClick();
    setVideoIndex((prev) => (prev + 1) % totalVideos);
  }, [totalVideos]);

  // Regresa a la portada del menú principal y notifica al padre (`onSelectStation('home')`).
  const handleReturnHome = useCallback(() => {
    SoundFX.playClick();
    setCurrentView('home');
    onSelectStation?.('home');
  }, [onSelectStation]);

  // Regresa desde Referencias Detalle, Desarrolladores o Manual hacia la pantalla índice "Referencias / Acerca de".
  const handleReturnToAbout = useCallback(() => {
    SoundFX.playClick();
    setCurrentView('about');
  }, []);

  // Abre la vista del equipo de Desarrolladores.
  const handleOpenDevelopers = useCallback(() => {
    setCurrentView('developers');
  }, []);

  // Abre la vista del Manual de Uso.
  const handleOpenManual = useCallback(() => {
    setCurrentView('manual');
  }, []);

  // --------------------------------------------------------------------------
  // 🔗 4. DIÁLOGO DE CONFIRMACIÓN ANTES DE ABRIR ENLACES EXTERNOS
  // --------------------------------------------------------------------------
  // Guarda `{ url, title }` cuando el visitante pulsa "Ver fuente", mostrando un aviso antes de salir de BiblioVR.
  const [pendingLink, setPendingLink] = useState(null);
  // Si el usuario cambia de vista mientras el aviso estaba abierto, lo cerramos automáticamente.
  useEffect(() => {
    setPendingLink(null);
  }, [currentView]);
  // Al confirmar "Abrir fuente", limpiamos el modal y abrimos la URL en el navegador con `openExternalLink`.
  const handleConfirmLink = useCallback(() => {
    const target = pendingLink?.url;
    setPendingLink(null);
    if (target) openExternalLink(target);
  }, [pendingLink]);
  // Al pulsar "Cancelar", simplemente cerramos el aviso.
  const handleCancelLink = useCallback(() => setPendingLink(null), []);
  // Referencia al velo oscuro detrás del modal de confirmación para bloquear raycasts hacia los botones de abajo.
  const linkBlockerRef = useRef();
  useEffect(() => {
    const mesh = linkBlockerRef.current;
    if (!pendingLink || !mesh) return undefined;
    mesh.userData = { id: 'link-confirm-blocker', isBlocker: true };
    registerMesh?.(mesh);
    return () => unregisterMesh?.(mesh);
  }, [pendingLink, registerMesh, unregisterMesh]);

  // --------------------------------------------------------------------------
  // 📖 5. ESTADO Y PAGINACIÓN DE LA VISTA DE REFERENCIAS (2 CARDS POR PÁGINA)
  // --------------------------------------------------------------------------
  // Categoría activa ('deidades', 'gastronomia', 'fiestas' o 'videos') y página actual (empieza en 0).
  const [activeRefCategory, setActiveRefCategory] = useState('deidades');
  const [refPageIndex, setRefPageIndex] = useState(0);

  // Obtenemos todas las referencias de la categoría elegida.
  const refItems = WIXARIKA_REFERENCES[activeRefCategory] || [];
  // Calculamos cuántas páginas hay mostrando 2 tarjetas por página (`Math.ceil` redondea hacia arriba; mínimo 1).
  const totalRefPages = Math.max(1, Math.ceil(refItems.length / 2));
  // Extraemos con `.slice(inicio, fin)` solo las 1 o 2 tarjetas correspondientes a la página actual.
  const currentRefItems = refItems.slice(refPageIndex * 2, refPageIndex * 2 + 2);

  // Navegación circular entre páginas de referencias.
  const handlePrevRefPage = useCallback(() => {
    SoundFX.playClick();
    setRefPageIndex((prev) => (prev - 1 + totalRefPages) % totalRefPages);
  }, [totalRefPages]);

  const handleNextRefPage = useCallback(() => {
    SoundFX.playClick();
    setRefPageIndex((prev) => (prev + 1) % totalRefPages);
  }, [totalRefPages]);

  // Al elegir una categoría desde la vista 'about', activamos esa categoría, reiniciamos a página 0 y abrimos el detalle.
  const handleOpenRefCategory = useCallback((category) => {
    SoundFX.playClick();
    setActiveRefCategory(category);
    setRefPageIndex(0);
    setCurrentView('references_detail');
  }, []);

  // Calculamos con una IIFE (función autoejecutable) la cuadrícula vertical de la vista de Referencias:
  // - Fila 1 (`cards`, '1fr'): ocupa todo el espacio flexible disponible para las 2 tarjetas.
  // - Fila 2 (`nav`, 0.40 m): reserva 40 cm abajo para las flechas de paginación.
  // - `cardScale`: si el espacio disponible es menor que la altura base de 2.40 m, escala suavemente las tarjetas para que nunca se salgan.
  const refRows = (() => {
    const [cards, nav] = gridRows(layout.body.height, ['1fr', 0.40], { gap: 0.10, padStart: 0.02, padEnd: 0.02 })
      .map((r) => ({ ...r, y: r.y + layout.body.y }));
    return { cards, nav, cardScale: Math.min(1, cards.height / 2.40) };
  })();

  // --------------------------------------------------------------------------
  // 🎨 6. RENDERIZADO 3D DEL CONTENEDOR BASE + TODAS LAS SUB-VISTAS
  // --------------------------------------------------------------------------
  return (
    // `<group>` raíz: posiciona y rota todo el tablero monumental como una sola unidad en la escena 3D.
    <group position={position} rotation={rotation}>
      {/* 1. Marco exterior de madera de nogal ceremonial (8 cm más grande que el panel, 3 mm atrás en Z) */}
      <mesh position={[0, 0, -0.003]}>
        <planeGeometry args={[panelWidth + 0.08, panelHeight + 0.08]} />
        <meshBasicMaterial color="#5c381e" />
      </mesh>

      {/* 2. Bisel perimetral de oro bruñido (3 cm más grande que el panel, 2 mm atrás en Z) */}
      <mesh position={[0, 0, -0.002]}>
        <planeGeometry args={[panelWidth + 0.03, panelHeight + 0.03]} />
        <meshBasicMaterial color="#c69214" />
      </mesh>

      {/* 3. Superficie principal de Cantera Clara / Marfil (bloquea raycast y clics hacia cuadros detrás) */}
      <mesh
        ref={dashboardBgMeshRef}
        position={[0, 0, 0]}
        onPointerDown={(e) => e.stopPropagation?.()}
        onClick={(e) => e.stopPropagation?.()}
      >
        <planeGeometry args={[panelWidth, panelHeight]} />
        {/* Ligera transparencia (opacity 0.97) para integrarse con elegancia al ambiente del Kalihuey */}
        <meshBasicMaterial color="#faf6eb" transparent opacity={0.97} side={THREE.DoubleSide} />
      </mesh>


      {/* Botón Badge de Cierre con cruz 'x' en la esquina superior derecha, siempre visible en todas las sub-vistas */}
      <BadgeCloseButton
        id="btn-dash-close-top"
        size={CLOSE_BUTTON_SIZE}
        position={[layout.close.x, layout.close.y, 0.01]}
        onClick={handleClose}
        registerMesh={registerMesh}
        unregisterMesh={unregisterMesh}
        hoveredId={hoveredId}
        fuseProgress={fuseProgress}
      />

      {/* ===================================================================== */}
      {/* VISTA A: MENÚ PRINCIPAL (LIBROS Y VIDEOS + BOTÓN DE AUDIO)            */}
      {/* Renderizado condicional: solo se monta en 3D cuando `currentView === 'home'`. */}
      {/* Todo el contenido se adelanta 5 mm (`z = 0.005`) sobre el fondo de cantera.   */}
      {/* ===================================================================== */}
      {currentView === 'home' && (
        <group position={[0, 0, 0.005]}>
          {/* Cabecera Monumental del Dashboard: brújula ceremonial, título y biblioteca sede */}
          <group position={[0, 0.98, 0]}>
            {/* Ícono de brújula arriba del título principal */}
            <LucideVRIcon
              name="compass"
              size={0.28}
              color={UNIFIED_ICON_COLOR}
              position={[0, 0.28, 0]}
              strokeWidth={2.6}
            />

            {/* Título principal del museo con letra grande (22 cm) para lectura inmediata en VR */}
            <Text
              position={[0, 0.00, 0]}
              fontSize={0.220}
              color="#1c1917"
              anchorX="center"
              anchorY="middle"
              maxWidth={panelWidth * 0.94}
              textAlign="center"
            >
              MUSEO VIRTUAL WIXÁRIKA
            </Text>

            {/* Subtítulo institucional de la biblioteca anfitriona */}
            <Text
              position={[0, -0.26, 0]}
              fontSize={0.130}
              color="#78350f"
              anchorX="center"
              anchorY="middle"
              maxWidth={panelWidth * 0.94}
              textAlign="center"
            >
              BIBLIOTECA SOLÓN ARGÜELLO
            </Text>
          </group>

          {/* Línea divisoria dorada ceremonial que separa la cabecera de los botones principales */}
          <mesh position={[0, 0.52, 0]}>
            <planeGeometry args={[panelWidth * 0.88, 0.008]} />
            <meshBasicMaterial color="#d4af37" side={THREE.DoubleSide} />
          </mesh>

          {/* Dos tarjetas-botón monumentales: Libros Recomendados (izquierda) y Videos Culturales (derecha) */}
          {/* Mantener pocos botones y grandes reduce la carga cognitiva para visitantes y adultos mayores */}
          <group position={[0, -0.18, 0]}>
            {/* Tarjeta izquierda (X = -1.40 m): cambia la vista interna a 'books' */}
            <DashboardTile
              key="btn-dash-books"
              id="btn-dash-books"
              title="Libros Recomendados"
              iconName="book-open"
              accentColor={UNIFIED_ICON_COLOR}
              width={2.30}
              height={1.25}
              iconSize={0.34}
              titleSize={0.155}
              position={[-1.40, 0, 0]}
              onClick={() => setCurrentView('books')}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />

            {/* Tarjeta derecha (X = +1.40 m): cambia la vista interna a 'videos' y agranda el tablero */}
            <DashboardTile
              key="btn-dash-videos"
              id="btn-dash-videos"
              title="Videos Culturales"
              iconName="video"
              accentColor={UNIFIED_ICON_COLOR}
              width={2.30}
              height={1.25}
              iconSize={0.34}
              titleSize={0.155}
              position={[1.40, 0, 0]}
              onClick={() => setCurrentView('videos')}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
          </group>

          {/* Pie de página: instrucción de interacción adaptada a VR o 2D (izquierda) y botón de Audio (derecha) */}
          <group position={[0, -1.38, 0]}>
            {/* Ícono de ojo que refuerza visualmente la instrucción de mirar/apuntar */}
            <LucideVRIcon
              name="eye"
              size={0.135}
              color={UNIFIED_ICON_COLOR}
              position={[-2.80, 0, 0.002]}
              strokeWidth={2.4}
            />
            {/* Texto de ayuda condicional según `vrMode` (visor vs computadora) */}
            <Text
              position={[-2.62, 0, 0]}
              fontSize={0.118}
              color="#78350f"
              anchorX="left"
              anchorY="middle"
              maxWidth={3.30}
              textAlign="left"
            >
              {vrMode
                ? 'Mira 2 segundos o pulsa el botón del visor para elegir'
                : 'Apunta con el punto central y haz clic para elegir'}
            </Text>

            {/* Botón compacto de encendido/apagado de música ambiental (cambia de ícono volume-2 / volume-x) */}
            <WixarikaVRButton
              id="btn-dash-audio"
              label={undefined}
              iconName={isAudioActive ? 'volume-2' : 'volume-x'}
              variant="cantera"
              active={isAudioActive}
              width={0.56}
              height={0.42}
              position={[2.62, 0, 0.004]}
              onClick={handleToggleAudio}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
          </group>
        </group>
      )}

      {/* ===================================================================== */}
      {/* VISTA B: ACERCA DE — REFERENCIAS (2×2) | SOBRE EL MUSEO (2 TARJETAS)   */}
      {/* Índice maestro de fuentes culturales (izquierda) e información del    */}
      {/* proyecto: Desarrolladores y Manual de uso (derecha).                  */}
      {/* ===================================================================== */}
      {currentView === 'about' && (
        <group position={[0, 0, 0.005]}>
          {/* Barra Superior alineada con `layout.header.y`: botón Volver al Menú + título centrado */}
          <group position={[0, layout.header.y, 0]}>
            <WixarikaVRButton
              id="btn-ref-back-top"
              label="Menú"
              iconName="arrow-left"
              variant="cantera"
              width={MENU_BUTTON_SIZE[0]}
              height={MENU_BUTTON_SIZE[1]}
              position={[layout.menu.x, 0, 0]}
              onClick={handleReturnHome}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            {/* Título de la vista respetando `layout.titleCenteredWidth` para no chocar con Menú ni con X */}
            <Text
              position={[0, 0, 0]}
              fontSize={0.210}
              color="#1c1917"
              anchorX="center"
              anchorY="middle"
              maxWidth={layout.titleCenteredWidth}
              textAlign="center"
            >
              REFERENCIAS
            </Text>
          </group>

          {/* Encabezados de las dos columnas: izquierda (Referencias Culturales 2×2) y derecha (Sobre el Museo) */}
          <Text
            position={[-1.25, 0.98, 0]}
            fontSize={0.135}
            color="#78350f"
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.04}
          >
            REFERENCIAS CULTURALES
          </Text>
          <Text
            position={[1.80, 0.98, 0]}
            fontSize={0.135}
            color="#78350f"
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.04}
          >
            SOBRE EL MUSEO
          </Text>

          {/* Línea divisoria vertical dorada (2.20 m de alto) que separa ambas columnas en X = +0.55 */}
          <mesh position={[0.55, -0.10, 0]}>
            <planeGeometry args={[0.008, 2.20]} />
            <meshBasicMaterial color="#d4af37" side={THREE.DoubleSide} />
          </mesh>

          {/* Rejilla de 6 botones interactivos: 4 categorías de referencias (2×2) + 2 opciones institucionales */}
          <group>
            {/* Categoría 1 (fila superior izquierda): Deidades */}
            <DashboardTile
              key="btn-ref-deidades"
              id="btn-ref-deidades"
              title="Deidades"
              iconName="sun"
              accentColor={UNIFIED_ICON_COLOR}
              width={1.55}
              height={0.92}
              iconSize={0.26}
              titleSize={0.13}
              position={[-2.10, 0.30, 0]}
              onClick={() => handleOpenRefCategory('deidades')}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
            {/* Categoría 2 (fila superior centro-izquierda): Gastronomía */}
            <DashboardTile
              key="btn-ref-gastronomia"
              id="btn-ref-gastronomia"
              title="Gastronomía"
              iconName="utensils"
              accentColor={UNIFIED_ICON_COLOR}
              width={1.55}
              height={0.92}
              iconSize={0.26}
              titleSize={0.13}
              position={[-0.40, 0.30, 0]}
              onClick={() => handleOpenRefCategory('gastronomia')}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
            {/* Categoría 3 (fila inferior izquierda): Fiestas */}
            <DashboardTile
              key="btn-ref-fiestas"
              id="btn-ref-fiestas"
              title="Fiestas"
              iconName="sparkles"
              accentColor={UNIFIED_ICON_COLOR}
              width={1.55}
              height={0.92}
              iconSize={0.26}
              titleSize={0.13}
              position={[-2.10, -0.72, 0]}
              onClick={() => handleOpenRefCategory('fiestas')}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
            {/* Categoría 4 (fila inferior centro-izquierda): Videos */}
            <DashboardTile
              key="btn-ref-videos"
              id="btn-ref-videos"
              title="Videos"
              iconName="video"
              accentColor={UNIFIED_ICON_COLOR}
              width={1.55}
              height={0.92}
              iconSize={0.26}
              titleSize={0.13}
              position={[-0.40, -0.72, 0]}
              onClick={() => handleOpenRefCategory('videos')}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
            {/* Columna derecha superior: abre la ficha de Desarrolladores */}
            <DashboardTile
              key="btn-ref-developers"
              id="btn-ref-developers"
              title="Desarrolladores"
              iconName="users"
              accentColor={UNIFIED_ICON_COLOR}
              width={2.1}
              height={0.92}
              iconSize={0.26}
              titleSize={0.13}
              position={[1.80, 0.30, 0]}
              onClick={handleOpenDevelopers}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
            {/* Columna derecha inferior: abre el Manual de uso */}
            <DashboardTile
              key="btn-ref-manual"
              id="btn-ref-manual"
              title="Manual de uso"
              iconName="help-circle"
              accentColor={UNIFIED_ICON_COLOR}
              width={2.1}
              height={0.92}
              iconSize={0.26}
              titleSize={0.13}
              position={[1.80, -0.72, 0]}
              onClick={handleOpenManual}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
          </group>

          {/* Pie de página con guía de interacción adaptada al dispositivo (VR o 2D) */}
          <group position={[0, -1.35, 0]}>
            <group position={[-2.20, 0, 0]}>
              <LucideVRIcon
                name="eye"
                size={0.135}
                color={UNIFIED_ICON_COLOR}
                position={[0, 0, 0.002]}
                strokeWidth={2.4}
              />
            </group>
            <Text
              position={[0.12, 0, 0]}
              fontSize={0.122}
              color="#78350f"
              anchorX="center"
              anchorY="middle"
              maxWidth={panelWidth * 0.78}
              textAlign="center"
            >
              {vrMode
                ? 'Fija tu mirada durante 2 segundos o pulsa el botón para interactuar'
                : 'Apunta con el punto central y haz clic para interactuar'}
            </Text>
          </group>
        </group>
      )}

      {/* ===================================================================== */}
      {/* VISTA G: MANUAL DE USO (2D | VR), MISMOS TEXTOS QUE LOS TUTORIALES    */}
      {/* Reutiliza directamente los arreglos `TUTORIAL_2D_MOUSE_STEPS` y       */}
      {/* `VR_TUTORIAL_STEPS` para que si cambia un tutorial, el manual se      */}
      {/* actualice automáticamente sin duplicar textos.                        */}
      {/* ===================================================================== */}
      {currentView === 'manual' && (
        <group position={[0, 0, 0.005]}>
          {/* Barra superior con botón de retorno a 'about' y título MANUAL DE USO */}
          <group position={[0, layout.header.y, 0]}>
            <WixarikaVRButton
              id="btn-manual-back-top"
              label="Menú"
              iconName="arrow-left"
              variant="cantera"
              width={MENU_BUTTON_SIZE[0]}
              height={MENU_BUTTON_SIZE[1]}
              position={[layout.menu.x, 0, 0]}
              onClick={handleReturnToAbout}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />
            <Text
              position={[0, 0, 0]}
              fontSize={0.210}
              color="#1c1917"
              anchorX="center"
              anchorY="middle"
              maxWidth={layout.titleCenteredWidth}
              textAlign="center"
            >
              MANUAL DE USO
            </Text>
          </group>

          {/* Renderizamos dinámicamente las dos columnas ('2d' a la izquierda en X=-1.55 y 'vr' a la derecha en X=+1.55) */}
          {[
            {
              key: '2d',
              x: -1.55,
              icon: 'eye',
              title: 'EXPERIENCIA 2D',
              subtitle: 'Computadora o celular',
              // Combinamos los pasos de ratón con la línea táctil para celular usando spread (`...`)
              lines: [...TUTORIAL_2D_MOUSE_STEPS, MANUAL_TOUCH_LINE]
            },
            {
              key: 'vr',
              x: 1.55,
              icon: 'compass',
              title: 'EXPERIENCIA VR',
              subtitle: 'Con visor',
              lines: VR_TUTORIAL_STEPS
            }
          ].map((col) => (
            <group key={col.key} position={[col.x, 0, 0]}>
              {/* Ícono y encabezados de la columna */}
              <LucideVRIcon name={col.icon} size={0.20} color={UNIFIED_ICON_COLOR} position={[-1.30, 0.96, 0.002]} strokeWidth={2.4} />
              <Text position={[-1.14, 0.99, 0]} fontSize={0.16} color="#1c1917" anchorX="left" anchorY="middle">
                {col.title}
              </Text>
              <Text position={[-1.14, 0.78, 0]} fontSize={0.12} color="#78350f" anchorX="left" anchorY="middle">
                {col.subtitle}
              </Text>
              {/* Lista numerada de instrucciones con amplio interlineado (1.5) para facilitar la lectura */}
              <Text
                position={[-1.36, 0.58, 0]}
                fontSize={0.15}
                color="#1c1917"
                anchorX="left"
                anchorY="top"
                maxWidth={2.72}
                lineHeight={1.5}
              >
                {/* Pasos numerados (solo caracteres latinos básicos: un "•" obliga a troika a
                    descargar otra fuente y el bloque no aparece hasta tenerla, o nunca sin internet) */}
                {col.lines.map((line, i) => `${i + 1}.  ${line}`).join('\n')}
              </Text>
            </group>
          ))}

          {/* Línea divisoria vertical dorada justo al centro (X = 0) separando 2D y VR */}
          <mesh position={[0, -0.05, 0]}>
            <planeGeometry args={[0.008, 2.30]} />
            <meshBasicMaterial color="#d4af37" side={THREE.DoubleSide} />
          </mesh>

          {/* Pie común: recuerda cómo cerrar ventanas y cómo volver al menú principal en modo 2D */}
          <Text
            position={[0, -1.38, 0]}
            fontSize={0.122}
            color="#78350f"
            anchorX="center"
            anchorY="middle"
            maxWidth={panelWidth * 0.92}
            textAlign="center"
          >
            {vrMode
              ? 'La X de cada ventana la cierra.'
              : 'La X de cada ventana la cierra. Para cambiar de experiencia, usa el botón "Menú principal".'}
          </Text>
        </group>
      )}

      {/* ===================================================================== */}
      {/* VISTA F: DESARROLLADORES (4 INTEGRANTES CON CORREO Y GITHUB)          */}
      {/* ===================================================================== */}
      {currentView === 'developers' && (
        <group position={[0, 0, 0.005]}>
          {/* Barra superior con botón de regreso a 'about' y título DESARROLLADORES */}
          <group position={[0, layout.header.y, 0]}>
            <WixarikaVRButton
              id="btn-dev-back-top"
              label="Menú"
              iconName="arrow-left"
              variant="cantera"
              width={MENU_BUTTON_SIZE[0]}
              height={MENU_BUTTON_SIZE[1]}
              position={[layout.menu.x, 0, 0]}
              onClick={handleReturnToAbout}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            <Text
              position={[0, 0, 0]}
              fontSize={0.210}
              color="#1c1917"
              anchorX="center"
              anchorY="middle"
              maxWidth={layout.titleCenteredWidth}
              textAlign="center"
            >
              DESARROLLADORES
            </Text>
          </group>

          {/* Cuadrícula 2×2 de tarjetas de desarrolladores:
              - `i % 2 === 0` coloca pares (0 y 2) en la columna izquierda (-1.52) e impares (1 y 3) en la derecha (+1.52).
              - `i < 2` coloca los dos primeros en la fila superior (+0.62) y los siguientes en la inferior (-0.62). */}
          <group position={[0, -0.24, 0]}>
            {DEVELOPERS.slice(0, 4).map((dev, i) => (
              <DeveloperCard
                key={dev.id || i}
                developer={dev}
                index={i}
                position={[i % 2 === 0 ? -1.52 : 1.52, i < 2 ? 0.62 : -0.62, 0]}
              />
            ))}
          </group>
        </group>
      )}

      {/* ===================================================================== */}
      {/* AVISO DE SALIDA: CONFIRMAR ANTES DE ABRIR UNA FUENTE EXTERNA          */}
      {/* Modal 3D superpuesto (Z = +0.08 m, muy por delante de todo el panel)  */}
      {/* para que nadie salga por accidente de BiblioVR al mirar un botón.     */}
      {/* ===================================================================== */}
      {pendingLink && (
        <group position={[0, 0, 0.08]}>
          {/* Velo semitransparente azul nocturno que cubre todo el menú y bloquea el raycaster detrás */}
          <mesh ref={linkBlockerRef}>
            <planeGeometry args={[panelWidth, panelHeight]} />
            {/* `depthWrite={false}` evita artefactos de transparencia con elementos 3D cercanos */}
            <meshBasicMaterial color="#0B1A30" transparent opacity={0.55} depthWrite={false} />
          </mesh>
          {/* Caja central del diálogo de confirmación */}
          <group position={[0, 0.05, 0.01]}>
            {/* Borde ámbar exterior de la ventana modal */}
            <mesh position={[0, 0, -0.002]}>
              <planeGeometry args={[4.66, 2.36]} />
              <meshBasicMaterial color="#9a5b05" />
            </mesh>
            {/* Fondo claro de cantera de la ventana modal */}
            <mesh position={[0, 0, -0.001]}>
              <planeGeometry args={[4.6, 2.3]} />
              <meshBasicMaterial color="#faf6eb" />
            </mesh>
            {/* Ícono informativo y título de advertencia */}
            <LucideVRIcon name="info" size={0.3} color={UNIFIED_ICON_COLOR} position={[0, 0.78, 0.002]} strokeWidth={2.4} />
            <Text position={[0, 0.44, 0.003]} fontSize={0.2} color="#1c1917" anchorX="center" anchorY="middle">
              Vas a salir de BiblioVR
            </Text>
            {/* Mensaje dinámico indicando el título de la fuente y el dominio al que se navegará */}
            <Text
              position={[0, 0.06, 0.003]}
              fontSize={0.13}
              color="#44403c"
              anchorX="center"
              anchorY="middle"
              maxWidth={4.1}
              textAlign="center"
              lineHeight={1.3}
            >
              {`La fuente "${pendingLink.title}" se abrirá en ${linkDomain(pendingLink.url)}. Para volver al museo, regresa a esta pestaña.`}
            </Text>
            {/* Botón izquierdo: confirma y abre el enlace externo */}
            <WixarikaVRButton
              id="btn-link-open"
              label="Abrir fuente"
              iconName="check"
              variant="cantera"
              width={1.7}
              height={0.36}
              position={[-1.0, -0.66, 0.004]}
              onClick={handleConfirmLink}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
            {/* Botón derecho: cancela y permanece dentro de BiblioVR */}
            <WixarikaVRButton
              id="btn-link-cancel"
              label="Cancelar"
              iconName="x"
              variant="cantera"
              width={1.7}
              height={0.36}
              position={[1.0, -0.66, 0.004]}
              onClick={handleCancelLink}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
            />
          </group>
        </group>
      )}

      {/* ===================================================================== */}
      {/* VISTA E: DETALLE DE REFERENCIAS (2 CARDS VERTICALES CON PAGINACIÓN)   */}
      {/* Muestra las fuentes bibliográficas/audiovisuales de la categoría      */}
      {/* seleccionada en 2 tarjetas por página, con botón "Ver fuente" y       */}
      {/* flechas de paginación en la parte inferior.                           */}
      {/* ===================================================================== */}
      {currentView === 'references_detail' && (
        <group position={[0, 0, 0.005]}>
          {/* Barra Superior con botón Volver a Referencias ('about') y Título dinámico de la categoría */}
          <group position={[0, layout.header.y, 0]}>
            <WixarikaVRButton
              id="btn-ref-detail-back-top"
              label="Menú"
              iconName="arrow-left"
              variant="cantera"
              width={MENU_BUTTON_SIZE[0]}
              height={MENU_BUTTON_SIZE[1]}
              position={[layout.menu.x, 0, 0]}
              onClick={handleReturnToAbout}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            {/* Título condicional encadenado (ternarios) según `activeRefCategory` */}
            <Text
              position={[0, 0, 0]}
              fontSize={0.170}
              color="#1c1917"
              anchorX="center"
              anchorY="middle"
              maxWidth={layout.titleCenteredWidth}
              textAlign="center"
            >
              {activeRefCategory === 'deidades'
                ? 'REFERENCIAS · DEIDADES SAGRADAS'
                : activeRefCategory === 'gastronomia'
                ? 'REFERENCIAS · GASTRONOMÍA TRADICIONAL'
                : activeRefCategory === 'fiestas'
                ? 'REFERENCIAS · FIESTAS Y CEREMONIAS'
                : 'REFERENCIAS · VIDEOS CULTURALES'}
            </Text>
          </group>

          {/* Zona de tarjetas: posicionada en la fila `refRows.cards.y` y escalada por `refRows.cardScale` */}
          <group position={[0, refRows.cards.y, 0]} scale={[refRows.cardScale, refRows.cardScale, 1]}>
            {/* Estado vacío (empty state): si una categoría aún no tiene fuentes registradas, mostramos un aviso amigable */}
            {refItems.length === 0 && (
              <group position={[0, 0, 0]}>
                {/* Borde dorado y superficie clara del recuadro de aviso */}
                <mesh position={[0, 0, -0.002]}>
                  <planeGeometry args={[4.40, 1.60]} />
                  <meshBasicMaterial color="#c69214" side={THREE.DoubleSide} />
                </mesh>
                <mesh position={[0, 0, 0]}>
                  <planeGeometry args={[4.34, 1.54]} />
                  <meshBasicMaterial color="#fbf7ee" side={THREE.DoubleSide} />
                </mesh>
                <LucideVRIcon
                  name={activeRefCategory === 'videos' ? 'video' : 'book-open'}
                  size={0.34}
                  color={UNIFIED_ICON_COLOR}
                  position={[0, 0.36, 0.004]}
                  strokeWidth={2.4}
                />
                <Text
                  position={[0, -0.06, 0.004]}
                  fontSize={0.170}
                  color="#1c1917"
                  anchorX="center"
                  anchorY="middle"
                  maxWidth={4.0}
                  textAlign="center"
                >
                  Referencias en preparación
                </Text>
                <Text
                  position={[0, -0.38, 0.004]}
                  fontSize={0.118}
                  color="#44403c"
                  anchorX="center"
                  anchorY="middle"
                  maxWidth={4.0}
                  textAlign="center"
                >
                  Muy pronto encontrarás aquí las fuentes de esta sección.
                </Text>
              </group>
            )}
            {/* Mapeamos las 1 o 2 tarjetas de la página actual */}
            {currentRefItems.map((item, idx) => {
              // Si solo hay 1 tarjeta en esta página (por ejemplo la última página impar), la centramos en X = 0;
              // si hay 2 tarjetas, colocamos la primera a la izquierda (-1.52) y la segunda a la derecha (+1.52).
              const cardX = idx === 0 ? (currentRefItems.length === 1 ? 0 : -1.52) : 1.52;
              const cardWidth = 2.64;
              const cardHeight = 2.36;

              return (
                <group key={item.id} position={[cardX, 0, 0]}>
                  {/* Marco exterior de madera de nogal ceremonial */}
                  <mesh position={[0, 0, -0.002]}>
                    <planeGeometry args={[cardWidth + 0.04, cardHeight + 0.04]} />
                    <meshBasicMaterial color="#5c381e" side={THREE.DoubleSide} />
                  </mesh>

                  {/* Bisel perimetral de oro bruñido */}
                  <mesh position={[0, 0, -0.001]}>
                    <planeGeometry args={[cardWidth, cardHeight]} />
                    <meshBasicMaterial color="#c69214" side={THREE.DoubleSide} />
                  </mesh>

                  {/* Superficie interior de cantera clara */}
                  <mesh position={[0, 0, 0]}>
                    <planeGeometry args={[cardWidth - 0.04, cardHeight - 0.04]} />
                    <meshBasicMaterial color="#fbf7ee" side={THREE.DoubleSide} />
                  </mesh>


                  {/* Portada, línea dorada y texto APA 7: la portada se reduce primero si el texto no cabe con la
                      letra normal; la letra solo se encoge si ni así alcanza el espacio */}
                  <ReferenceCardBody
                    key={item.id}
                    item={item}
                    imageUrl={getReferenceImage(item)}
                    fallbackIcon={activeRefCategory === 'videos' ? 'video' : 'utensils'}
                  />

                  {/* Botón "Ver fuente": en lugar de navegar directo, abre el modal de confirmación `pendingLink` */}
                  {item.link && (
                    <WixarikaVRButton
                      id={`btn-ref-source-${item.id}`}
                      label="Ver fuente"
                      iconName="book-open"
                      variant="cantera"
                      width={1.50}
                      height={0.30}
                      position={[0, -0.94, 0.004]}
                      onClick={() => setPendingLink({ url: item.link, title: item.title })}
                      registerMesh={registerMesh}
                      unregisterMesh={unregisterMesh}
                      hoveredId={hoveredId}
                      fuseProgress={fuseProgress}
                    />
                  )}
                </group>
              );
            })}
          </group>

          {/* Barra Inferior de Navegación: solo mostramos flechas Anterior/Siguiente si hay más de 1 página */}
          <group position={[0, refRows.nav.y, 0]}>
            {totalRefPages > 1 && (
              <>
                {/* Flecha izquierda: retrocede una página de referencias */}
                <WixarikaVRButton
                  id="btn-ref-nav-prev"
                  label={undefined}
                  iconName="chevron-left"
                  variant="cantera"
                  width={0.50}
                  height={0.32}
                  position={[-0.40, 0, 0]}
                  onClick={handlePrevRefPage}
                  registerMesh={registerMesh}
                  unregisterMesh={unregisterMesh}
                  hoveredId={hoveredId}
                  fuseProgress={fuseProgress}
                />


                {/* Flecha derecha: avanza a la siguiente página de referencias */}
                <WixarikaVRButton
                  id="btn-ref-nav-next"
                  label={undefined}
                  iconName="chevron-right"
                  variant="cantera"
                  width={0.50}
                  height={0.32}
                  position={[0.40, 0, 0]}
                  onClick={handleNextRefPage}
                  registerMesh={registerMesh}
                  unregisterMesh={unregisterMesh}
                  hoveredId={hoveredId}
                  fuseProgress={fuseProgress}
                />
              </>
            )}

          </group>
        </group>
      )}

      {/* ===================================================================== */}
      {/* VISTA C: LIBROS RECOMENDADOS (ESTÁNDAR TIPOGRÁFICO DEIDADES/FIESTAS)  */}
      {/* Usamos una función autoejecutable (IIFE `(() => { ... })()`) dentro   */}
      {/* de JSX para calcular las variables de cuadrícula (portada 1/3 y       */}
      {/* datos 2/3) solo cuando el visitante está viendo los libros.           */}
      {/* ===================================================================== */}
      {currentView === 'books' && (() => {
        // Soportamos propiedades en inglés (`title`) o español (`titulo`) según venga del catálogo local o de Supabase.
        const bookTitleText = currentBook?.title || currentBook?.titulo || 'Libro sin título';
        // Escalamos el tamaño del título según su longitud en caracteres: corto = 24 cm, medio = 20.5 cm, largo = 18 cm.
        const bookTitleFontSize =
          bookTitleText.length <= 28 ? 0.240 : bookTitleText.length <= 58 ? 0.205 : 0.180;
        // Estimamos cuántas líneas ocupará el título (1 a 3 líneas) y su altura total en metros (interlineado 1.14).
        const titleLines = bookTitleText.length <= 28 ? 1 : bookTitleText.length <= 58 ? 2 : 3;
        const titleHeight = titleLines * bookTitleFontSize * 1.14;
        // Cuadrícula del cuerpo (debajo de la barra Menú | título | X):
        // - Columnas: 1fr (portada a la izquierda) | 2fr (ficha de datos a la derecha).
        // - Filas dentro de la columna derecha:
        //   título | línea dorada | sinopsis (1fr flexible) | autor e ISBN | flechas anterior/siguiente.
        const { body } = layout;
        const [coverCol, dataCol] = gridCols(panelWidth, ['1fr', '2fr'], { gap: 0.16, padStart: 0.14, padEnd: 0.14 });
        const [titleRow, dividerRow, synopsisRow, fichaRow, navRow] = gridRows(
          body.height,
          [titleHeight, 0.02, '1fr', 0.48, 0.40],
          { gap: 0.10, padStart: 0.04, padEnd: 0.02 }
        ).map((r) => ({ ...r, top: r.top + body.y, bottom: r.bottom + body.y, y: r.y + body.y }));
        // Extraemos las coordenadas ya desplazadas a la posición vertical del cuerpo (`body.y`).
        const BOOK_TITLE_TOP = titleRow.top;
        const dividerY = dividerRow.y;
        const synopsisHeight = synopsisRow.height;
        const synopsisCenter = synopsisRow.y;
        // Normalizamos metadatos del libro con respaldos bilingües y textos amigables si faltan datos.
        const bookAuthor = currentBook?.author || currentBook?.autor || 'Autor desconocido';
        const bookYear = currentBook?.year || currentBook?.anio;
        const bookCode = currentBook?.isbn || currentBook?.callNumber || currentBook?.code || currentBook?.codigo || 'Sin registro';
        const rightColX = dataCol.x;
        const rightColWidth = dataCol.width / 0.98;
        // Factor de escala uniforme para que el marco de portada (2.04 × 2.44 m) quepa siempre dentro de su celda.
        const coverScale = Math.min(coverCol.width / 2.04, body.height / 2.44);

        return (
        <group position={[0, 0, 0.005]}>
          {/* Barra Superior con botón Volver al Menú, título institucional y línea divisoria */}
          <group position={[0, layout.header.y, 0]}>
            <WixarikaVRButton
              id="btn-books-back-top"
              label="Menú"
              iconName="arrow-left"
              variant="cantera"
              width={MENU_BUTTON_SIZE[0]}
              height={MENU_BUTTON_SIZE[1]}
              position={[layout.menu.x, 0, 0]}
              onClick={handleReturnHome}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            <Text
              position={[0, 0, 0]}
              fontSize={0.130}
              color="#1c1917"
              anchorX="center"
              anchorY="middle"
              maxWidth={layout.titleCenteredWidth}
            >
              LIBROS RECOMENDADOS · BIBLIOTECA SOLÓN ARGÜELLO
            </Text>

            {/* Línea divisoria dorada bajo la barra superior */}
            <mesh position={[0, layout.dividerY - layout.header.y, 0]}>
              <planeGeometry args={[panelWidth - 0.28, 0.006]} />
              <meshBasicMaterial color="#d4af37" />
            </mesh>
          </group>

          {/* Línea divisoria vertical ceremonial de oro colocada justo a la mitad del espacio entre las dos columnas */}
          <mesh position={[(coverCol.right + dataCol.left) / 2, body.y, 0.002]}>
            <planeGeometry args={[0.008, body.height]} />
            <meshBasicMaterial color="#d4af37" side={THREE.DoubleSide} />
          </mesh>

          {/* ================================================================= */}
          {/* COLUMNA IZQUIERDA (1/3 DEL PANEL, ~2.13m): PORTADA DEL LIBRO      */}
          {/* ================================================================= */}
          <group position={[coverCol.x, body.y, 0.005]} scale={[coverScale, coverScale, 1]}>
            {/* Marco de nogal exterior de la portada */}
            <mesh position={[0, 0.0, 0.001]}>
              <planeGeometry args={[2.04, 2.44]} />
              <meshBasicMaterial color="#5c381e" side={THREE.DoubleSide} />
            </mesh>
            {/* Marco dorado interior de la portada */}
            <mesh position={[0, 0.0, 0.002]}>
              <planeGeometry args={[2.00, 2.40]} />
              <meshBasicMaterial color="#c69214" side={THREE.DoubleSide} />
            </mesh>

            {/* Portada del libro: descarga segura de textura o portada genérica con ícono y título */}
            <group position={[0, 0.0, 0]}>
              <DashboardBookCover
                url={currentBook?.portadaUrl}
                title={bookTitleText}
                width={1.96}
                height={2.36}
              />
            </group>


          </group>

          {/* ================================================================= */}
          {/* COLUMNA DERECHA (2/3 DEL PANEL, ~4.27m): DATOS, RESEÑA Y METADATOS */}
          {/* ================================================================= */}
          <group position={[rightColX, 0, 0.005]}>
            {/* 1. Encabezado: Título Monumental del libro */}
            <group position={[0, 0, 0]}>
              <Text
                position={[0, BOOK_TITLE_TOP, 0]}
                fontSize={bookTitleFontSize}
                color="#1c1917"
                anchorX="center"
                anchorY="top"
                maxWidth={rightColWidth * 0.94}
                textAlign="center"
                lineHeight={1.14}
              >
                {bookTitleText}
              </Text>

              {/* Línea divisoria dorada debajo del título */}
              <mesh position={[0, dividerY, 0]}>
                <planeGeometry args={[rightColWidth * 0.98, 0.008]} />
                <meshBasicMaterial color="#d4af37" side={THREE.DoubleSide} />
              </mesh>
            </group>

            {/* 2. Recuadro de Sinopsis: ocupa la fila flexible `1fr` y usa `AutoFitText` para no desbordarse */}
            <group position={[0, synopsisCenter, 0]}>
              {/* Fondo pergamino claro y borde dorado alrededor de la sinopsis */}
              <mesh position={[0, 0, -0.001]}>
                <planeGeometry args={[rightColWidth * 0.98, synopsisHeight]} />
                <meshBasicMaterial color="#f4ebd8" side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0, -0.002]}>
                <planeGeometry args={[rightColWidth * 0.98 + 0.03, synopsisHeight + 0.03]} />
                <meshBasicMaterial color="#c69214" side={THREE.DoubleSide} />
              </mesh>

              {/* Texto de la reseña con `key` ligada al libro para reiniciar su escala al cambiar de obra */}
              <AutoFitText
                key={currentBook?.id || bookTitleText}
                position={[-rightColWidth * 0.46, 0, 0.002]}
                fontSize={0.170}
                maxHeight={synopsisHeight - 0.14}
                minScale={0.72}
                color="#1c1917"
                anchorX="left"
                anchorY="middle"
                maxWidth={rightColWidth * 0.92}
                textAlign="left"
                lineHeight={1.3}
              >
                {currentBook?.synopsis || currentBook?.sinopsis || 'Obra especializada en el acervo patrimonial de la cultura Wixárika, disponible para consulta presencial en la biblioteca.'}
              </AutoFitText>
            </group>

            {/* 3. Ficha inferior: Autor (con año si existe) e ISBN / Código de clasificación bibliotecaria */}
            <group position={[0, fichaRow.y, 0]}>
              <mesh position={[0, 0, -0.001]}>
                <planeGeometry args={[rightColWidth * 0.98, 0.46]} />
                <meshBasicMaterial color="#fbf7ee" side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0, -0.002]}>
                <planeGeometry args={[rightColWidth * 0.98 + 0.03, 0.49]} />
                <meshBasicMaterial color="#d4af37" side={THREE.DoubleSide} />
              </mesh>
              {/* Autor con `AutoFitText` por si un libro tiene múltiples coautores largos */}
              <AutoFitText
                key={`autor-${currentBook?.id || bookTitleText}`}
                position={[0, 0.10, 0.002]}
                fontSize={0.150}
                maxHeight={0.19}
                minScale={0.7}
                color="#78350f"
                anchorX="center"
                anchorY="middle"
                maxWidth={rightColWidth * 0.94}
                textAlign="center"
              >
                {`Autor: ${bookAuthor}${bookYear ? ` (${bookYear})` : ''}`}
              </AutoFitText>
              {/* ISBN o código interno para pedir el libro físico en el mostrador de la biblioteca */}
              <Text
                position={[0, -0.11, 0.002]}
                fontSize={0.140}
                color="#1c1917"
                anchorX="center"
                anchorY="middle"
                maxWidth={rightColWidth * 0.94}
                textAlign="center"
              >
                {`ISBN / Código: ${bookCode}`}
              </Text>
            </group>

            {/* 4. Barra Inferior de Navegación de Libros (flechas circulares Anterior / Siguiente) */}
            <group position={[0, navRow.y, 0]}>
              <WixarikaVRButton
                id="btn-books-nav-prev"
                label={undefined}
                iconName="chevron-left"
                variant="cantera"
                width={0.56}
                height={0.40}
                position={[-0.40, 0, 0]}
                onClick={handlePrevBook}
                registerMesh={registerMesh}
                unregisterMesh={unregisterMesh}
                hoveredId={hoveredId}
                fuseProgress={fuseProgress}
              />

              <WixarikaVRButton
                id="btn-books-nav-next"
                label={undefined}
                iconName="chevron-right"
                variant="cantera"
                width={0.56}
                height={0.40}
                position={[0.40, 0, 0]}
                onClick={handleNextBook}
                registerMesh={registerMesh}
                unregisterMesh={unregisterMesh}
                hoveredId={hoveredId}
                fuseProgress={fuseProgress}
              />
            </group>
          </group>
        </group>
        );
      })()}

      {/* ===================================================================== */}
      {/* VISTA D: SALA AUDIOVISUAL Y VIDEOS DOCUMENTALES                      */}
      {/* Aprovecha el tamaño expandido del tablero (7.60 × 4.30 m) para montar */}
      {/* una pantalla panorámica 16:9 de 5.20 × 2.925 m centrada verticalmente */}
      {/* con controles de reproducción debajo.                                 */}
      {/* ===================================================================== */}
      {currentView === 'videos' && (() => {
        // Calculamos la altura exacta en proporción cinematográfica 16:9 para un ancho de 5.20 m (2.925 m).
        const screenH = (5.20 * 9) / 16;
        // Centramos verticalmente el conjunto [pantalla + barra de controles de 0.56 m] dentro de `layout.body`.
        const [screenRow] = gridRows(layout.body.height, [screenH, 0.56], {
          padStart: Math.max(0, (layout.body.height - screenH - 0.56) / 2)
        });
        // Posición Y final del centro de la pantalla en coordenadas locales del tablero.
        const videoScreenY = layout.body.y + screenRow.y;
        return (
        <group position={[0, 0, 0.005]}>
          {/* Barra Superior: botón Volver al Menú + título autoajustable del documental + línea divisoria */}
          <group position={[0, layout.header.y, 0]}>
            <WixarikaVRButton
              id="btn-videos-back-top"
              label="Menú"
              iconName="arrow-left"
              variant="cantera"
              width={MENU_BUTTON_SIZE[0]}
              height={MENU_BUTTON_SIZE[1]}
              position={[layout.menu.x, 0, 0]}
              onClick={handleReturnHome}
              registerMesh={registerMesh}
              unregisterMesh={unregisterMesh}
              hoveredId={hoveredId}
              fuseProgress={fuseProgress}
              showDiamonds={false}
            />

            {/* Título del video en la barra superior, entre Menú y la X, con AutoFitText por si es largo */}
            <AutoFitText
              key={currentVideo?.id}
              position={[0, 0, 0.001]}
              fontSize={0.165}
              maxHeight={layout.header.height - 0.04}
              minScale={0.7}
              color="#1c1917"
              anchorX="center"
              anchorY="middle"
              maxWidth={layout.titleCenteredWidth}
              textAlign="center"
              lineHeight={1.05}
            >
              {currentVideo?.title || 'SALA AUDIOVISUAL'}
            </AutoFitText>

            {/* Línea divisoria dorada horizontal debajo del encabezado de video */}
            <mesh position={[0, layout.dividerY - layout.header.y, 0]}>
              <planeGeometry args={[panelWidth - 0.28, 0.006]} />
              <meshBasicMaterial color="#d4af37" />
            </mesh>
          </group>

          {/* Reproductor en modo sala (`theater` = pantalla 5.20 × 2.925 m sin ficha lateral).
              Solo habilitamos `onPrev` y `onNext` si existe más de un video en el catálogo. */}
          {currentVideo && (
            <group position={[0, videoScreenY, 0]}>
              <WixarikaVRVideoPlayer
                video={currentVideo}
                quality={videoQuality}
                onQualityChange={setVideoQuality}
                theater
                onPrev={totalVideos > 1 ? handlePrevVideo : undefined}
                onNext={totalVideos > 1 ? handleNextVideo : undefined}
                registerMesh={registerMesh}
                unregisterMesh={unregisterMesh}
                hoveredId={hoveredId}
                fuseProgress={fuseProgress}
              />
            </group>
          )}
        </group>
        );
      })()}
    </group>
  );
}

// Exportación por defecto del componente principal para permitir importaciones tanto nombradas como por defecto.
export default WixarikaWelcomeDashboard;
