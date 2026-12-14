/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Pruebas del Inventario CRUD de Culturas Vivas
 * Archivo: src/services/culturalAndInventoryService.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este episodio donde ponemos a prueba el "corazón CRUD"
 * (Crear, Leer, Actualizar y Eliminar) del inventario de libros de la
 * Biblioteca Pública Profesor Solón Argüello dentro de BiblioVR.
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * El inventario de BiblioVR está dedicado exclusivamente a libros sobre las
 * Culturas Vivas de Nayarit (`Wixárika`, `Náayeri`, `O'dam`, `Meshikan / Mexicanero`).
 * Cuando no hay conexión a Supabase (como en pruebas unitarias o modo offline),
 * `inventoryService.js` guarda todo en `window.localStorage`.
 * Este archivo verifica automáticamente todo el ciclo de vida de un libro:
 *   1. Integridad cultural: todos los libros manejados pertenecen a una de las
 *      culturas vivas válidas.
 *   2. Alta (Create): se puede agregar un libro nuevo, se le asigna un `id` y
 *      aparece al listar el inventario.
 *   3. Edición (Update): se pueden modificar campos como título y stock.
 *   4. Baja (Delete): se puede eliminar un libro y desaparece del listado.
 *   5. Ajuste rápido de stock (`adjustStock`): si el stock llega a `0`, la
 *      bandera `disponible` cambia automáticamente a `false`; al reponer
 *      ejemplares, vuelve a `true`.
 *   6. Conmutador de recomendación (`toggleRecommendation`): activa y desactiva
 *      si un libro se destaca dentro de la sala VR.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Bloques `describe` anidados: organizar una suite general y sub-suites por módulo.
 * - Limpieza de `window.localStorage.clear()` en `beforeEach`: fundamental para
 *   que los libros guardados en una prueba no "sobrevivan" y rompan la siguiente.
 * - Programación defensiva en tests (`typeof window !== 'undefined' && window.localStorage`).
 * - Pruebas CRUD asíncronas (`async / await`): aunque en modo local usa
 *   `localStorage`, el servicio mantiene la misma interfaz asíncrona que Supabase.
 * - Métodos funcionales de arreglos en aserciones: `.forEach(...)` para validar
 *   cada elemento y `.some(...)` para comprobar presencia o ausencia por `id` o `titulo`.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba las operaciones CRUD exportadas por `src/services/inventoryService.js`.
 * - Respalda el panel administrativo de bibliotecarios (`src/views/BooksManagementView.jsx`),
 *   las estadísticas (`DashboardView.jsx`) y los libros mostrados en la sala 3D
 *   (`RecommendedBooksPanel.jsx` / `bookService.js`).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Vitest y operaciones CRUD del servicio de inventario
// ----------------------------------------------------------------------------

// Herramientas de Vitest para estructurar pruebas, hacer comprobaciones y
// ejecutar una limpieza previa (`beforeEach`) antes de cada caso.
import { describe, it, expect, beforeEach } from 'vitest';

// Importamos todas las funciones CRUD y utilidades de `inventoryService.js`:
// - `getInventoryBooks`: obtiene la lista completa de libros del inventario.
// - `addBookToInventory`: crea y guarda un nuevo libro.
// - `updateBookInInventory`: modifica campos de un libro existente por su `id`.
// - `removeBookFromInventory`: elimina un libro por su `id`.
// - `adjustStock`: suma o resta ejemplares y actualiza `disponible` automáticamente.
// - `toggleRecommendation`: alterna `recomendado` entre `true` y `false`.
// - `DEFAULT_INVENTORY_BOOKS`: catálogo base incluido en el servicio.
import {
  getInventoryBooks,
  addBookToInventory,
  updateBookInInventory,
  removeBookFromInventory,
  adjustStock,
  toggleRecommendation,
  DEFAULT_INVENTORY_BOOKS
} from './inventoryService.js';

// ----------------------------------------------------------------------------
// 2. SUITE PRINCIPAL: Control de Inventario de Libros de Culturas Vivas
// ----------------------------------------------------------------------------

