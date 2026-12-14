/*
 * ============================================================================
 * 🎬 EPISODIO: Optimización y subida de portadas — src/services/coverService.js
 * ============================================================================
 *
 * ¡Hola! En este episodio vas a ver un flujo súper práctico de desarrollo web
 * moderno: cómo validar, redimensionar en el navegador y subir imágenes de
 * portadas de libros a la nube (Supabase Storage) para que se vean fluidas en
 * una escena 3D.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En BiblioVR / Museo Virtual Wixárika, los bibliotecarios y administradores
 * pueden subir fotos de las portadas de los libros del catálogo.
 * ¿El problema? Una foto tomada con celular puede pesar 5 MB o más y medir
 * 4000 píxeles de alto. Si el visor VR o el navegador intenta cargar muchas
 * texturas gigantes en 3D, la memoria de la tarjeta gráfica se satura y la app
 * se traba.
 * Por eso este archivo:
 *   1. Valida que el archivo sea una imagen permitida (JPG, PNG o WEBP) y no pase de 10 MB.
 *   2. Valida que las URLs externas de portadas sean seguras (`https:` o rutas locales `/...`).
 *   3. Reduce automáticamente la imagen a máximo 800 px de alto en formato JPG
 *      directamente en el navegador usando `<canvas>` antes de enviarla por red.
 *   4. La sube al bucket público `"portadas"` de Supabase Storage y devuelve su URL pública.
 *
 * 🧠 CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * - Supabase Storage: almacenamiento de archivos (imágenes, PDFs, etc.) en la nube.
 * - API `createImageBitmap` + `<canvas>` 2D: cómo procesar y comprimir imágenes en el
 *   propio navegador del usuario sin necesidad de un servidor intermedio.
 * - `Blob` y `canvas.toBlob`: convertir un dibujo de canvas en un archivo binario listo
 *   para subir, envolviendo un callback antiguo dentro de `new Promise(...)`.
 * - Validación de URLs con `new URL(...)` y manejo de seguridad HTTPS (evitar Mixed Content).
 * - Expresiones regulares (`/.../i`) para traducir errores técnicos a mensajes claros
 *   en español para el personal de la biblioteca.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DE BIBLIOVR?
 * - Importa el cliente configurado de `../lib/supabaseClient`.
 * - Se usa en el panel administrativo al crear o editar libros del inventario.
 * - La URL resultante se guarda en `portada_url` en la tabla `libros` y luego
 *   `bookService.js` y el panel 3D de libros la muestran como textura.
 * - El bucket y sus permisos SQL viven en `supabase/migrations/20261204_portadas_storage.sql`.
 * ============================================================================
 */

/**
 * Portadas de libros en Supabase Storage (bucket público "portadas").
 *
 * Antes de subir, la foto se reduce a un máximo de 800 px de alto y se guarda como JPG: una foto de
 * celular pesa varios MB y el menú del museo la carga como textura en 3D.
 * El bucket y sus reglas se crean con supabase/migrations/20261204_portadas_storage.sql.
 */

// Importamos dos cosas del cliente central de Supabase:
// - `supabase`: instancia conectada a nuestro proyecto en la nube.
// - `isSupabaseConfigured`: bandera booleana (`true`/`false`) que indica si las variables
//   de entorno existen y podemos comunicarnos con la base de datos y Storage.
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

// ----------------------------------------------------------------------------
// 1. CONSTANTES DE CONFIGURACIÓN
// ----------------------------------------------------------------------------

// Nombre exacto del "bucket" (carpeta raíz en la nube) dentro de Supabase Storage.
// Se exporta porque otros módulos o pruebas pueden necesitar referenciar el mismo nombre.
export const COVERS_BUCKET = 'portadas';

// Peso máximo permitido del archivo original ANTES de reducirlo: 10 MB.
// Escribir `10 * 1024 * 1024` es mucho más legible que poner `10485760` a secas:
// 1 KB = 1024 bytes, 1 MB = 1024 * 1024 bytes, por lo tanto 10 MB = 10 * 1024 * 1024.
export const MAX_COVER_BYTES = 10 * 1024 * 1024; // archivo original (antes de reducir)

// Altura máxima en píxeles que tendrá la portada después de optimizarla.
// 800 px es más que suficiente para verse nítida en una tarjeta 3D sin gastar demasiada VRAM.
const MAX_COVER_HEIGHT = 800;

// Lista blanca de tipos MIME permitidos. Evita que alguien suba por error un PDF,
// un video o un ejecutable en el campo de portada.
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// ----------------------------------------------------------------------------
// 2. VALIDACIONES DE ARCHIVO Y URL
// ----------------------------------------------------------------------------

