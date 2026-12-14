/* ============================================================================
 * 🎬 EPISODIO TUTORIAL — WixarikaVRVideoPanel.jsx
 * ============================================================================
 * ¡Hola y bienvenido a este episodio de BiblioVR / Museo Virtual Wixárika!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Este archivo implementa la "Sala Audiovisual" en Realidad Virtual (VR) de la
 * Biblioteca Pública Profesor Solón Argüello (Tepic, Nayarit).
 * Es un panel flotante 3D de gran formato diseñado con estética de cantera clara
 * y tipografía amplia y legible (pensada para todo público, incluidos adultos
 * mayores), donde los visitantes pueden explorar documentales, reportajes y
 * música tradicional de la cultura Wixárika, cambiar de video con botones
 * Anterior/Siguiente, elegir la calidad de reproducción (720p/480p) y activar
 * el modo cine sin abandonar la escena 3D.
 *
 * ¿QUÉ CONCEPTOS CLAVE APRENDERÁS AQUÍ?
 * 1. React desde cero hasta buenas prácticas de rendimiento:
 *    - `useState` con función de inicialización perezosa (`() => ...`) para
 *      calcular el video inicial y la calidad por defecto solo una vez al montar.
 *    - `useCallback` para memorizar funciones manejadoras (`handlePrev`,
 *      `handleNext`, `handleToggleCinemaMode`) y evitar que cambien de referencia
 *      en cada render (muy útil en escenas 3D de React Three Fiber).
 *    - Actualización funcional de estado (`setCinemaMode((prev) => !prev)`), que
 *      permite alternar un booleano sin necesitar dependencias en `useCallback`.
 *    - Operador spread (`{ ...DEFAULT_VIDEO_SOURCES }`) para clonar objetos sin
 *      mutar la configuración compartida.
 * 2. React Three Fiber (R3F) y espacio 3D:
 *    - Composición de componentes 3D: un panel contenedor (`WixarikaVRFloatingPanel`),
 *      una barra de navegación (`<group>` + `<WixarikaVRButton>` + `<Text>`) y un
 *      reproductor dedicado (`WixarikaVRVideoPlayer`).
 *    - Coordenadas 3D `[x, y, z]` en metros y uso de pequeñas diferencias en Z
 *      (`-0.001`, `0.002`, `0.01`) para superponer placas y texto sin parpadeo (*z-fighting*).
 * 3. Interacción WebXR / VR:
 *    - Paso de propiedades del sistema de raycaster (`onRegister`, `onUnregister`,
 *      `registerMesh`, `unregisterMesh`, `hoveredId`, `fuseProgress`) para que
 *      tanto los botones como el reproductor respondan a la mirada (gaze/fuse)
 *      y a los controles VR.
 * 4. Separación de responsabilidades:
 *    - Este panel coordina el catálogo y la navegación, mientras delega la
 *      reproducción real del `<video>` HTML5 / textura de video a `WixarikaVRVideoPlayer.jsx`,
 *      la configuración de calidades a `videoService.js` y el sonido a `audioService.js`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Consume `VRText.jsx` (texto 3D legible en visor), `WixarikaVRFloatingPanel.jsx`,
 *   `WixarikaVRButton.jsx`, `WixarikaVRVideoPlayer.jsx`, `audioService.js` y `videoService.js`.
 * - Exporta `DEFAULT_WIXARIKA_VIDEOS` y `WixarikaVRVideoPanel` para que las
 *   escenas principales del museo puedan abrir esta sala audiovisual (envuelta
 *   en `<Suspense>` y `DrawOnTop`).
 * ============================================================================ */

// Importamos React junto con dos hooks clave:
// - `useState`: guarda estado reactivo (índice del documental actual, calidad y modo cine).
// - `useCallback`: memoriza funciones para mantener su misma referencia entre renders.
import React, { useState, useCallback } from 'react';
// Importamos `Text` desde nuestro componente adaptado `VRText.jsx` (no de drei directo),
// para garantizar la visibilidad y el color correcto del texto 3D dentro del visor VR.
import { Text } from './VRText.jsx';
// Panel flotante 3D base con estética de cantera, título superior y botón de cierre.
import { WixarikaVRFloatingPanel } from './WixarikaVRFloatingPanel.jsx';
// Botón 3D interactivo para VR (compatible con puntero, clic y carga por mirada/fuse).
import { WixarikaVRButton } from './WixarikaVRButton.jsx';
// Componente hijo especializado que renderiza la pantalla de video 3D, controles de play/pausa y ficha.
import { WixarikaVRVideoPlayer } from './WixarikaVRVideoPlayer.jsx';
// Servicio de audio que dispara efectos sonoros de interfaz (como el clic al cambiar de video).
import { SoundFX } from '../../services/audioService.js';
// Importamos desde `videoService.js`:
// - `DEFAULT_VIDEO_SOURCES`: mapa con las rutas por defecto en 720p y 480p.
// - `DEFAULT_VIDEO_POSTER`: imagen miniatura (poster) por defecto antes de reproducir.
// - `getDefaultVideoQuality`: función que decide la calidad inicial recomendada según dispositivo.
import {
  DEFAULT_VIDEO_SOURCES,
  DEFAULT_VIDEO_POSTER,
  getDefaultVideoQuality
} from '../../services/videoService.js';

