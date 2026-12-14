/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Probando la Gestión de Libros (Autocompletar ISBN y Edición)
 * Archivo: src/views/BooksManagementView.test.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! En el panel administrativo de BiblioVR,
 * los bibliotecarios gestionan el catálogo de libros reales de la biblioteca
 * (`BooksManagementView.jsx`). Dos flujos son importantísimos en el día a día:
 * 1. Autocompletar datos y portada de un libro usando su ISBN consultando la API
 *    pública de Open Library (`fetch`), para ahorrar tiempo al capturar libros.
 * 2. Editar un libro y guardarlo en Supabase:
 *    - Si Supabase devuelve un error (por ejemplo, código `'42501'` de falta de
 *      permisos RLS), el error debe mostrarse claramente DENTRO del modal y el
 *      modal debe permanecer abierto para que el bibliotecario no pierda lo que escribió.
 *    - Si el guardado sale bien, el modal debe cerrarse y mostrar un mensaje de
 *      confirmación ("actualizado exitosamente").
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Es una prueba de integración de UI (React + Vitest + jsdom) que monta la vista
 * completa `<BooksManagementView />`, simula los servicios de inventario/culturas
 * y `globalThis.fetch`, hace clic en botones reales del DOM y envía el formulario
 * exactamente como lo haría una persona en el navegador.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - Mocking de servicios asíncronos (`inventoryService` y `culturalService`) y
 *   reutilización de un espía `updateBookInInventory` reiniciado en `beforeEach`
 *   con `.mockReset()`, `.mockRejectedValue()` y `.mockResolvedValue()`.
 * - Uso de un helper `flush()` (`setTimeout(r, 0)` dentro de `act`) para esperar
 *   a que se resuelvan promesas y re-renders pendientes después de cargar datos
 *   o enviar formularios.
 * - Cómo interceptar `globalThis.fetch` temporalmente en un test y restaurarlo
 *   siempre dentro de `try / finally` para no afectar al resto de la suite.
 * - Cómo disparar envíos de formulario nativos con `form.requestSubmit()` y
 *   validar accesibilidad buscando alertas con `[role="alert"]`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba el componente `src/views/BooksManagementView.jsx`.
 * - Simula sus dependencias `src/services/inventoryService.js` y
 *   `src/services/culturalService.js`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES Y DATOS DE PRUEBA (FIXTURES + MOCKS)
// ----------------------------------------------------------------------------

// Importamos las herramientas de Vitest: `describe`, `it`, `expect`, `vi` (mocks),
// además de `beforeEach` (se ejecuta antes de cada prueba) y `afterEach` (al terminar).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';

// Importamos React para escribir JSX y `act` para sincronizar el ciclo de vida de React.
import React, { act } from 'react';

// `createRoot` monta `<BooksManagementView />` en el DOM simulado (jsdom).
import { createRoot } from 'react-dom/client';

// Fixture (dato de ejemplo fijo): representa un libro realista del inventario de la
// biblioteca, con UUID de Supabase, ISBN válido y sin portada asignada todavía.
const book = {
  id: '31941e66-2db5-451c-9cea-fa7abd84106c', titulo: 'Relatos', autor: 'Autora', cultura_id: 'c1', cultura: 'Wixárika',
  isbn: '968-29-8518-8', codigo: '968-29-8518-8', stock: 2, disponible: true, recomendado: true, anio: 1996,
  editorial: 'Ed', seccion: 'Sala', sinopsis: ''
};

// Espía reutilizable para `updateBookInInventory`: cada prueba configurará si debe
// fallar (`mockRejectedValue`) o tener éxito (`mockResolvedValue`).
const updateBookInInventory = vi.fn();

// Mockeamos `inventoryService`:
// - `getInventoryBooks`: devuelve de forma asíncrona un arreglo con nuestro libro de ejemplo.
// - `updateBookInInventory`: delega en nuestro espía `updateBookInInventory(...a)`.
// - `subscribeInventory`: devuelve una función vacía `() => {}` simulando la desuscripción en tiempo real.
vi.mock('../services/inventoryService', () => ({
  getInventoryBooks: vi.fn(async () => [book]),
  addBookToInventory: vi.fn(),
  updateBookInInventory: (...a) => updateBookInInventory(...a),
  removeBookFromInventory: vi.fn(),
  adjustStock: vi.fn(),
  toggleRecommendation: vi.fn(),
  subscribeInventory: () => () => {}
}));

// Mockeamos `culturalService` para que el selector de culturas del formulario cargue
// instantáneamente la cultura "Wixárika" sin llamar a la base de datos real.
vi.mock('../services/culturalService', () => ({
  getCultures: vi.fn(async () => [{ id: 'c1', nombre: 'Wixárika' }]),
  subscribeCultures: () => () => {}
}));

// Importamos la vista real DESPUÉS de declarar los `vi.mock(...)` (aunque Vitest los eleva,
// mantener este orden hace súper legible qué se está simulando antes de cargar la vista).
import { BooksManagementView } from './BooksManagementView.jsx';

// ----------------------------------------------------------------------------
// 2. CICLO DE VIDA DEL DOM Y FUNCIONES AUXILIARES DE INTERACCIÓN
// ----------------------------------------------------------------------------

// Activamos el modo `act` de React para pruebas unitarias.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Referencias al nodo `<div>` y a la raíz de React montada en cada test.
let container;
let root;

// `flush()` vacía la cola de tareas asíncronas (promesas + macrotarea `setTimeout(..., 0)`)
// dentro de `act(...)`. Esto asegura que el estado actualizado por `useEffect` (carga inicial
// de libros, respuesta de `fetch`, guardado del formulario) ya esté pintado en el DOM.
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

