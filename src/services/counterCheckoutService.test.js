/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Pruebas del Carrito de Apartado para Mostrador
 * Archivo: src/services/counterCheckoutService.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este episodio donde probamos el "carrito de biblioteca"
 * del Museo Virtual Wixárika (BiblioVR), desarrollado en el Sprint 5.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Cuando un visitante recorre las salas del museo virtual en la Biblioteca
 * Pública Profesor Solón Argüello, puede apartar libros que le llamaron la
 * atención para pedirlos en físico al llegar al mostrador usando un folio
 * (por ejemplo, `SOLON-VR-4821`).
 * Este archivo de pruebas garantiza que toda esa experiencia funcione sin fallos:
 *   1. Se genera un folio institucional con el formato `SOLON-VR-<dígitos>`.
 *   2. Se pueden apartar libros conservando su título y clasificación bibliográfica.
 *   3. Si el visitante pulsa dos veces el mismo libro, NO se duplica en la lista.
 *   4. Se puede quitar un libro individual o limpiar toda la lista al cerrar la visita.
 *   5. Los componentes suscritos (como el contador del botón o el modal de mostrador)
 *      reciben notificación inmediata cada vez que la lista cambia.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Vitest (`describe`, `it`, `expect`, `beforeEach`): cómo aislar pruebas que
 *   comparten estado en memoria/`sessionStorage` limpiando todo antes de cada test.
 * - Expresiones regulares con `.toMatch(/^SOLON-VR-\d+$/)`: validar un formato
 *   estricto de folio (`^` inicio, `\d+` uno o más dígitos, `$` fin).
 * - Aserciones útiles de Vitest: `.toBeDefined()`, `.toHaveLength(n)`, `.toBe(...)`.
 * - Cómo probar el patrón Publicador-Suscriptor (Observer / Pub-Sub): registrar
 *   un callback con `subscribeRequestedBooks`, disparar un cambio, comprobar que
 *   se recibió la nueva lista y desuscribirse con `unsub()` para evitar fugas.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba todas las funciones exportadas por `src/services/counterCheckoutService.js`.
 * - Respalda directamente la interfaz de `RecommendedBooksPanel.jsx` (botón de
 *   apartar/quitar libro) y `CounterCheckoutModal.jsx` (ticket final con folio
 *   para mostrar en el mostrador de la biblioteca).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Vitest y funciones del servicio de apartado para mostrador
// ----------------------------------------------------------------------------

// Importamos las piezas de Vitest:
// - `describe`: agrupa la suite de pruebas del servicio.
// - `it`: declara cada caso de prueba individual.
// - `expect`: comprueba que los resultados coincidan con lo esperado.
// - `beforeEach`: ejecuta una limpieza automática antes de cada `it(...)`.
import { describe, it, expect, beforeEach } from 'vitest';

// Importamos toda la API pública de `counterCheckoutService.js`:
// - `getRequestedBooks`: devuelve la lista actual de libros apartados.
// - `addRequestedBook`: agrega un libro a la lista (sin duplicar).
// - `removeRequestedBook`: elimina un libro por su `id`.
// - `isBookRequested`: devuelve `true`/`false` si un libro ya está apartado.
// - `clearRequestedBooks`: vacía la lista completa al finalizar la visita.
// - `getFolio`: genera o recupera el folio único de la visita (`SOLON-VR-...`).
// - `subscribeRequestedBooks`: permite escuchar cambios en tiempo real.
import {
  getRequestedBooks,
  addRequestedBook,
  removeRequestedBook,
  isBookRequested,
  clearRequestedBooks,
  getFolio,
  subscribeRequestedBooks
} from './counterCheckoutService.js';

// ----------------------------------------------------------------------------
// 2. SUITE DE PRUEBAS: counterCheckoutService (Sprint 5)
// ----------------------------------------------------------------------------