/**
 * ============================================================================
 * CATÁLOGO DE VIDEOS CULTURALES: `DEFAULT_WIXARIKA_VIDEOS`
 * ============================================================================
 * Catálogo de documentales y videos culturales de la cultura Wixárika
 * curado para la Biblioteca Pública Profesor Solón Argüello (Tepic, Nayarit).
 *
 * Estructura de cada elemento del arreglo:
 * - `id`: clave única del video (sirve también para abrir un video con `initialVideoId`).
 * - `title`: título completo del documental o reportaje.
 * - `director`: autoría o canal de procedencia.
 * - `category`: género cultural mostrado en el indicador superior (Documental, Reportaje, etc.).
 * - `badge`: etiqueta clasificatoria mostrada en la ficha cultural.
 * - `duration`: duración aproximada en formato `MM:SS`.
 * - `poster`: ruta de la imagen de vista previa que se muestra antes de darle reproducir.
 * - `sources`: objeto con las rutas locales `.mp4` por resolución (`'720p'` y `'480p'`),
 *   lo que permite bajar la calidad en visores o conexiones más limitadas.
 * - `youtube`: enlace de referencia original en YouTube.
 * - `synopsis`: descripción corta del contenido cultural del video.
 */
export const DEFAULT_WIXARIKA_VIDEOS = [
  // Video 1: Ceremonia wixárika del tambor en Nayarit.
  {
    id: 'video-tambor',
    title: 'Nuestras Raíces "Nayarit: Ceremonia Wixarika del tambor"',
    director: 'Nuestras Raíces (YouTube)',
    category: 'Documental',
    badge: 'REFERENCIA EN VIDEO',
    duration: '03:26',
    poster: './videos/tambor_poster.jpg',
    sources: {
      '720p': './videos/tambor_720p.mp4',
      '480p': './videos/tambor_480p.mp4'
    },
    youtube: 'https://youtu.be/inUzeIlj9P0',
    synopsis: 'Registro de la ceremonia wixárika del tambor en Nayarit, de la serie "Nuestras Raíces".'
  },
  // Video 2: Reportaje sobre tradiciones ancestrales y el significado del ojo de Dios (tsikuri).
  // Reutiliza `DEFAULT_VIDEO_POSTER` y clona `DEFAULT_VIDEO_SOURCES` con spread `{ ... }`
  // para evitar compartir la misma referencia de objeto si algo lo inspecciona o copia.
  {
    id: 'video-ojo-de-dios',
    title: 'Los Wixárika, un pueblo lleno de magia que conserva tradiciones ancestrales: ¿Qué es el ojo de Dios?',
    director: 'YouTube',
    category: 'Reportaje',
    badge: 'REFERENCIA EN VIDEO',
    duration: '03:22',
    poster: DEFAULT_VIDEO_POSTER,
    sources: { ...DEFAULT_VIDEO_SOURCES },
    youtube: 'https://youtu.be/zR0z1gkvVHA',
    synopsis: 'Reportaje sobre el pueblo wixárika, sus tradiciones ancestrales y el significado del ojo de Dios (tsikuri).'
  },
  // Video 3: Música tradicional wixárika con instrumentos kanari y xaweri en Wirikuta.
  {
    id: 'video-musica-wirikuta',
    title: 'Música tradicional wixárika | Wixárika | Wirikuta',
    director: 'YouTube',
    category: 'Música tradicional',
    badge: 'REFERENCIA EN VIDEO',
    duration: '02:34',
    poster: './videos/musica_poster.jpg',
    sources: {
      '720p': './videos/musica_720p.mp4',
      '480p': './videos/musica_480p.mp4'
    },
    youtube: 'https://youtu.be/DahwRdDXiTQ',
    synopsis: 'Músicos wixárika interpretan música tradicional con kanari y xaweri en Wirikuta.'
  }
];

