/*
 * ============================================================================
 * EPISODIO: PALETA DE BOTONES Y SOMBRA DIFUMINADA 3D (ButtonShadow.jsx)
 * ============================================================================
 * ¡Hola! En este archivo vas a aprender cómo lograr que un botón flotante en 3D
 * parezca realmente un botón "presionable" (como en una app o web moderna) sin
 * usar luces pesadas ni sombras en tiempo real que alenten los visores VR.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * 1. Centraliza los colores oficiales de TODOS los botones 3D interactivos del
 *    Museo Virtual Wixárika (`HOVER_BLUE` y `BUTTON_COLORS`). Así, visitantes
 *    de todas las edades —incluyendo adultos mayores en la biblioteca— pueden
 *    distinguir al instante qué es un botón presionable (naranja con texto
 *    azul marino) y qué es solo un título o tarjeta informativa (cantera clara).
 * 2. Implementa el componente `ButtonShadow`, que dibuja una sombra suave y
 *    difuminada (estilo `box-shadow` de CSS) detrás de cada botón 3D usando una
 *    textura generada en un `<canvas>` 2D de HTML5 y guardada en caché.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Caché en memoria con `new Map()`: cómo evitar recrear texturas costosas en
 *   la tarjeta gráfica (GPU) cuando muchos botones tienen la misma proporción.
 * - HTML5 Canvas 2D (`document.createElement('canvas')`, `arcTo`, `fill`):
 *   cómo dibujar un rectángulo redondeado con degradado suave apilando capas
 *   semitransparentes (truco compatible con cualquier navegador o visor VR).
 * - Three.js (`THREE.CanvasTexture`, `SRGBColorSpace`): cómo convertir un dibujo
 *   2D hecho en Canvas en una textura lista para pegarse en un plano 3D.
 * - Transparencia en WebGL (`transparent`, `depthWrite={false}`, `toneMapped={false}`,
 *   y posición en el eje Z): por qué pequeños milímetros en Z y el `depthWrite`
 *   evitan que los elementos transparentes se tapen entre sí.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Es importado por botones 3D como `WixarikaVRButton.jsx` y `BadgeCloseButton.jsx`
 *   (y cualquier otro panel interactivo) para compartir colores y sombras coherentes.
 * ============================================================================
 */

// Importamos React y `useMemo` para memorizar la textura de sombra según el tamaño
// del botón y evitar pedirla de nuevo en cada renderizado si ancho y alto no cambian.
import React, { useMemo } from 'react';
// Importamos Three.js para crear la textura `THREE.CanvasTexture` y usar su constante de color.
import * as THREE from 'three';

/** Azul de resaltado de lo seleccionado (botones de menús y objetos del museo). */
// Constante exportada con el código hexadecimal del azul brillante que indica
// "estás apuntando/seleccionando esto" tanto en botones como en objetos interactivos.
export const HOVER_BLUE = '#2563eb';

/**
 * Colores de TODO lo que se puede presionar en los paneles 3D: el mismo naranja del botón
 * "Menú principal" de la interfaz, con texto e íconos azul marino. Los paneles informativos
 * siguen en cantera clara, así los botones se distinguen de títulos y tarjetas de texto.
 */
// Objeto con la paleta unificada de botones 3D para máximo contraste y legibilidad:
export const BUTTON_COLORS = {
  // Color de fondo normal del botón (ámbar/naranja dorado).
  bg: '#E5A00D',
  // Color de fondo cuando el cursor o la mirada VR pasa por encima (naranja más luminoso).
  bgHover: '#f5b82e',
  // Color del borde/marco exterior en estado reposo (café/dorado oscuro).
  border: '#9a5b05',
  // Color del texto e íconos sobre el botón (azul marino muy oscuro para alto contraste).
  text: '#0B1A30'
};

// Caché global en memoria (estructura `Map` de JavaScript: clave -> valor).
// Guardamos aquí las texturas de sombra ya generadas, indexadas por la proporción
// ancho/alto (`aspect`) redondeada. Así, si hay 15 botones del mismo tamaño,
// los 15 comparten la MISMA textura en la memoria de video (VRAM).
const shadowTextures = new Map();

/**
 * Textura de sombra difuminada (como `box-shadow` en CSS): un rectángulo redondeado negro
 * desenfocado con transparencia. Se genera una sola vez por proporción de botón.
 */
