/*
 * ============================================================================
 * EPISODIO: ÍCONOS VECTORIALES SVG NÍTIDOS EN 3D/VR (LucideVRIcon.jsx)
 * ============================================================================
 * ¡Bienvenidos a uno de los archivos más ingeniosos de BiblioVR!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En HTML normal puedes poner un `<svg>` o un ícono de `lucide-react` y listo.
 * PERO dentro de un mundo 3D de WebGL/Three.js (como nuestro Museo Virtual
 * Wixárika), no existe el DOM HTML: todo debe dibujarse como geometría 3D o
 * texturas pegadas sobre mallas. Y si usas emojis en 3D, cada celular o visor
 * VR los dibuja distinto (o salen borrosos o ni siquiera aparecen).
 *
 * ¿Cómo lo resolvemos aquí?
 * 1. Guardamos en `LUCIDE_SVG_PATHS` los trazos vectoriales oficiales (viewBox
 *    24x24) de todos los íconos de la librería Lucide que usa el museo.
 * 2. La función `getLucideIconTexture` arma un SVG completo con el color y
 *    grosor de línea pedidos, lo convierte en un `Blob` + `Image`, y lo dibuja
 *    ("rasteriza") en un `<canvas>` de ultra alta resolución (512x512 px).
 * 3. Ese `<canvas>` se convierte en una `THREE.CanvasTexture` con mipmaps y
 *    filtrado anisotrópico para verse súper nítido desde cualquier ángulo en VR,
 *    y se guarda en un caché (`Map`) para no rasterizar el mismo ícono dos veces.
 * 4. El componente `<LucideVRIcon />` pega esa textura en un plano 3D.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Rasterización SVG -> Blob -> ObjectURL -> Image -> Canvas -> CanvasTexture.
 * - Gestión de memoria con `URL.revokeObjectURL(url)` para evitar fugas de RAM.
 * - Filtros de textura en Three.js (`LinearMipmapLinearFilter`, `anisotropy`,
 *   `SRGBColorSpace`, `texture.needsUpdate = true`).
 * - Caché por clave compuesta (`${safeName}_${color}_${strokeWidth}`) con `Map`.
 * - Compatibilidad con pruebas unitarias / SSR (`typeof document === 'undefined'`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Es usado por prácticamente toda la interfaz 3D del museo: `WixarikaVRButton.jsx`,
 *   `BadgeCloseButton.jsx`, `WixarikaVRTutorialPanel.jsx`, menús, controles de
 *   audio/video y botones de pared (`WixarikaWallButtons.jsx`).
 * ============================================================================
 */

// Importamos React y `useMemo` para pedir/recuperar la textura del ícono solo
// cuando cambien `name`, `color` o `strokeWidth`.
import React, { useMemo } from 'react';
// Importamos Three.js para crear texturas (`CanvasTexture`, `Texture`) y usar
// sus constantes de filtrado y espacio de color.
import * as THREE from 'three';