/**
 * ============================================================================
 * COMPONENTE PRINCIPAL EXPORTADO: `WixarikaVRVideoPanel`
 * ============================================================================
 * Panel 3D amplio de Videos Documentales en VR.
 * Diseñado en cantera clara con tipografía amplia y legible.
 *
 * Props que acepta:
 * - `videos`: arreglo de videos a mostrar (por defecto `DEFAULT_WIXARIKA_VIDEOS`).
 * - `initialVideoId`: ID opcional para abrir la sala directamente en un documental concreto.
 * - `initialQuality`: calidad inicial opcional ('720p' o '480p'); si falta, se calcula automáticamente.
 * - `onSelectVideo`: callback opcional que recibe el objeto del nuevo video al cambiar con Anterior/Siguiente.
 * - `onClose`: callback que cierra la sala audiovisual y regresa al recorrido del museo.
 * - `position` y `rotation`: ubicación `[x, y, z]` en metros y orientación `[rx, ry, rz]` en radianes.
 * - `onRegister`, `onUnregister`, `registerMesh`, `unregisterMesh`: registro de mallas interactivas
 *   para el raycaster de VR (detección de puntero láser o mirada).
 * - `hoveredId`: identificador del botón 3D sobre el que apunta actualmente el usuario.
 * - `fuseProgress`: progreso (0 a 1) del temporizador de selección por mirada en gafas VR.
 */