// Antes de CADA prueba:
// 1. Limpiamos llamadas y respuestas previas del espía `updateBookInInventory`.
// 2. Creamos un contenedor limpio, montamos `<BooksManagementView />` y esperamos
//    con `flush()` a que carguen el libro y la cultura de prueba en pantalla.
beforeEach(async () => {
  updateBookInInventory.mockReset();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<BooksManagementView />));
  await flush();
});

// Después de CADA prueba: desmontamos React y borramos el `<div>` del documento.
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

// Helper compartido para los tests de guardado:
// 1. Hace clic en el botón del libro cuyo atributo `title` es "Editar información del libro"
//    para abrir el modal de edición.
// 2. Localiza la etiqueta `<form>` del modal.
// 3. Dispara el envío real del formulario (`form.requestSubmit()`, que ejecuta validaciones HTML
//    y el evento `onSubmit` de React) y espera con `flush()` a que termine la operación asíncrona.
const openEditAndSave = async () => {
  act(() => container.querySelector('[title="Editar información del libro"]').click());
  const form = container.querySelector('form');
  await act(async () => form.requestSubmit());
  await flush();
};

// ----------------------------------------------------------------------------
// 3. SUITE 1: AUTOCOMPLETADO DE PORTADA POR ISBN (OPEN LIBRARY)
// ----------------------------------------------------------------------------

describe('Portada al autocompletar por ISBN', () => {
  it('trae la portada de Open Library si el libro no tiene', async () => {
    // Guardamos la función `fetch` original para restaurarla al terminar la prueba.
    const realFetch = globalThis.fetch;
    // Reemplazamos `globalThis.fetch` por un mock que imita la respuesta JSON exacta
    // de la API de Open Library para el ISBN sin guiones `'ISBN:9682985188'`.
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        'ISBN:9682985188': { title: 'Relatos', cover: { medium: 'https://covers.openlibrary.org/b/id/1-M.jpg' } }
      })
    }));
    // Usamos `try / finally` para garantizar que `globalThis.fetch` siempre se restaure.
    try {
      // Abrimos el modal de edición del libro de prueba haciendo clic en su botón editar.
      act(() => container.querySelector('[title="Editar información del libro"]').click());
      // Buscamos entre todos los `<button>` visibles aquel cuyo texto contenga "Autocompletar".
      const autocomplete = [...container.querySelectorAll('button')].find((b) => /Autocompletar/i.test(b.textContent));
      // Confirmamos que el botón realmente existe en el modal.
      expect(autocomplete).toBeDefined();
      // Hacemos clic en "Autocompletar" y esperamos a que termine la llamada simulada a `fetch`.
      await act(async () => autocomplete.click());
      await flush();
      // Localizamos el campo de texto `<input type="url">` correspondiente a la URL de portada.
      const urlInput = container.querySelector('input[type="url"]');
      // Verificamos que el campo se haya rellenado automáticamente con la portada devuelta por Open Library.
      expect(urlInput.value).toBe('https://covers.openlibrary.org/b/id/1-M.jpg');
    } finally {
      // Restauramos el `fetch` original del entorno global.
      globalThis.fetch = realFetch;
    }
  });
});

// ----------------------------------------------------------------------------
// 4. SUITE 2: GUARDADO DE CAMBIOS (ERROR RLS VS. ÉXITO)
// ----------------------------------------------------------------------------

describe('Guardar cambios de un libro', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 2.1: Si falla el guardado (p. ej. error RLS 42501), avisar sin cerrar el modal
  // --------------------------------------------------------------------------
  it('si falla, el error se ve dentro del modal y el modal sigue abierto', async () => {
    // Configuramos el mock para rechazar con un error PostgreSQL `code: '42501'`
    // (código estándar de permiso denegado por Row Level Security en Supabase).
    updateBookInInventory.mockRejectedValue(Object.assign(new Error('rls'), { code: '42501' }));
    // Abrimos el modal y enviamos el formulario usando nuestro helper.
    await openEditAndSave();
    // Buscamos un elemento accesible de alerta (`role="alert"`) DENTRO del propio `<form>`.
    const alert = container.querySelector('form [role="alert"]');
    // La alerta debe existir en el DOM...
    expect(alert).not.toBeNull();
    // ...y su texto debe explicar al bibliotecario en español que es un problema de permisos.
    expect(alert.textContent).toMatch(/permiso/);
    // El `<form>` debe seguir abierto (`not.toBeNull()`) para no perder los datos capturados.
    expect(container.querySelector('form')).not.toBeNull();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2.2: Si el guardado tiene éxito, cerrar el modal y mostrar confirmación
  // --------------------------------------------------------------------------
  it('si funciona, cierra el modal y confirma', async () => {
    // Configuramos el mock para resolver con una copia actualizada del libro.
    updateBookInInventory.mockResolvedValue({ ...book });
    // Abrimos el modal y enviamos el formulario.
    await openEditAndSave();
    // Verificamos que se llamó al servicio con el `id` correcto del libro y un objeto
    // que contiene al menos `{ titulo: 'Relatos' }`.
    expect(updateBookInInventory).toHaveBeenCalledWith(book.id, expect.objectContaining({ titulo: 'Relatos' }));
    // Al terminar con éxito, el modal debe cerrarse (ya no existe `<form>` en el DOM)...
    expect(container.querySelector('form')).toBeNull();
    // ...y en la vista debe aparecer el mensaje de confirmación para el usuario.
    expect(container.textContent).toMatch(/actualizado exitosamente/);
  });
});