/**
 * Revisa el archivo elegido; devuelve un mensaje de error o '' si está bien.
 *
 * Patrón de diseño útil: devolver un string vacío `''` cuando todo es válido y un
 * mensaje en español cuando hay error simplifica mucho la UI: basta hacer `if (error)`.
 */
export function validateCoverFile(file) {
  // Si el usuario no seleccionó ningún archivo (es `null` o `undefined`), avisamos.
  if (!file) return 'Elige una imagen.';
  // Comprobamos si el tipo MIME del archivo (ej. `'image/png'`) está dentro de `ACCEPTED_TYPES`.
  if (!ACCEPTED_TYPES.includes(file.type)) return 'La portada debe ser una imagen JPG, PNG o WEBP.';
  // Verificamos que el peso en bytes (`file.size`) no rebase el límite de 10 MB.
  if (file.size > MAX_COVER_BYTES) return 'La imagen pesa más de 10 MB. Elige una más ligera.';
  // Si pasó todas las pruebas, devolvemos cadena vacía indicando "sin errores".
  return '';
}

/**
 * URL válida para portada: https (el sitio publicado bloquea imágenes http) o una ruta del propio sitio.
 *
 * Nota sobre navegadores: cuando tu web está publicada con candado HTTPS, el navegador
 * bloquea o advierte si intentas cargar imágenes por `http://` inseguro ("Mixed Content").
 */
export function isValidCoverUrl(value) {
  // Convertimos a texto de forma segura (`value || ''` evita `'null'` o `'undefined'`)
  // y quitamos espacios accidentales al inicio y al final con `.trim()`.
  const url = String(value || '').trim();
  // Si el campo está vacío, lo consideramos válido porque una portada es opcional.
  if (!url) return true; // vacío = sin portada
  // Si empieza con `'/'` (por ejemplo `'/portadas/libro1.jpg'`), es una ruta local
  // alojada en el mismo servidor del sitio, así que siempre es segura.
  if (url.startsWith('/')) return true;
  // Si no es ruta local, intentamos analizarla con el constructor nativo `URL`.
  try {
    // Si `url` tiene un formato inválido (ej. `"hola mundo"`), `new URL` lanza una excepción.
    const parsed = new URL(url);
    // Solo aceptamos el protocolo `'https:'` (descarta `'http:'`, `'javascript:'`, `'ftp:'`, etc.).
    return parsed.protocol === 'https:';
  } catch {
    // Si falló el análisis de URL, significa que el texto no es una dirección web válida.
    return false;
  }
}

// ----------------------------------------------------------------------------
// 3. OPTIMIZACIÓN DE IMAGEN EN EL NAVEGADOR (RESIZE + COMPRESIÓN JPG)
// ----------------------------------------------------------------------------

/**
 * Reduce la imagen (si el navegador puede) y la devuelve como Blob JPG.
 * Esta función es privada (no lleva `export`) porque solo la usa `uploadCover`.
 */