describe('Control de Inventario de Libros de Culturas Vivas', () => {
  // Antes de CADA prueba limpiamos `localStorage` (si existe en el entorno)
  // para garantizar que cada test arranque con un almacenamiento 100% limpio.
  beforeEach(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  // Sub-suite enfocada específicamente en el comportamiento de `inventoryService`.
  describe('inventoryService (Inventario Exclusivo de Culturas Vivas)', () => {
    // ------------------------------------------------------------------------
    // PRUEBA 1: Regla de dominio — solo culturas vivas válidas
    // ------------------------------------------------------------------------
    it('debe manejar únicamente libros pertenecientes a las culturas vivas recomendadas o registradas', async () => {
      // Agregamos un libro wixárika para asegurar que haya registros activos.
      await addBookToInventory({
        titulo: 'El Fuego Sagrado de Wirikuta',
        autor: 'Ramón Medina',
        cultura: 'Wixárika'
      });

      // Consultamos todo el inventario y verificamos que no esté vacío.
      const books = await getInventoryBooks();
      expect(books.length).toBeGreaterThan(0);

      // Lista blanca oficial de las 4 culturas vivas admitidas en BiblioVR.
      const validCultures = ['Wixárika', 'Náayeri', "O'dam", 'Meshikan / Mexicanero'];

      // Recorremos cada libro del inventario y comprobamos que su campo `cultura`
      // esté contenido (`.toContain`) dentro de esa lista oficial.
      books.forEach((b) => {
        expect(validCultures).toContain(b.cultura);
      });
    });

    // ------------------------------------------------------------------------
    // PRUEBA 2: Alta de libro (CREATE)
    // ------------------------------------------------------------------------
    it('permite agregar un nuevo libro de cultura viva al inventario', async () => {
      // Creamos un libro completo con stock, disponibilidad, recomendación y año.
      const book = await addBookToInventory({
        titulo: 'Crónicas Sagradas de Wirikuta',
        autor: 'Investigador Solón',
        cultura: 'Wixárika',
        stock: 5,
        disponible: true,
        recomendado: true,
        anio: 2024
      });

      // Verificamos que el servicio le haya generado un `id` automáticamente y
      // que haya respetado el `stock` y la `cultura`.
      expect(book.id).toBeDefined();
      expect(book.stock).toBe(5);
      expect(book.cultura).toBe('Wixárika');

      // Volvemos a consultar el inventario completo y confirmamos que el nuevo
      // libro realmente quedó persistido (`.some(...)` encuentra al menos uno).
      const all = await getInventoryBooks();
      expect(all.some((b) => b.titulo === 'Crónicas Sagradas de Wirikuta')).toBe(true);
    });

    // ------------------------------------------------------------------------
    // PRUEBA 3: Edición de libro existente (UPDATE)
    // ------------------------------------------------------------------------
    it('permite actualizar los datos de un libro en el inventario', async () => {
      // Paso 1: Creamos un libro base con datos iniciales.
      const book = await addBookToInventory({
        titulo: 'Libro Edición Original',
        autor: 'Autor Base',
        cultura: 'Wixárika',
        stock: 4
      });

      // Paso 2: Actualizamos únicamente su título y su stock pasando su `id`.
      const updated = await updateBookInInventory(book.id, {
        titulo: 'Libro Edición Corregida',
        stock: 8
      });

      // Paso 3: Verificamos que el objeto devuelto refleje los valores nuevos.
      expect(updated.titulo).toBe('Libro Edición Corregida');
      expect(updated.stock).toBe(8);
    });

    // ------------------------------------------------------------------------
    // PRUEBA 4: Eliminación de libro (DELETE)
    // ------------------------------------------------------------------------
    it('permite quitar un libro del inventario', async () => {
      // Creamos un libro temporal que luego eliminaremos.
      const book = await addBookToInventory({
        titulo: 'Libro a Eliminar',
        autor: 'Autor Temporal',
        cultura: 'Náayeri',
        stock: 2
      });

      // Llamamos a `removeBookFromInventory` con su `id`; debe devolver `true` indicando éxito.
      const removed = await removeBookFromInventory(book.id);
      expect(removed).toBe(true);

      // Consultamos nuevamente el inventario y comprobamos que ese `id` ya NO exista (`false`).
      const all = await getInventoryBooks();
      expect(all.some((b) => b.id === book.id)).toBe(false);
    });

    // ------------------------------------------------------------------------
    // PRUEBA 5: Ajuste dinámico de stock y sincronización automática de `disponible`
    // ------------------------------------------------------------------------
    it('permite ajustar rápidamente el stock y conmuta la disponibilidad', async () => {
      // Creamos un libro con exactamente 1 ejemplar disponible en estante.
      const book = await addBookToInventory({
        titulo: 'Libro de Stock Dinámico',
        autor: 'Autor Stock',
        cultura: "O'dam",
        stock: 1,
        disponible: true
      });

      // Caso A: Restamos 1 ejemplar (`-1`) -> el stock baja a `0` y el servicio
      // marca automáticamente `disponible` como `false` (agotado).
      // Restar 1 -> stock 0 -> no disponible
      const depleted = await adjustStock(book.id, -1);
      expect(depleted.stock).toBe(0);
      expect(depleted.disponible).toBe(false);

      // Caso B: Sumamos 3 ejemplares (`+3`) -> el stock sube a `3` y el servicio
      // vuelve a marcar automáticamente `disponible` como `true`.
      // Sumar 3 -> stock 3 -> disponible
      const replenished = await adjustStock(book.id, 3);
      expect(replenished.stock).toBe(3);
      expect(replenished.disponible).toBe(true);
    });

    // ------------------------------------------------------------------------
    // PRUEBA 6: Activar y desactivar recomendación en sala VR (toggle)
    // ------------------------------------------------------------------------
    it('permite conmutar el estado de recomendación en la sala VR', async () => {
      // Creamos un libro que inicialmente NO está marcado como recomendado (`false`).
      const book = await addBookToInventory({
        titulo: 'Libro Recomendación Test',
        autor: 'Autor Test',
        cultura: 'Wixárika',
        recomendado: false
      });

      // Primer toggle: pasa de `false` a `true` (ahora aparece recomendado en VR).
      const toggledOn = await toggleRecommendation(book.id);
      expect(toggledOn.recomendado).toBe(true);

      // Segundo toggle: regresa de `true` a `false` (se oculta de recomendados).
      const toggledOff = await toggleRecommendation(book.id);
      expect(toggledOff.recomendado).toBe(false);
    });
  });
});