// Función auxiliar interna que devuelve (o fabrica y cachea) una `THREE.CanvasTexture`
// ajustada a la proporción `aspect` (ancho dividido entre alto).
function getShadowTexture(aspect) {
  // Redondeamos la proporción a 1 decimal (ej. 2.34 -> 2.3) para agrupar botones
  // casi iguales bajo la misma clave de caché y ahorrar memoria gráfica.
  const key = Math.round(aspect * 10) / 10;
  // Si ya fabricamos una textura para esa proporción antes, la devolvemos de inmediato.
  if (shadowTextures.has(key)) return shadowTextures.get(key);
  // Protección para entornos sin navegador/DOM (como pruebas unitarias en Node o SSR):
  // si `document` no existe, devolvemos `null` en lugar de romper la ejecución.
  if (typeof document === 'undefined') return null;
  // Altura fija en píxeles de nuestra textura de sombra (128 px es suficiente porque
  // es una sombra borrosa; no necesita ultra alta resolución).
  const h = 128;
  // Calculamos el ancho proporcional a `key`, pero acotándolo entre mínimo 64 px y
  // máximo 1024 px para evitar texturas diminutas o gigantes en botones extremos.
  const w = Math.min(1024, Math.max(64, Math.round(h * key)));
  // Creamos un elemento `<canvas>` HTML invisible en memoria (nunca se agrega al DOM).
  const canvas = document.createElement('canvas');
  // Asignamos las dimensiones en píxeles reales del lienzo.
  canvas.width = w;
  canvas.height = h;
  // Pedimos el contexto de dibujo 2D para poder trazar figuras con relleno.
  const ctx = canvas.getContext('2d');
  // Si el entorno (por ejemplo, JSDOM sin soporte de canvas) devuelve `null`, salimos seguros.
  if (!ctx) return null;
  // Difuminado: rectángulos redondeados apilados, cada uno más adentro y con poca opacidad.
  // Al sumarse, el centro queda opaco y la orilla se desvanece (funciona en cualquier navegador).
  // (Nota didáctica: usar `ctx.filter = 'blur(...)'` falla en algunos visores/navegadores;
  // apilar capas semitransparentes logra el mismo efecto y funciona el 100% de las veces).
  const fade = h * 0.32; // ancho de la zona que se desvanece (px), 32% de la altura
  // Número de capas concéntricas que dibujaremos: más pasos = degradado más suave.
  const steps = 48;
  // Definimos el color negro con una opacidad muy bajita por capa.
  // Al apilar 48 capas, en el centro las opacidades se acumulan hasta verse oscuro sólido,
  // mientras que los bordes exteriores solo reciben unas pocas capas y quedan casi transparentes.
  ctx.fillStyle = 'rgba(0, 0, 0, ' + (1 / steps) * 1.6 + ')';
  // Bucle que va desde `k = 0` (capa más grande y externa) hasta `k = 47` (capa más pequeña e interna).
  for (let k = 0; k < steps; k++) {
    // `inset` es cuántos píxeles nos metemos hacia adentro desde el borde del canvas en este paso.
    const inset = (fade * k) / steps;
    // Ancho y alto restantes del rectángulo en esta capa.
    const rw = w - inset * 2;
    const rh = h - inset * 2;
    // Si el rectángulo se redujo a 0 o menos, detenemos el bucle para no dibujar geometría inválida.
    if (rw <= 0 || rh <= 0) break;
    // Radio de las esquinas redondeadas: las capas externas tienen esquinas más redondas
    // y nunca superan la mitad del ancho o alto para que los arcos no se crucen.
    const r = Math.min(fade - inset + 6, rh / 2, rw / 2);
    // Iniciamos un nuevo trazo vectorial en el canvas 2D.
    ctx.beginPath();
    // Nos posicionamos en el borde superior, justo después de la curva de la esquina superior izquierda.
    ctx.moveTo(inset + r, inset);
    // Dibujamos la línea superior y doblamos la esquina superior derecha con `arcTo`.
    ctx.arcTo(inset + rw, inset, inset + rw, inset + rh, r);
    // Dibujamos el lado derecho y doblamos la esquina inferior derecha.
    ctx.arcTo(inset + rw, inset + rh, inset, inset + rh, r);
    // Dibujamos el borde inferior y doblamos la esquina inferior izquierda.
    ctx.arcTo(inset, inset + rh, inset, inset, r);
    // Dibujamos el lado izquierdo y cerramos la curva de la esquina superior izquierda.
    ctx.arcTo(inset, inset, inset + rw, inset, r);
    // Cerramos formalmente la figura.
    ctx.closePath();
    // Rellenamos esta capa con el negro semitransparente configurado arriba.
    ctx.fill();
  }
  // Envolvemos el `<canvas>` ya pintado en una textura de Three.js lista para WebGL.
  const tex = new THREE.CanvasTexture(canvas);
  // Indicamos que el espacio de color es sRGB (el estándar de pantallas y canvas 2D).
  tex.colorSpace = THREE.SRGBColorSpace;
  // Guardamos la textura en nuestro `Map` de caché para reutilizarla en futuros botones.
  shadowTextures.set(key, tex);
  // Devolvemos la textura recién creada.
  return tex;
}