async function shrinkImage(file) {
  // Verificamos que el entorno soporte `createImageBitmap` y `document` (DOM del navegador).
  // Si estamos en un entorno sin DOM (como tests en Node) o un navegador muy antiguo,
  // devolvemos el `file` original sin modificar como respaldo seguro.
  if (typeof globalThis.createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  try {
    // Decodificamos el archivo de imagen a un mapa de bits rápido fuera del hilo principal.
    const bitmap = await globalThis.createImageBitmap(file);
    // Calculamos el factor de escala proporcional:
    // - Si la imagen mide 1600 px de alto, `800 / 1600 = 0.5` (se reduce a la mitad).
    // - Si ya mide 500 px de alto, `800 / 500 = 1.6`, pero `Math.min(1, ...)` lo deja en `1`
    //   para NUNCA estirar ni pixelar imágenes que ya eran pequeñas.
    const scale = Math.min(1, MAX_COVER_HEIGHT / bitmap.height);
    // Creamos un elemento `<canvas>` temporal en memoria (no hace falta insertarlo en el HTML).
    const canvas = document.createElement('canvas');
    // Calculamos el nuevo ancho y alto redondeados a números enteros para evitar bordes borrosos.
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    // Pedimos el contexto de dibujo 2D del canvas (nuestro "pincel" digital).
    const ctx = canvas.getContext('2d');
    // Rellenamos todo el fondo de blanco antes de dibujar la imagen.
    // Truco clásico: el formato JPG no soporta transparencia; si suben un PNG transparente
    // sin pintar fondo blanco primero, los píxeles transparentes se volverían negros.
    ctx.fillStyle = '#ffffff'; // PNG con transparencia: fondo blanco en lugar de negro
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Dibujamos el bitmap original escalado exactamente al tamaño del canvas.
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // Liberamos manualmente la memoria gráfica que ocupaba el bitmap (buena práctica en móviles/VR).
    // Usamos `?.()` por si alguna implementación no expone `.close`.
    bitmap.close?.();
    // `canvas.toBlob` funciona con callback, no con Promise.
    // Aquí lo envolvemos en `new Promise((resolve) => ...)` para poder usar `await`.
    // Lo exportamos como `'image/jpeg'` con calidad `0.85` (85%: excelente balance entre peso y nitidez).
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    // Si por alguna razón `toBlob` devolvió `null`, caemos de regreso al archivo original.
    return blob || file;
  } catch {
    // Si cualquier paso falla (imagen corrupta, falta de memoria, etc.),
    // no bloqueamos la subida: simplemente devolvemos el archivo original.
    return file;
  }
}

// ----------------------------------------------------------------------------
// 4. GENERACIÓN DE NOMBRES ÚNICOS Y SUBIDA A SUPABASE STORAGE
// ----------------------------------------------------------------------------

/**
 * Genera un nombre de archivo aleatorio con extensión `.jpg`.
 * Así evitamos que dos portadas llamadas "foto.jpg" se choquen o se sobrescriban,
 * y también evitamos problemas con acentos, espacios o caracteres especiales en URLs.
 */
function randomName() {
  // Preferimos `crypto.randomUUID()` (estándar criptográfico que genera IDs únicos tipo UUID v4).
  // Si el navegador no lo soporta, construimos un ID de respaldo combinando la marca de tiempo
  // actual (`Date.now()`) + un número aleatorio convertido a base 36 (dígitos 0-9 y letras a-z).
  const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  // Devolvemos el identificador seguido de la extensión `.jpg`.
  return `${id}.jpg`;
}

/**
 * Sube la portada y devuelve su URL pública.
 * Esta es la función principal que llaman los formularios del panel administrativo.
 */
export async function uploadCover(file) {
  // Paso 1: validamos el archivo antes de hacer cualquier trabajo pesado o petición de red.
  const problem = validateCoverFile(file);
  // Si hubo algún problema de validación, lanzamos un Error con el mensaje amigable para la UI.
  if (problem) throw new Error(problem);
  // Paso 2: comprobamos que Supabase esté configurado correctamente en este entorno.
  if (!isSupabaseConfigured) throw new Error('No hay conexión con la base de datos para subir la portada.');

  // Paso 3: reducimos la imagen en el navegador para ahorrar datos y memoria 3D.
  const blob = await shrinkImage(file);
  // Paso 4: creamos un nombre único para guardarla dentro del bucket `"portadas"`.
  const path = randomName();
  // Paso 5: subimos el Blob a Supabase Storage y desestructuramos `{ error }` de la respuesta.
  const { error } = await supabase.storage
    // Seleccionamos el bucket público `"portadas"`.
    .from(COVERS_BUCKET)
    // Subimos el archivo indicando:
    // - `contentType: 'image/jpeg'`: le dice al navegador cómo interpretar el archivo al abrirlo.
    // - `cacheControl: '31536000'`: 1 año en segundos (como cada nombre es aleatorio e inmutable,
    //   el navegador puede cachear la portada de forma agresiva y cargar el museo rapidísimo).
    // - `upsert: false`: prohíbe sobrescribir un archivo existente con el mismo nombre.
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
  // Paso 6: si Supabase reportó un error, lo analizamos para dar un mensaje claro en español.
  if (error) {
    // Extraemos el texto del error de forma segura (cadena vacía si no trae `message`).
    const msg = error.message || '';
    // Expresión regular insensible a mayúsculas (`/i`): detecta si el bucket aún no existe.
    if (/bucket not found/i.test(msg)) {
      throw new Error('Falta crear el espacio de portadas en Supabase (migración 20261204_portadas_storage.sql).');
    }
    // Detecta fallos de políticas de seguridad (RLS) o permisos insuficientes en Supabase.
    if (/row-level security|unauthorized|permission/i.test(msg)) {
      throw new Error('Tu cuenta no tiene permiso para subir portadas. Debe tener rol admin o bibliotecario.');
    }
    // Para cualquier otro error (red caída, límite excedido, etc.), mostramos el detalle.
    throw new Error(`No se pudo subir la portada. ${msg}`);
  }
  // Paso 7: una vez subida con éxito, pedimos a Supabase la URL pública definitiva de esa ruta.
  const { data } = supabase.storage.from(COVERS_BUCKET).getPublicUrl(path);
  // Devolvemos la URL pública lista para guardarse en la ficha del libro y cargarse en el museo 3D.
  return data.publicUrl;
}
