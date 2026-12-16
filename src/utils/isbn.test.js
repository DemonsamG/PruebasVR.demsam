/**
 * ============================================================================
 * EPISODIO: Pruebas de ISBN Tolerante, Open Library y Errores Amigables (isbn.test.js)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio probamos las utilidades que hacen súper fácil y libre
 * de frustraciones el registro de libros en el inventario de la biblioteca de BiblioVR.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Cuando el personal de la biblioteca captura un libro nuevo, el código ISBN puede
 * venir pegado con guiones, espacios, la palabra `"ISBN:"` o una `'x'` minúscula.
 * Además, nuestra app ofrece autocompletado consultando Open Library y traduce
 * errores técnicos de la base de datos (Supabase / PostgreSQL) a español claro.
 *
 * Este archivo de pruebas garantiza dos leyes clásicas de UX:
 *   1. Ley de Postel ("sé tolerante con lo que recibes"): `normalizeIsbn` y
 *      `validateIsbn` aceptan cualquier formato limpio o sucio, validan el
 *      dígito verificador de ISBN-10 e ISBN-13, permiten dejar el campo vacío
 *      (opcional) y muestran mensajes claros en español cuando hay un error.
 *   2. Ley de Tesler (absorbe la complejidad en el sistema): `lookupIsbn` mapea
 *      automáticamente los datos de Open Library a los campos del formulario,
 *      ahorra peticiones de red innecesarias si el ISBN es inválido y sobrevive
 *      a caídas de internet sin romper la pantalla.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Pruebas con expresiones regulares en Vitest usando `.toMatch(/patron/)` para
 *   verificar fragmentos clave de mensajes de error dirigidos al usuario.
 * - Verificación parcial de objetos con `.toMatchObject({...})`.
 * - Matchers asimétricos como `expect.stringContaining(...)` para comprobar que
 *   la URL enviada a `fetch` incluye el código ISBN limpio.
 * - Mocking de `fetch` asíncrono con `vi.fn().mockResolvedValue(...)` y simulación
 *   de desconexión con `vi.fn().mockRejectedValue(...)`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba todas las funciones exportadas por `src/utils/isbn.js`, que se utilizan
 *   en el formulario administrativo de libros `src/views/BooksManagementView.jsx`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES DE VITEST Y DE LAS UTILIDADES DE ISBN
// ----------------------------------------------------------------------------

// Importamos las funciones principales de Vitest (`vi` nos sirve para simular `fetch`).
import { describe, it, expect, vi } from 'vitest';

// Importamos las 4 funciones del módulo `isbn.js` que vamos a someter a prueba.
import { normalizeIsbn, validateIsbn, lookupIsbn, friendlyErrorMessage } from './isbn.js';

// ----------------------------------------------------------------------------
// 2. SUITE 1: NORMALIZACIÓN Y VALIDACIÓN DE ISBN (LEY DE POSTEL)
// ----------------------------------------------------------------------------

describe('ISBN tolerante (Ley de Postel)', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1: Limpieza de guiones, espacios, prefijo "ISBN:" y letra 'x'
  // --------------------------------------------------------------------------
  it('normaliza guiones, espacios, prefijo ISBN y x minúscula', () => {
    // Quita los guiones estándar de un ISBN-13 mexicano real.
    expect(normalizeIsbn('978-607-8423-62-0')).toBe('9786078423620');
    // Quita espacios al inicio/final, el prefijo 'ISBN:' y espacios intermedios.
    expect(normalizeIsbn(' ISBN: 978 607 8423 62 0 ')).toBe('9786078423620');
    // Quita guiones y convierte la 'x' minúscula final (válida en ISBN-10) a 'X' mayúscula.
    expect(normalizeIsbn('0-306-40615-x')).toBe('030640615X');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Validación matemática de ISBN-10 e ISBN-13 auténticos
  // --------------------------------------------------------------------------
  it('acepta ISBN-10 e ISBN-13 válidos en distintos formatos', () => {
    // ISBN-10 válido con guiones (pasa el checksum módulo 11).
    expect(validateIsbn('968-29-8518-8').valid).toBe(true);
    // ISBN-13 válido sin separadores (pasa el checksum módulo 10).
    expect(validateIsbn('9786078423620').valid).toBe(true);
    // ISBN-10 válido separado por espacios en lugar de guiones.
    expect(validateIsbn('0 306 40615 2').valid).toBe(true);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: El ISBN es opcional en el inventario (libros antiguos o artesanales)
  // --------------------------------------------------------------------------
  it('el campo vacío es válido (opcional)', () => {
    // Dejar el input vacío no debe bloquear al bibliotecario al guardar un libro.
    expect(validateIsbn('').valid).toBe(true);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 4: Mensajes de error comprensibles para cada fallo de captura
  // --------------------------------------------------------------------------
  it('da mensajes claros para longitud o dígito verificador incorrecto', () => {
    // Solo 5 dígitos -> explica que deben ser 10 o 13 dígitos.
    expect(validateIsbn('12345').message).toMatch(/10 o 13 dígitos/);
    // Último dígito cambiado de '0' a '1' -> detecta el error matemático del dígito verificador.
    expect(validateIsbn('978-607-8423-62-1').message).toMatch(/dígito verificador/);
    // Letras inválidas ('ABC') -> avisa que solo se permiten números (y X final en ISBN-10).
    expect(validateIsbn('ABC').message).toMatch(/solo puede contener números/);
  });
});

// ----------------------------------------------------------------------------
// 3. SUITE 2: AUTOCOMPLETADO CON OPEN LIBRARY Y TRADUCCIÓN DE ERRORES (LEY DE TESLER)
// ----------------------------------------------------------------------------

describe('Autocompletado por ISBN (Ley de Tesler)', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 5: Consulta exitosa a Open Library y mapeo a campos en español
  // --------------------------------------------------------------------------
  // Usamos `async` porque `lookupIsbn` hace una petición asíncrona con `fetch`.
  it('mapea la respuesta de Open Library a campos del formulario', async () => {
    // Creamos un `fetch` simulado que devuelve la estructura JSON real de Open Library.
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      // El método `.json()` también es asíncrono y resuelve el diccionario indexado por `'ISBN:<codigo>'`.
      json: async () => ({
        'ISBN:9786078423620': {
          title: 'La cultura wixárika',
          authors: [{ name: 'Sarah Corona Berkin' }],
          publishers: [{ name: 'CONACULTA' }],
          publish_date: 'March 2015'
        }
      })
    });

    // Pasamos un ISBN con guiones e inyectamos `fetchMock` para no depender de internet.
    const data = await lookupIsbn('978-607-8423-62-0', fetchMock);
    // Verificamos que la URL solicitada incluyó el ISBN ya normalizado (sin guiones).
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('ISBN:9786078423620'));
    // Comprobamos con `.toMatchObject()` que los campos en inglés se tradujeron bien al esquema
    // del formulario en español (incluyendo la extracción numérica del año `2015` desde `'March 2015'`).
    expect(data).toMatchObject({
      titulo: 'La cultura wixárika',
      autor: 'Sarah Corona Berkin',
      editorial: 'CONACULTA',
      anio: 2015
    });
  });

  // --------------------------------------------------------------------------
  // PRUEBA 6: Ahorro de red ante ISBN inválido y resiliencia ante caídas de red
  // --------------------------------------------------------------------------
  it('no consulta la red con un ISBN inválido y tolera fallos de red', async () => {
    // Espía vacío para verificar que ni siquiera se intente hacer una petición HTTP.
    const fetchMock = vi.fn();
    // Con un ISBN inválido ('123'), devuelve `null` al instante...
    expect(await lookupIsbn('123', fetchMock)).toBeNull();
    // ...y confirmamos que `fetchMock` jamás fue invocado.
    expect(fetchMock).not.toHaveBeenCalled();

    // Ahora simulamos una caída de internet (`mockRejectedValue` lanza error en `fetch`).
    const failing = vi.fn().mockRejectedValue(new Error('Failed to fetch'));
    // Aunque falle la red, `lookupIsbn` atrapa el error y devuelve `null` para permitir captura manual.
    expect(await lookupIsbn('9786078423620', failing)).toBeNull();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 7: Traducción de códigos de PostgreSQL/Supabase y red a español humano
  // --------------------------------------------------------------------------
  it('traduce errores técnicos a mensajes en español', () => {
    // Código `23505` (clave única duplicada en PostgreSQL) -> mensaje claro "Ya existe...".
    expect(friendlyErrorMessage({ code: '23505', message: 'duplicate key' })).toMatch(/Ya existe/);
    // Error típico del navegador cuando se pierde Wi-Fi -> mensaje claro sobre revisar la conexión.
    expect(friendlyErrorMessage(new Error('Failed to fetch'))).toMatch(/conexión/);
  });
});