/**
 * Sombra difuminada debajo de un botón 3D, como la sombra típica de los botones en una página web:
 * suave, sin bordes duros y un poco desplazada hacia abajo. No cambia los colores del botón.
 * - `offset`: cuánto baja la sombra (m).
 * - `spread`: cuánto se extiende el difuminado alrededor del botón (m).
 * - `z`: justo detrás del botón (su marco está entre -0.001 y -0.003) pero DELANTE del fondo del
 *   panel, que queda unos 5 mm más atrás: si la sombra quedara detrás del panel, el panel la taparía.
 */
// Componente React Three Fiber que coloca un plano 3D con nuestra textura de sombra.
// Props:
// - `width`, `height`: tamaño del botón (en metros 3D) que proyecta esta sombra.
// - `offset`: desplazamiento hacia abajo en el eje Y (por defecto 3.5 cm) simulando luz desde arriba.
// - `spread`: margen extra alrededor del botón para que el difuminado sobresalga suavemente.
// - `z`: profundidad en el eje Z (-4.2 mm), detrás del botón pero delante del fondo del panel.
// - `opacity`: intensidad de la sombra (0 = invisible, 1 = negro total; por defecto 0.38).
export function ButtonShadow({ width, height, offset = 0.035, spread = 0.09, z = -0.0042, opacity = 0.38 }) {
  // El plano de la sombra debe ser más grande que el botón para alojar el borde difuminado
  // por ambos lados (izquierda + derecha = `spread * 2`, arriba + abajo = `spread * 2`).
  const w = width + spread * 2;
  const h = height + spread * 2;
  // Obtenemos (o reutilizamos de caché) la textura con la proporción `w / h` del plano sombra.
  // `useMemo` evita llamar a `getShadowTexture` en cada render si `w` y `h` no cambiaron.
  const texture = useMemo(() => getShadowTexture(w / h), [w, h]);
  // Si estamos en un entorno sin DOM/Canvas (`texture === null`), no renderizamos nada.
  if (!texture) return null;
  return (
    // Sin renderOrder forzado: three.js la ordena por distancia y se dibuja DESPUÉS del fondo del panel
    // (que es ligeramente transparente). Con renderOrder -1 el fondo se pintaba encima y la tapaba.
    // `<mesh>` es un objeto 3D compuesto de geometría + material.
    // `position={[0, -offset, z]}` centra la sombra en X, la baja `-offset` en Y, y la pone a profundidad `z`.
    <mesh position={[0, -offset, z]}>
      {/* Geometría plana rectangular de ancho `w` y alto `h` en metros 3D */}
      <planeGeometry args={[w, h]} />
      {/* Material básico (no afectado por luces 3D):
          - `map={texture}`: pega nuestra textura difuminada de canvas.
          - `color="#000000"`: tiñe el resultado de negro puro.
          - `transparent`: activa el canal alfa para que los bordes se fundan con el fondo.
          - `opacity={opacity}`: controla qué tan oscura es la sombra.
          - `depthWrite={false}`: evita escribir en el buffer de profundidad para no recortar
            otros elementos transparentes que estén cerca detrás de la sombra.
          - `toneMapped={false}`: evita que el tone-mapping de la escena altere su intensidad. */}
      <meshBasicMaterial map={texture} color="#000000" transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

// Exportación por defecto para permitir `import ButtonShadow from './ButtonShadow.jsx'`.
export default ButtonShadow;
