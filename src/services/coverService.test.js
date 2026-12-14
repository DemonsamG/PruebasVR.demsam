/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Pruebas de Validación y Subida de Portadas de Libros
 * Archivo: src/services/coverService.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este episodio donde probamos las reglas de seguridad y
 * validación para las portadas de los libros de BiblioVR.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * En el panel administrativo del Museo Virtual Wixárika, el personal de la
 * biblioteca puede subir fotos de portadas o pegar enlaces web a portadas de
 * libros. Si alguien intenta subir un PDF por error, una foto gigante de 11 MB
 * o un enlace inseguro `http://` (que los navegadores bloquean por "Contenido
 * Mixto" dentro de sitios HTTPS), la experiencia 3D se vería afectada.
 * Este archivo valida automáticamente que:
 *   1. Solo se acepten imágenes JPG, PNG o WEBP de máximo 10 MB.
 *   2. Las URLs de portadas sean siempre `https://`, rutas internas del sitio
 *      (`/portadas/...`) o vacías (sin portada), rechazando `http://` o rutas sueltas.
 *   3. Si no hay conexión configurada con Supabase, `uploadCover` falle limpiamente
 *      con un mensaje claro en español en lugar de intentar subir a la nada.
 *   4. Al quitar una portada (cadena vacía `''`), `toDatabaseRow` la transforme
 *      en `null` para guardarla correctamente en PostgreSQL (Supabase).
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Pruebas de funciones de validación: comprobar tanto los casos válidos
 *   ("camino feliz") como los casos inválidos ("casos borde" o errores esperados).
 * - Objetos falsos ligeros (plain objects): en lugar de crear un `File` real del
 *   navegador, pasamos `{ type: 'image/jpeg', size: 1000 }` porque la función
 *   solo necesita leer `.type` y `.size`.
 * - Pruebas asíncronas de errores con `async / await` y `.rejects.toThrow(/.../)`:
 *   cómo comprobar que una Promesa sea rechazada con un mensaje específico.
 * - `.toBeNull()` vs `.toBe('')`: la diferencia entre "sin valor en SQL (`null`)"
 *   y "cadena vacía (`''`)".
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba las funciones `validateCoverFile`, `isValidCoverUrl` y `uploadCover`
 *   de `src/services/coverService.js`.
 * - También verifica `toDatabaseRow` de `src/services/inventoryService.js` para
 *   garantizar que el campo `portada_url` llegue limpio a la tabla `libros` en Supabase.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Vitest y funciones de portadas e inventario
// ----------------------------------------------------------------------------

// Funciones principales de Vitest para definir la suite, los casos y las aserciones.
import { describe, it, expect } from 'vitest';

// Importamos las utilidades de validación y carga del servicio de portadas.
import { validateCoverFile, isValidCoverUrl, uploadCover } from './coverService.js';

// Importamos `toDatabaseRow` del servicio de inventario para comprobar cómo se
// prepara el campo `portada_url` justo antes de enviarlo a la base de datos.
import { toDatabaseRow } from './inventoryService.js';

// ----------------------------------------------------------------------------
// 2. SUITE DE PRUEBAS: Reglas de negocio para portadas de libros
// ----------------------------------------------------------------------------

describe('Portadas de libros', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1: Validación de tipo MIME y peso máximo (10 MB)
  // --------------------------------------------------------------------------
  it('acepta solo imágenes JPG, PNG o WEBP de hasta 10 MB', () => {
    // Una cadena vacía `''` significa "sin error, el archivo es válido".
    // Probamos con un archivo simulado JPG de 1000 bytes (~1 KB): debe pasar.
    expect(validateCoverFile({ type: 'image/jpeg', size: 1000 })).toBe('');

    // Probamos con un archivo simulado WEBP de 1000 bytes: también debe pasar.
    expect(validateCoverFile({ type: 'image/webp', size: 1000 })).toBe('');

    // Si alguien intenta subir un PDF, debe devolver un mensaje de error que
    // mencione los formatos permitidos (`JPG, PNG o WEBP`).
    expect(validateCoverFile({ type: 'application/pdf', size: 1000 })).toMatch(/JPG, PNG o WEBP/);

    // Probamos un PNG de 11 MB (`11 * 1024 * 1024` bytes): supera el límite, así
    // que el mensaje de error debe mencionar `10 MB`.
    expect(validateCoverFile({ type: 'image/png', size: 11 * 1024 * 1024 })).toMatch(/10 MB/);

    // Si el usuario no eligió ningún archivo (`null`), debe devolver una indicación
    // amigable que contenga la palabra `Elige`.
    expect(validateCoverFile(null)).toMatch(/Elige/);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Validación de URLs seguras (HTTPS o rutas internas del sitio)
  // --------------------------------------------------------------------------
  it('las direcciones deben ser https o rutas del sitio (http lo bloquea el navegador)', () => {
    // Dejar la URL vacía está permitido (significa "este libro no tiene portada").
    expect(isValidCoverUrl('')).toBe(true);

    // Una ruta relativa a la raíz del sitio (empieza con `/`) es válida porque
    // apunta a archivos servidos desde nuestra propia carpeta `public/portadas/`.
    expect(isValidCoverUrl('/portadas/portada_relatos_huicholes.jpg')).toBe(true);

    // Una dirección externa segura con `https://` también es válida.
    expect(isValidCoverUrl('https://covers.openlibrary.org/b/id/1-M.jpg')).toBe(true);

    // Una dirección `http://` (sin la "s" de seguro) debe rechazarse (`false`)
    // porque en producción bajo HTTPS los navegadores la bloquean por seguridad.
    expect(isValidCoverUrl('http://ejemplo.com/a.jpg')).toBe(false);

    // Un nombre de archivo suelto sin `/` ni protocolo tampoco es una URL válida.
    expect(isValidCoverUrl('portada.jpg')).toBe(false);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Comportamiento offline / sin Supabase configurado
  // --------------------------------------------------------------------------
  // Marcamos la función de prueba como `async` porque `uploadCover` devuelve una Promesa.
  it('sin conexión a la base de datos no intenta subir', async () => {
    // En el entorno de pruebas no hay credenciales activas de Supabase.
    // `await expect(...).rejects.toThrow(/conexión/)` comprueba que la Promesa
    // sea rechazada (falle) y que el mensaje del error incluya la palabra "conexión".
    await expect(uploadCover({ type: 'image/jpeg', size: 10 })).rejects.toThrow(/conexión/);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 4: Conversión de portada vacía a `null` para PostgreSQL / Supabase
  // --------------------------------------------------------------------------
  it('quitar la portada se guarda como vacío en la base de datos', () => {
    // Si el bibliotecario borra la URL (`portada_url: ''`), `toDatabaseRow` debe
    // convertirla en `null` para que en la base de datos quede limpia y sin texto vacío.
    expect(toDatabaseRow({ titulo: 'T', portada_url: '' }).portada_url).toBeNull();

    // En cambio, si hay una URL válida, debe conservarse intacta en el objeto final.
    expect(toDatabaseRow({ titulo: 'T', portada_url: 'https://x/y.jpg' }).portada_url).toBe('https://x/y.jpg');
  });
});