// Diccionario de definiciones oficiales de trazado SVG de Lucide Icons (stroke sobre viewBox 24x24).
// Cada clave es el nombre del ícono que pasan los componentes (ej. `iconName="book-open"`),
// y su valor es el contenido interno SVG (`<path>`, `<circle>`, `<line>`, `<rect>`, etc.)
// que luego se inyectará dentro de una etiqueta `<svg viewBox="0 0 24 24">...</svg>`.
// Se exporta (`export const`) para que pruebas unitarias puedan validar qué íconos están disponibles.
// Definiciones oficiales de trazado SVG de Lucide Icons (stroke 24x24 viewBox)
export const LUCIDE_SVG_PATHS = {
  // Sol (cosmovisión / día / iluminación)
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  // Cubiertos (gastronomía / alimentación)
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  // Destellos (arte / ritual / aspectos destacados)
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
  // Libro abierto (referencias / bibliografía / lectura)
  'book-open': '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  // Flecha circular antihoraria (reiniciar vista o posición)
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  // Altavoz con ondas (audio activo / narración)
  'volume-2': '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
  // Brújula (navegación / ícono de respaldo por defecto si un nombre no existe)
  compass: '<path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/><circle cx="12" cy="12" r="10"/>',
  // Ojo abierto (mirar / tutorial VR / mostrar)
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  // Ojo tachado (ocultar interfaz / sin vista)
  'eye-off': '<path d="m2 2 20 20"/><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/>',
  // Cruz "X" (cerrar paneles y modales, usado por `BadgeCloseButton`)
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  // Palomita de verificación (confirmar / completado)
  check: '<path d="M20 6 9 17l-5-5"/>',
  // Marcador de libro (guardar / sección destacada)
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  // Flecha angular izquierda (anterior obra / página anterior)
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  // Flecha angular derecha (siguiente obra / página siguiente)
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  // Altavoz silenciado (mute / audio apagado)
  'volume-x': '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  // Cámara de video (reproducir cápsula o video)
  video: '<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/>',
  // Rollo de película (audiovisual / documental)
  film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
  // Triángulo Play (reproducir audio o video)
  play: '<polygon points="5 3 19 12 5 21 5 3"/>',
  // Dos barras Pause (pausar reproducción)
  pause: '<rect width="4" height="16" x="6" y="4" rx="1"/><rect width="4" height="16" x="14" y="4" rx="1"/>',
  // Flechas hacia afuera (ampliar / pantalla completa)
  'maximize-2': '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
  // Flechas hacia adentro (reducir / salir de pantalla completa)
  'minimize-2': '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>',
  // Flecha circular horaria (rotar / repetir)
  'rotate-cw': '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  // Círculo con "i" (información / detalles de obra)
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  // Tres líneas horizontales "hamburguesa" (botón de Menú principal)
  menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
  // Flecha hacia la izquierda (regresar al panel anterior)
  'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  // Logotipo de GitHub (créditos / repositorio del proyecto)
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  // Cronómetro (indica esperar 2 segundos con la mirada en el tutorial VR)
  timer: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  // Círculo de interrogación (ayuda / tutorial)
  'help-circle': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  // Varias personas (equipo / créditos / colaboradores)
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  // Una persona (autor / visitante)
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  // Sobre de correo (contacto institucional)
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  // Teléfono (ícono genérico de contacto)
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  // Puntero de ratón haciendo clic (instrucción de interacción en escritorio)
  'mouse-pointer-click': '<path d="M14 4.1 12 6"/><path d="m5.1 8-2.9-.8"/><path d="m6 12-1.9 2"/><path d="M7.2 2.2 8 5.1"/><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"/>',
  // Mano presionando (indica pulsar el botón del visor VR en el tutorial)
  'hand-pointer': '<path d="M22 14a8 8 0 0 1-8 8"/><path d="M18 11v-1a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v1"/><path d="M10 9.5V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v10"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>'
};

// Caché global en memoria (`Map`) que guarda las texturas ya creadas por combinación
// única de `(nombre, color, grosorDeTrazo)`. Evita duplicar memoria en la GPU.
const iconTextureCache = new Map();

/**
 * Genera una textura CanvasTexture en ultra alta resolución (512x512) con el icono Lucide SVG especificado.
 */
