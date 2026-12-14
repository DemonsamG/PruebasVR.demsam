/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Pruebas de Recomendaciones Bibliográficas (Funciones Puras)
 * Archivo: src/services/recommendationsService.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! Bienvenido a este episodio donde vas a comprobar por qué las
 * "funciones puras" son el sueño de cualquier desarrollador cuando toca
 * escribir pruebas unitarias: ¡cero mocks, cero red y resultados 100% predecibles!
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Dentro de BiblioVR / Museo Virtual Wixárika, cada pabellón o estación cultural
 * (deidades, gastronomía, fiestas, etc.) muestra libros recomendados para que
 * el visitante siga aprendiendo en la biblioteca física.
 * Este archivo valida toda la lógica de negocio de `recommendationsService.js`:
 *   1. Filtrar libros por estación/pabellón cultural (y devolver todos cuando
 *      el filtro es `'all'` o `null`).
 *   2. Buscar libros por texto libre coincidiendo con título, autor o cultura.
 *   3. Validar que un objeto libro cumpla el esquema mínimo (`id` y `titulo`)
 *      antes de intentar renderizarlo en pantalla o en 3D.
 *   4. Formatear mensajes claros en español de disponibilidad según el stock
 *      (singular, plural, agotado o dato nulo).
 *   5. Transformar un libro completo (con sinopsis larga) a una estructura
 *      minimalista ideal para leerse cómodamente en Realidad Virtual: solo
 *      título, autor y código de clasificación.
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Datos de prueba reutilizables (*fixture* `sampleBooks`): un pequeño catálogo
 *   controlado dentro del `describe` para probar filtros y búsquedas sin tocar
 *   ninguna base de datos real.
 * - Matchers de Vitest: `.toHaveLength()`, `.toContain()`, `.toBe()`.
 * - Pruebas de casos límite (edge cases): qué pasa con `null`, `{}` vacío,
 *   stock `0`, stock `1` (singular) vs stock `4` (plural), o búsquedas sin resultados.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Valida directamente las 5 funciones exportadas por `src/services/recommendationsService.js`.
 * - Respalda el comportamiento de los paneles de recomendación bibliográfica en
 *   la interfaz web y en la escena 3D del museo (Sprint 3).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Vitest y funciones puras de recomendaciones
// ----------------------------------------------------------------------------

// Importamos las funciones básicas de Vitest para estructurar y afirmar pruebas.
import { describe, it, expect } from 'vitest';

// Importamos las cinco funciones puras de `recommendationsService.js` que vamos
// a probar: filtrado por estación, búsqueda por texto, validación de esquema,
// etiqueta humana de disponibilidad y formato minimalista para VR.
import {
  filterBooksByStation,
  searchRecommendedBooks,
  isValidBookRecommendation,
  getAvailabilityLabel,
  formatBookMinimal
} from './recommendationsService.js';

// ----------------------------------------------------------------------------
// 2. SUITE DE PRUEBAS: RecommendationsService (Sprint 3)
// ----------------------------------------------------------------------------