export function WixarikaVRVideoPanel({
  videos = DEFAULT_WIXARIKA_VIDEOS,
  initialVideoId,
  initialQuality,
  onSelectVideo,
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
  // Estado 1: índice del video seleccionado dentro del arreglo `videos`.
  // Usamos una función inicializadora perezosa (`() => ...`) para que `findIndex`
  // se ejecute únicamente en el primer render cuando se monta el panel.
  const [currentIndex, setCurrentIndex] = useState(() => {
    if (initialVideoId) {
      const idx = videos.findIndex((v) => v.id === initialVideoId);
      // Si el ID existe en el catálogo (`idx !== -1`), arrancamos directamente en ese índice.
      if (idx !== -1) return idx;
    }
    // Si no se especificó `initialVideoId` o no se encontró, iniciamos en el primer video (0).
    return 0;
  });

  // Estado 2: calidad de video activa ('720p' o '480p').
  // También usa inicialización perezosa para no volver a invocar `getDefaultVideoQuality()` en cada render.
  const [quality, setQuality] = useState(() => initialQuality || getDefaultVideoQuality());
  // Estado 3: bandera booleana que controla si el reproductor está en "Modo Cine" ampliado (`true`) o normal (`false`).
  const [cinemaMode, setCinemaMode] = useState(false);

  // Datos derivados a partir del estado (no necesitan su propio `useState`):
  // - `currentVideo`: objeto del documental actual, con respaldo al primero (`videos[0]`).
  // - `totalVideos`: cantidad total de videos en el catálogo para el contador y la navegación circular.
  const currentVideo = videos[currentIndex] || videos[0];
  const totalVideos = videos.length;

  // Manejador memorizado con `useCallback` para ir al documental anterior.
  // Se vuelve a crear solo si cambia alguna de las dependencias del arreglo `[...]`.
  const handlePrev = useCallback(() => {
    // Aritmética modular circular: sumar `totalVideos` antes de `%` evita números negativos
    // y hace que retroceder desde el índice 0 salte suavemente al último documental.
    const nextIdx = (currentIndex - 1 + totalVideos) % totalVideos;
    setCurrentIndex(nextIdx);
    // Retroalimentación auditiva inmediata al pulsar el botón en VR.
    SoundFX.playClick();
    // Encadenamiento opcional (`?.`): avisa al padre solo si nos pasó la prop `onSelectVideo`.
    onSelectVideo?.(videos[nextIdx]);
  }, [currentIndex, totalVideos, videos, onSelectVideo]);

  // Manejador memorizado con `useCallback` para avanzar al siguiente documental.
  const handleNext = useCallback(() => {
    // Al pasar del último video, `(totalVideos - 1 + 1) % totalVideos` regresa automáticamente al índice 0.
    const nextIdx = (currentIndex + 1) % totalVideos;
    setCurrentIndex(nextIdx);
    SoundFX.playClick();
    onSelectVideo?.(videos[nextIdx]);
  }, [currentIndex, totalVideos, videos, onSelectVideo]);

  // Manejador memorizado para activar o desactivar el Modo Cine.
  // Fíjate en el truco: como usamos `setCinemaMode((prev) => !prev)`, React nos da siempre
  // el valor previo actualizado, así que el arreglo de dependencias puede quedar vacío `[]`
  // y esta función mantiene la misma referencia durante toda la vida del componente.
  const handleToggleCinemaMode = useCallback(() => {
    SoundFX.playClick();
    setCinemaMode((prev) => !prev);
  }, []);

  // Renderizado JSX de la sala audiovisual 3D.
  return (
    // `<WixarikaVRFloatingPanel>` crea el marco flotante de 3.65 m de ancho por 2.35 m de alto
    // con acabado de cantera clara y el encabezado de la biblioteca.
    <WixarikaVRFloatingPanel
      title="SALA AUDIOVISUAL · BIBLIOTECA SOLÓN ARGÜELLO"
      width={3.65}
      height={2.35}
      position={position}
      rotation={rotation}
      variant="cantera"
      onClose={onClose}
      onRegister={onRegister}
      onUnregister={onUnregister}
      registerMesh={registerMesh}
      unregisterMesh={unregisterMesh}
      hoveredId={hoveredId}
      fuseProgress={fuseProgress}
    >
      {/* 1. Barra de Navegación de Documentales:
          Agrupada en la franja superior interna (`y = 0.78 m`) y ligeramente adelantada (`z = 0.01 m`)
          para quedar por delante del fondo del panel. */}
      <group position={[0, 0.78, 0.01]}>
        {/* Botón "Anterior" a la izquierda (`x = -1.32 m`), sin diamantes laterales para mantenerlo limpio. */}
        <WixarikaVRButton
          id="btn-video-prev"
          label="Anterior"
          iconName="chevron-left"
          variant="cantera"
          width={0.88}
          height={0.18}
          position={[-1.32, 0, 0]}
          onClick={handlePrev}
          onRegister={onRegister}
          onUnregister={onUnregister}
          registerMesh={registerMesh}
          unregisterMesh={unregisterMesh}
          hoveredId={hoveredId}
          fuseProgress={fuseProgress}
          showDiamonds={false}
        />

        {/* Indicador central del Documental Actual (centrado en `x = 0, y = 0`). */}
        <group position={[0, 0, 0]}>
          {/* Placa rectangular crema (`1.65 m x 0.18 m`) colocada 1 mm detrás (`z = -0.001`)
              para que el texto tenga alto contraste y no parpadee contra el fondo. */}
          <mesh position={[0, 0, -0.001]}>
            <planeGeometry args={[1.65, 0.18]} />
            <meshBasicMaterial color="#f4ebd8" transparent opacity={0.95} />
          </mesh>
          {/* Línea superior del indicador (`y = +0.035`): muestra el número humano (`currentIndex + 1`). */}
          <Text
            position={[0, 0.035, 0.002]}
            fontSize={0.082}
            color="#1c1917"
            anchorX="center"
            anchorY="middle"
          >
            {`Documental ${currentIndex + 1} de ${totalVideos}`}
          </Text>
          {/* Línea inferior del indicador (`y = -0.040`): categoría y duración del video activo,
              con valores de respaldo ('Acervo Cultural' y '03:22') por si faltara algún dato. */}
          <Text
            position={[0, -0.040, 0.002]}
            fontSize={0.070}
            color="#78350f"
            anchorX="center"
            anchorY="middle"
            maxWidth={1.55}
          >
            {`${currentVideo?.category || 'Acervo Cultural'} · ${currentVideo?.duration || '03:22'}`}
          </Text>
        </group>

        {/* Botón "Siguiente" a la derecha (`x = +1.32 m`), simétrico al botón Anterior. */}
        <WixarikaVRButton
          id="btn-video-next"
          label="Siguiente"
          iconName="chevron-right"
          variant="cantera"
          width={0.88}
          height={0.18}
          position={[1.32, 0, 0]}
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

      {/* 2. Reproductor 3D y Ficha Cultural:
          Renderizado condicional (`currentVideo && ...`) para asegurar que solo se monte si hay un video válido.
          Le pasamos el video actual, el estado y setter de calidad (`quality`, `setQuality`),
          el estado y toggle de modo cine (`cinemaMode`, `handleToggleCinemaMode`) y toda la tubería
          de interacción VR (`onRegister`, `hoveredId`, `fuseProgress`, etc.). */}
      {currentVideo && (
        <WixarikaVRVideoPlayer
          video={currentVideo}
          quality={quality}
          onQualityChange={setQuality}
          cinemaMode={cinemaMode}
          onToggleCinemaMode={handleToggleCinemaMode}
          onRegister={onRegister}
          onUnregister={onUnregister}
          registerMesh={registerMesh}
          unregisterMesh={unregisterMesh}
          hoveredId={hoveredId}
          fuseProgress={fuseProgress}
        />
      )}
    </WixarikaVRFloatingPanel>
  );
}

// Exportación por defecto para permitir importarlo tanto nombrado `{ WixarikaVRVideoPanel }` como por default.
export default WixarikaVRVideoPanel;