// Función exportada que devuelve inmediatamente un `THREE.CanvasTexture` (aunque el dibujo
// SVG termine unos milisegundos después de forma asíncrona y active `texture.needsUpdate = true`).
export function getLucideIconTexture(name, color = '#1c1917', strokeWidth = 2.4) {
  // Si el nombre pedido existe en `LUCIDE_SVG_PATHS`, lo usamos; si no existe (por ejemplo
  // un typo o dato faltante), caemos de forma segura al ícono `'compass'` (brújula).
  const safeName = LUCIDE_SVG_PATHS[name] ? name : 'compass';
  // Construimos una clave única de caché combinando los 3 parámetros que alteran el dibujo.
  const cacheKey = `${safeName}_${color}_${strokeWidth}`;

  // Si esa combinación exacta ya existe en caché, la retornamos al instante sin crear otro canvas.
  if (iconTextureCache.has(cacheKey)) {
    return iconTextureCache.get(cacheKey);
  }

  // Protección para entornos sin DOM (pruebas unitarias en Node o renderizado en servidor):
  // devolvemos una textura vacía válida de Three.js para que ningún test falle.
  if (typeof document === 'undefined') {
    // Entorno de test / SSR sin DOM
    const dummyTexture = new THREE.Texture();
    iconTextureCache.set(cacheKey, dummyTexture);
    return dummyTexture;
  }

  // Creamos un `<canvas>` de 512x512 píxeles en memoria. Al ser potencia de 2 (2^9 = 512),
  // WebGL puede generar mipmaps automáticamente y mantener las líneas nítidas a cualquier distancia.
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  // Obtenemos el contexto 2D donde pegaremos la imagen SVG ya renderizada.
  const ctx = canvas.getContext('2d');

  // Creamos la textura de Three.js apuntando a nuestro `<canvas>`.
  const texture = new THREE.CanvasTexture(canvas);
  // `LinearMipmapLinearFilter` (filtrado trilineal): suaviza el ícono cuando se ve lejos/pequeño sin pixelarlo.
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  // `LinearFilter`: suaviza el ícono si el visitante se acerca muchísimo a él.
  texture.magFilter = THREE.LinearFilter;
  // Activamos generación automática de mipmaps (versiones reducidas precalculadas de la textura).
  texture.generateMipmaps = true;
  // Filtrado anisotrópico x8: mantiene el ícono súper nítido incluso si miras el botón en ángulo oblicuo.
  texture.anisotropy = 8;
  // Declaramos espacio de color sRGB para que el color hexadecimal se reproduzca fielmente.
  texture.colorSpace = THREE.SRGBColorSpace;

  // Recuperamos los trazos SVG internos correspondientes al ícono elegido.
  const svgInner = LUCIDE_SVG_PATHS[safeName];
  // Construimos el documento SVG completo como texto, aplicando `color` y `strokeWidth` con
  // terminaciones redondeadas (`round`) tal como dicta el estilo oficial de Lucide.
  const svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${svgInner}</svg>`;

  // Envolvemos la rasterización en `try/catch` por si el navegador restringe Blobs o URLs.
  try {
    // Creamos un objeto `Image` en memoria del navegador para decodificar el SVG.
    const img = new Image();
    // Empaquetamos la cadena SVG como un archivo binario virtual (`Blob`) de tipo `image/svg+xml`.
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    // Generamos una URL temporal en memoria (`blob:...`) que `img.src` puede cargar sin red.
    const url = URL.createObjectURL(blob);

    // Callback que se dispara en cuanto el navegador termina de decodificar el SVG en `img`:
    img.onload = () => {
      // Limpiamos el canvas para dejar fondo 100% transparente.
      ctx.clearRect(0, 0, 512, 512);
      // Pintamos el ícono SVG escalado a los 512x512 píxeles del lienzo.
      ctx.drawImage(img, 0, 0, 512, 512);
      // ¡CRÍTICO en Three.js! Avisamos a la GPU que el contenido del canvas cambió y debe subirse de nuevo.
      texture.needsUpdate = true;
      // Liberamos la URL temporal del Blob de la memoria del navegador para evitar memory leaks.
      URL.revokeObjectURL(url);
    };

    // Si por alguna razón fallara la carga del SVG, igual liberamos la URL temporal de memoria.
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };

    // Asignar `img.src` inicia realmente la decodificación asíncrona del SVG.
    img.src = url;
  } catch (e) {
    // Si algo falla inesperadamente, lo avisamos en consola sin derribar la aplicación 3D.
    console.warn('Error rasterizando icono Lucide a textura:', e);
  }

  // Guardamos la textura en caché (incluso antes de que termine `img.onload`, porque todos los
  // consumidores compartirán la misma instancia y se actualizarán automáticamente cuando suba a GPU).
  iconTextureCache.set(cacheKey, texture);
  // Devolvemos la textura lista para asignarse a un material 3D.
  return texture;
}

/**
 * Componente 3D para renderizar un icono vectorial Lucide nítido y antialiasado sin emojis ni pixelación.
 */
// Componente React Three Fiber listo para usar dentro de cualquier `<group>` 3D.
// Props:
// - `name`: clave del ícono en `LUCIDE_SVG_PATHS` (ej. `'menu'`, `'x'`, `'eye'`).
// - `size`: ancho y alto del plano cuadrado en metros 3D (por defecto 8 cm).
// - `color`: color hexadecimal del trazo del ícono.
// - `strokeWidth`: grosor de las líneas en el sistema 24x24 de Lucide.
// - `position`: coordenadas locales `[x, y, z]` dentro de su padre.
export function LucideVRIcon({
  name,
  size = 0.08,
  color = '#1c1917',
  strokeWidth = 2.4,
  position = [0, 0, 0]
}) {
  // Memorizamos la textura para no consultar/re-evaluar en cada render si no cambian sus props visuales.
  const texture = useMemo(
    () => getLucideIconTexture(name, color, strokeWidth),
    [name, color, strokeWidth]
  );

  return (
    // Dibujamos un plano 3D en `position` con nuestra textura transparente del ícono.
    <mesh position={position}>
      {/* Geometría cuadrada de `size x size` metros */}
      <planeGeometry args={[size, size]} />
      {/* Material básico (ignora iluminación 3D para mantener contraste perfecto):
          - `map={texture}`: textura 512x512 generada desde el SVG.
          - `transparent={true}`: respeta el fondo transparente alrededor de los trazos.
          - `depthWrite={false}`: evita recortar otros elementos transparentes cercanos.
          - `toneMapped={false}`: conserva exactamente el color pedido sin alteraciones de cámara */}
      <meshBasicMaterial
        map={texture}
        transparent={true}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

// Exportación por defecto del componente para importarlo con o sin llaves.
export default LucideVRIcon;