describe('RecommendationsService (Sprint 3 - Luis Carlos Durán Ocampo)', () => {
  // Conjunto de datos de prueba (fixture) con 3 libros variados que cubren
  // distintas estaciones (`deidades`, `gastronomia`, `fiestas`), distintas
  // culturas (`Wixárika`, `Cora`) y distintos niveles de stock (`3`, `1`, `0`).
  const sampleBooks = [
    {
      id: '1',
      stationId: 'deidades',
      titulo: "El Fuego Sagrado y los Cantos del Mara'akame",
      autor: 'Ramón Medina Silva',
      cultura: 'Wixárika',
      stock: 3
    },
    {
      id: '2',
      stationId: 'gastronomia',
      titulo: 'Sabores del Nayar',
      autor: 'Dra. Luisa Gómez Tagle',
      cultura: 'Cora',
      stock: 1
    },
    {
      id: '3',
      stationId: 'fiestas',
      titulo: 'Fiestas Sagradas de la Sierra Wixárika',
      autor: 'Miguel León-Portilla',
      cultura: 'Wixárika',
      stock: 0
    }
  ];

  // --------------------------------------------------------------------------
  // PRUEBA 1: Filtrado exacto de libros por estación cultural
  // --------------------------------------------------------------------------
  it('should filter books by cultural station accurately', () => {
    // Al filtrar por `'deidades'`, debe regresar únicamente el primer libro.
    const deidadesBooks = filterBooksByStation(sampleBooks, 'deidades');
    expect(deidadesBooks).toHaveLength(1);
    // `.toContain(...)` verifica que el título incluya la subcadena `'Fuego Sagrado'`.
    expect(deidadesBooks[0].titulo).toContain('Fuego Sagrado');

    // Al pasar `'all'` (todos los pabellones), deben regresar los 3 libros completos.
    const allBooks = filterBooksByStation(sampleBooks, 'all');
    expect(allBooks).toHaveLength(3);

    // Si no se selecciona filtro (`null`), también se devuelven todos los libros (3).
    const emptyFilter = filterBooksByStation(sampleBooks, null);
    expect(emptyFilter).toHaveLength(3);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Búsqueda de libros por título, autor o cultura
  // --------------------------------------------------------------------------
  it('should search books by title, author, or culture query', () => {
    // Buscando por apellido del autor (`'Medina'`), encuentra 1 coincidencia exacta.
    const byAuthor = searchRecommendedBooks(sampleBooks, 'Medina');
    expect(byAuthor).toHaveLength(1);
    expect(byAuthor[0].autor).toBe('Ramón Medina Silva');

    // Buscando por cultura (`'Wixárika'`), encuentra los 2 libros de esa cultura.
    const byCulture = searchRecommendedBooks(sampleBooks, 'Wixárika');
    expect(byCulture).toHaveLength(2);

    // Si el texto no coincide con ningún libro, devuelve un arreglo vacío (longitud 0).
    const noMatches = searchRecommendedBooks(sampleBooks, 'Desconocido 123');
    expect(noMatches).toHaveLength(0);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Validación del esquema mínimo de un libro recomendado
  // --------------------------------------------------------------------------
  it('should validate book recommendation schema correctly', () => {
    // Un objeto con `id` y `titulo` válidos cumple el esquema mínimo -> `true`.
    expect(isValidBookRecommendation({ id: 'b1', titulo: 'Libro válido' })).toBe(true);

    // `null` no es un objeto libro válido -> `false`.
    expect(isValidBookRecommendation(null)).toBe(false);

    // Un objeto vacío `{}` carece de campos obligatorios -> `false`.
    expect(isValidBookRecommendation({})).toBe(false);

    // Un objeto con solo `id` pero sin título tampoco es válido -> `false`.
    expect(isValidBookRecommendation({ id: 'b2' })).toBe(false);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 4: Etiquetas legibles de disponibilidad según cantidad de ejemplares
  // --------------------------------------------------------------------------
  it('should format availability labels based on stock count', () => {
    // Con 0 ejemplares en estante, avisa claramente que está agotado en sala.
    expect(getAvailabilityLabel({ stock: 0 })).toBe('Agotado en sala');

    // Con 1 ejemplar usa singular ("1 ejemplar disponible").
    expect(getAvailabilityLabel({ stock: 1 })).toBe('1 ejemplar disponible');

    // Con más de 1 ejemplar usa plural ("4 ejemplares disponibles").
    expect(getAvailabilityLabel({ stock: 4 })).toBe('4 ejemplares disponibles');

    // Si el dato del libro es `null`, responde con un fallback seguro ("No disponible").
    expect(getAvailabilityLabel(null)).toBe('No disponible');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 5: Conversión a formato minimalista para lectura cómoda en VR
  // --------------------------------------------------------------------------
  it('should format book to minimal structure containing strictly title, author, and book code', () => {
    // Pasamos un libro con campos en inglés (`title`, `author`, `callNumber`) y
    // campos extra extensos (`synopsis`, `year`) que saturarían un cartel 3D en VR.
    const formatted = formatBookMinimal({
      id: 'b1',
      title: "El Fuego Sagrado y los Cantos del Mara'akame",
      author: 'Ramón Medina Silva',
      callNumber: '299.72 ECH-2022',
      synopsis: 'Largo texto antropológico no requerido en la vista VR minimalista',
      year: 2022
    });

    // Comprobamos que el objeto resultante exponga limpiamente título, autor y
    // código de clasificación (`callNumber` normalizado a `code`).
    expect(formatted.title).toBe("El Fuego Sagrado y los Cantos del Mara'akame");
    expect(formatted.author).toBe('Ramón Medina Silva');
    expect(formatted.code).toBe('299.72 ECH-2022');
  });
});