describe('counterCheckoutService (Sprint 5 - Luis Carlos Durán)', () => {
  // Antes de cada prueba vaciamos la lista de libros apartados para que los
  // libros agregados en un test nunca interfieran con los resultados del siguiente.
  beforeEach(() => {
    clearRequestedBooks();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1: Generación y formato del folio institucional para mostrador
  // --------------------------------------------------------------------------
  it('debe generar o recuperar un folio institucional para el mostrador', () => {
    // Pedimos el folio de la sesión actual.
    const folio = getFolio();

    // Verificamos que el folio exista (no sea `undefined`).
    expect(folio).toBeDefined();

    // Verificamos con una expresión regular que empiece exactamente con `SOLON-VR-`
    // seguido solo de uno o más dígitos numéricos (`\d+`) hasta el final (`$`).
    expect(folio).toMatch(/^SOLON-VR-\d+$/);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Apartar un libro y consultar si ya está en la lista
  // --------------------------------------------------------------------------
  it('permite apartar un libro para pedir en mostrador', () => {
    // Creamos un objeto libro de ejemplo con los campos reales que usa la biblioteca
    // (incluyendo su código de clasificación bibliográfica y la sección de la sala).
    const book = {
      id: 'lib-test-01',
      titulo: "El Fuego Sagrado y los Cantos del Mara'akame",
      autor: 'Ramón Medina Silva',
      cultura: 'Wixárika',
      codigo: '299.72 ECH-2022',
      seccion: 'Sala de Culturas Vivas & VR (SEC-VR-01)'
    };

    // Apartamos el libro; la función devuelve el arreglo actualizado de apartados.
    const requested = addRequestedBook(book);

    // Comprobamos que ahora haya exactamente 1 libro en la lista.
    expect(requested).toHaveLength(1);

    // Confirmamos que se conservaron intactos el título y el código de clasificación.
    expect(requested[0].titulo).toBe("El Fuego Sagrado y los Cantos del Mara'akame");
    expect(requested[0].codigo).toBe('299.72 ECH-2022');

    // Confirmamos que `isBookRequested` ahora reconoce este `id` como apartado (`true`).
    expect(isBookRequested('lib-test-01')).toBe(true);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Prevención de duplicados al pulsar varias veces el mismo libro
  // --------------------------------------------------------------------------
  it('evita duplicados al apartar el mismo libro múltiples veces', () => {
    // Definimos un libro de prueba sencillo.
    const book = {
      id: 'lib-test-02',
      titulo: 'Sabores del Nayar',
      autor: 'Dra. Luisa Gómez Tagle'
    };

    // Lo apartamos una primera vez...
    addRequestedBook(book);

    // ...y simulamos que el usuario vuelve a intentar apartar el MISMO libro.
    const result = addRequestedBook(book);

    // La lista debe seguir teniendo longitud 1 (cero duplicados).
    expect(result).toHaveLength(1);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 4: Quitar un libro específico de la lista de apartados
  // --------------------------------------------------------------------------
  it('permite quitar un libro de la lista de apartados para mostrador', () => {
    // Preparamos dos libros distintos para probar el borrado selectivo.
    const b1 = { id: 'b1', titulo: 'Libro 1' };
    const b2 = { id: 'b2', titulo: 'Libro 2' };

    // Agregamos ambos libros y comprobamos que el conteo sea 2.
    addRequestedBook(b1);
    addRequestedBook(b2);
    expect(getRequestedBooks()).toHaveLength(2);

    // Eliminamos únicamente el libro `'b1'` y guardamos la lista restante.
    const remaining = removeRequestedBook('b1');

    // Debe quedar solo 1 libro y tiene que ser `'b2'`.
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe('b2');

    // Verificamos los estados individuales: `'b1'` ya no está apartado y `'b2'` sigue ahí.
    expect(isBookRequested('b1')).toBe(false);
    expect(isBookRequested('b2')).toBe(true);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 5: Limpiar todos los apartados al terminar la visita
  // --------------------------------------------------------------------------
  it('permite limpiar todos los libros apartados al finalizar la visita', () => {
    // Agregamos dos libros para simular una visita con apartados activos.
    addRequestedBook({ id: 'b1', titulo: 'Libro 1' });
    addRequestedBook({ id: 'b2', titulo: 'Libro 2' });
    expect(getRequestedBooks()).toHaveLength(2);

    // Ejecutamos la limpieza total (lo que hace el botón "Finalizar visita").
    clearRequestedBooks();

    // La lista debe quedar completamente vacía (longitud 0).
    expect(getRequestedBooks()).toHaveLength(0);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 6: Notificación en tiempo real a suscriptores (Patrón Observer)
  // --------------------------------------------------------------------------
  it('notifica a los suscriptores cuando cambia la lista de apartados', () => {
    // Variable local donde capturaremos la última lista que nos envíe el servicio.
    let notifiedBooks = null;

    // Nos suscribimos a cambios; `subscribeRequestedBooks` devuelve una función
    // `unsub` para cancelar la suscripción cuando el componente se desmonte.
    const unsub = subscribeRequestedBooks((list) => {
      notifiedBooks = list;
    });

    // Al agregar un nuevo libro, el servicio debe avisar inmediatamente a nuestro callback.
    addRequestedBook({ id: 'b-sub', titulo: 'Libro Suscrito' });

    // Confirmamos que el suscriptor recibió la lista actualizada con el nuevo libro.
    expect(notifiedBooks).toHaveLength(1);
    expect(notifiedBooks[0].id).toBe('b-sub');

    // Cancelamos la suscripción al terminar la prueba (buena práctica de limpieza).
    unsub();
  });
});
