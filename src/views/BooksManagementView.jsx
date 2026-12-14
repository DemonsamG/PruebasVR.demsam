/*
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Panel de Inventario de Libros (BooksManagementView.jsx)
 * ============================================================================
 *
 * ¡Hola y bienvenido a este episodio del recorrido por el código de BiblioVR /
 * Museo Virtual Wixárika!
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Esta vista es el panel administrativo donde el personal de la biblioteca
 * gestiona el catálogo de libros físicos de las Culturas Vivas de Nayarit
 * (Wixárika, Náayeri, O'dam y Mexicanero). Desde aquí se pueden:
 *   1. Ver métricas rápidas del acervo (títulos, ejemplares, recomendados VR y agotados).
 *   2. Buscar y filtrar libros en tiempo real por texto, ISBN, cultura, VR y stock.
 *   3. Ajustar existencias (+1 / -1) y activar o desactivar la recomendación en Sala VR
 *      con un solo clic.
 *   4. Crear, editar y eliminar libros, incluyendo autocompletado automático por ISBN
 *      y subida de fotos de portada a Supabase Storage.
 *
 * 🧠 ¿QUÉ CONCEPTOS CLAVE APRENDERÁS AQUÍ?
 *   - React básico e intermedio: hooks `useState` y `useEffect`, formularios controlados,
 *     renderizado condicional (`&&` y ternarios `? :`), listas dinámicas con `.map()` y `key`.
 *   - JavaScript asíncrono: `async/await`, `Promise.all` para peticiones en paralelo y
 *     manejo seguro de errores con `try / catch / finally`.
 *   - Suscripciones reactivas: escuchar cambios de datos en tiempo real y limpiar las
 *     suscripciones al desmontar el componente (evitando fugas de memoria).
 *   - Validación y UX amigable: verificación de ISBN, subida de archivos con vista previa,
 *     modales accesibles (`role="alert"`, `role="status"`, `aria-invalid`, `sr-only`) y
 *     estilos modernos con Tailwind CSS.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 *   - `src/services/inventoryService.js`: lee, crea, actualiza, borra y sincroniza libros.
 *   - `src/services/culturalService.js`: provee la lista de Culturas Vivas para clasificar.
 *   - `src/utils/isbn.js`: valida/normaliza ISBN y consulta catálogos públicos (Open Library).
 *   - `src/services/coverService.js`: valida y sube portadas a Supabase Storage.
 *   - Museo 3D / Sala VR: los libros marcados como `recomendado: true` y sus portadas
 *     aparecen luego en las recomendaciones bibliográficas dentro del recorrido virtual.
 * ============================================================================
 */

// Importamos React y dos hooks fundamentales:
// - `useState`: permite guardar datos cambiantes dentro del componente (estado local).
// - `useEffect`: ejecuta efectos secundarios (como cargar datos al abrir la pantalla).
import React, { useState, useEffect } from 'react';

// Importamos las funciones CRUD (Crear, Leer, Actualizar, Eliminar) y de suscripción
// en tiempo real del servicio de inventario de libros.
import {
  getInventoryBooks,
  addBookToInventory,
  updateBookInInventory,
  removeBookFromInventory,
  adjustStock,
  toggleRecommendation,
  subscribeInventory
} from '../services/inventoryService';

// Importamos las funciones para obtener las Culturas Vivas y escuchar cambios en ellas.
import { getCultures, subscribeCultures } from '../services/culturalService';

// Importamos utilidades para validar ISBN, quitarle guiones/espacios (normalizar),
// buscar datos bibliográficos en línea y traducir errores técnicos a mensajes claros.
import { validateIsbn, normalizeIsbn, lookupIsbn, friendlyErrorMessage } from '../utils/isbn';

// Importamos el servicio de portadas: sube imágenes a Supabase Storage, valida el
// archivo elegido (tipo/peso) y comprueba que una URL de imagen sea segura (`https://`).
import { uploadCover, validateCoverFile, isValidCoverUrl } from '../services/coverService';

// Importamos íconos vectoriales SVG desde la librería `lucide-react`.
// Cada uno se usa como un componente React (por ejemplo, `<BookOpen size={20} />`).
import {
  BookOpen,
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  Package,
  PlusCircle,
  MinusCircle,
  Layers,
  ChevronDown,
  ImagePlus
} from 'lucide-react';

// Declaramos y exportamos el componente funcional `BooksManagementView`.
// En React, un componente es una función que devuelve interfaz (JSX) a partir de su estado.
export function BooksManagementView() {
  // --------------------------------------------------------------------------
  // 1. ESTADOS PRINCIPALES DE DATOS Y CARGA
  // --------------------------------------------------------------------------
  // `books`: arreglo con todos los libros del inventario. Inicia vacío `[]`.
  const [books, setBooks] = useState([]);
  // `cultures`: arreglo de Culturas Vivas disponibles (para filtros y select del formulario).
  const [cultures, setCultures] = useState([]);
  // `loading`: indica si todavía estamos trayendo los datos iniciales (`true` al principio).
  const [loading, setLoading] = useState(true);

  // --------------------------------------------------------------------------
  // 2. ESTADOS DE FILTROS DE BÚSQUEDA
  // --------------------------------------------------------------------------
  // `search`: texto escrito en el buscador (busca en título, autor, ISBN, cultura y editorial).
  const [search, setSearch] = useState('');
  // `selectedCulture`: ID de cultura seleccionada en el filtro, o `'all'` para ver todas.
  const [selectedCulture, setSelectedCulture] = useState('all');
  // `selectedVR`: filtra si el libro está recomendado en VR: `'all'`, `'vr'` o `'novr'`.
  const [selectedVR, setSelectedVR] = useState('all'); // 'all' | 'vr' | 'novr'
  // `selectedStock`: filtra por existencias físicas: `'all'`, `'in_stock'` o `'out_of_stock'`.
  const [selectedStock, setSelectedStock] = useState('all'); // 'all' | 'in_stock' | 'out_of_stock'

  // --------------------------------------------------------------------------
  // 3. ESTADOS DE MODALES, NOTIFICACIONES Y VALIDACIONES DE FORMULARIO
  // --------------------------------------------------------------------------
  // `isModalOpen`: controla si el modal de Crear/Editar libro está visible (`true`/`false`).
  const [isModalOpen, setIsModalOpen] = useState(false);
  // `editingBook`: si es `null`, estamos creando un libro nuevo; si tiene un objeto libro, lo editamos.
  const [editingBook, setEditingBook] = useState(null);
  // `deletingBook`: guarda temporalmente el libro elegido para borrar y abre el modal de confirmación.
  const [deletingBook, setDeletingBook] = useState(null);
  // `feedbackMsg`: objeto `{ text, type }` para mostrar un aviso flotante temporal arriba de la pantalla.
  const [feedbackMsg, setFeedbackMsg] = useState(null);
  // `isbnError`: mensaje de error específico del campo ISBN (vacío si es válido).
  const [isbnError, setIsbnError] = useState('');
  // Error al guardar, mostrado dentro del modal (el aviso general queda detrás de la capa del modal)
  const [formError, setFormError] = useState('');
  // `saving`: evita que el usuario haga doble clic en "Guardar" mientras la petición está en curso.
  const [saving, setSaving] = useState(false);
  // `isbnLookupState`: máquina de estados simple para el botón "Autocompletar" por ISBN.
  const [isbnLookupState, setIsbnLookupState] = useState('idle'); // 'idle' | 'loading' | 'found' | 'notfound'
  // `coverUploading`: indica si se está subiendo una foto de portada a la nube en este instante.
  const [coverUploading, setCoverUploading] = useState(false);
  // `coverError`: mensaje de error relacionado con la imagen de portada (formato, peso o URL rota).
  const [coverError, setCoverError] = useState('');

  // --------------------------------------------------------------------------
  // 4. ESTADO DEL FORMULARIO CONTROLADO (`formData`)
  // --------------------------------------------------------------------------
  // En React, un "formulario controlado" guarda el valor de cada input dentro de `useState`.
  // Así tenemos control total al validar, autocompletar y enviar los datos.
  const [formData, setFormData] = useState({
    titulo: '',
    autor: '',
    cultura_id: '',
    isbn: '',
    codigo: '',
    stock: 3,
    disponible: true,
    recomendado: true,
    anio: 2024,
    editorial: '',
    seccion: 'Sala de Culturas Vivas & VR (SEC-VR-01)',
    sinopsis: '',
    portada_url: ''
  });

  // --------------------------------------------------------------------------
  // 5. CARGA INICIAL Y SUSCRIPCIÓN EN TIEMPO REAL
  // --------------------------------------------------------------------------
  // Función asíncrona (`async`) que pide culturas y libros al mismo tiempo.
  const loadAll = async () => {
    try {
      // Activamos el indicador de carga para mostrar el mensaje de espera en la tabla.
      setLoading(true);
      // `Promise.all` ejecuta ambas promesas en paralelo (más rápido que esperar una y luego otra)
      // y desestructura los dos resultados en `cults` y `bks`.
      const [cults, bks] = await Promise.all([
        getCultures(),
        getInventoryBooks()
      ]);
      // Guardamos los datos recibidos en el estado de React para que la pantalla se redibuje.
      setCultures(cults);
      setBooks(bks);
    } catch (err) {
      // Si falla la red o el servicio, registramos el error en la consola del navegador.
      console.error('Error cargando inventario:', err);
    } finally {
      // El bloque `finally` SIEMPRE se ejecuta (haya éxito o error), apagando el estado de carga.
      setLoading(false);
    }
  };

  // `useEffect` con arreglo de dependencias vacío `[]` se ejecuta UNA sola vez al montar la vista.
  useEffect(() => {
    // Disparamos la carga inicial de culturas y libros.
    loadAll();

    // Nos suscribimos a cambios del inventario: si otro lugar actualiza los libros,
    // este callback recibe la lista actualizada y refresca la vista automáticamente.
    const unsubBooks = subscribeInventory((updatedBooks) => {
      setBooks(updatedBooks);
    });

    // Igual para las culturas: si se agrega o edita una cultura, el selector se actualiza solo.
    const unsubCultures = subscribeCultures((updatedCults) => {
      setCultures(updatedCults);
    });

    // Función de limpieza (cleanup): React la llama al salir de esta vista para cancelar
    // ambas suscripciones y evitar fugas de memoria o actualizaciones sobre un componente desmontado.
    return () => {
      unsubBooks();
      unsubCultures();
    };
  }, []);

  // Muestra una notificación flotante ("toast") arriba de la pantalla y la oculta tras 3.5 segundos.
  // El parámetro `type` tiene valor por defecto `'success'` (verde), pero acepta `'info'` o `'error'`.
  const showFeedback = (text, type = 'success') => {
    setFeedbackMsg({ text, type });
    setTimeout(() => setFeedbackMsg(null), 3500);
  };

  // --------------------------------------------------------------------------
  // 6. HANDLERS DEL MODAL: CREAR, AUTOCOMPLETAR ISBN, SUBIR PORTADA Y EDITAR
  // --------------------------------------------------------------------------
  // Prepara el formulario en limpio con valores iniciales sensatos y abre el modal de alta.
  const handleOpenCreate = () => {
    // Ponemos `editingBook` en `null` para indicar que vamos a CREAR (no editar).
    setEditingBook(null);
    // Usamos encadenamiento opcional (`?.`) por si `cultures` todavía estuviera vacío.
    const defaultCultureId = cultures[0]?.id || '';
    // Reiniciamos todos los campos del formulario con valores por defecto útiles para la biblioteca.
    setFormData({
      titulo: '',
      autor: '',
      cultura_id: defaultCultureId,
      isbn: '',
      codigo: '',
      stock: 3,
      disponible: true,
      recomendado: true,
      // `new Date().getFullYear()` coloca automáticamente el año calendario actual.
      anio: new Date().getFullYear(),
      editorial: 'Fondo Editorial Indígena de Nayarit',
      seccion: 'Sala de Culturas Vivas & VR (SEC-VR-01)',
      sinopsis: '',
      portada_url: ''
    });
    // Limpiamos cualquier mensaje de error o estado de búsqueda que hubiera quedado de antes.
    setIsbnError('');
    setIsbnLookupState('idle');
    setFormError('');
    setCoverError('');
    // Abrimos el modal en pantalla.
    setIsModalOpen(true);
  };

  // Autocompletar datos bibliográficos a partir del ISBN (solo llena campos vacíos para
  // respetar lo que el bibliotecario ya haya escrito manualmente).
  const handleIsbnAutocomplete = async () => {
    // Primero verificamos el formato y dígito verificador del ISBN ingresado.
    const check = validateIsbn(formData.isbn);
    // Si el ISBN es inválido o está vacío, mostramos el error y detenemos la función (`return`).
    if (!check.valid || !check.normalized) {
      setIsbnError(check.message || 'Escribe un ISBN para autocompletar.');
      return;
    }
    // Borramos errores previos y pasamos el botón a estado "Buscando…".
    setIsbnError('');
    setIsbnLookupState('loading');
    // Consultamos la API pública (p. ej. Open Library) usando el ISBN ya normalizado sin guiones.
    const found = await lookupIsbn(check.normalized);
    // Si no hubo coincidencias en el catálogo público, avisamos al usuario y salimos.
    if (!found) {
      setIsbnLookupState('notfound');
      return;
    }
    // Actualización funcional de estado (`(prev) => ({ ...prev, ... })`):
    // Copiamos el estado previo con el operador spread `...prev` y rellenamos solo lo vacío.
    setFormData((prev) => ({
      ...prev,
      // Si el usuario ya escribió título o autor, se respeta; si está vacío, usamos lo encontrado.
      titulo: prev.titulo.trim() ? prev.titulo : found.titulo,
      autor: prev.autor.trim() ? prev.autor : found.autor,
      // En editorial también reemplazamos si tenía únicamente la editorial genérica por defecto.
      editorial:
        !prev.editorial.trim() || prev.editorial === 'Fondo Editorial Indígena de Nayarit'
          ? found.editorial || prev.editorial
          : prev.editorial,
      // Usamos el año encontrado si existe; de lo contrario conservamos el actual.
      anio: found.anio || prev.anio,
      // Si no hay código interno aún, reutilizamos el ISBN normalizado como código.
      codigo: prev.codigo || check.normalized,
      // Portada de Open Library (solo si el libro aún no tiene una)
      portada_url: prev.portada_url?.trim() ? prev.portada_url : found.portada || prev.portada_url
    }));
    // Marcamos la búsqueda como exitosa para mostrar el aviso verde debajo del input.
    setIsbnLookupState('found');
  };

  // Subir una foto de portada a Supabase Storage y poner su URL en el formulario.
  // Se ejecuta en el evento `onChange` del `<input type="file" />`.
  const handleCoverFile = async (e) => {
    // Tomamos el primer archivo seleccionado por el usuario (si canceló el diálogo será `undefined`).
    const file = e.target.files?.[0];
    // Limpiamos `e.target.value` para que el navegador vuelva a disparar `onChange`
    // si el usuario elige exactamente el mismo archivo de nuevo.
    e.target.value = ''; // permite volver a elegir el mismo archivo
    if (!file) return;
    // Validamos extensión/MIME y peso máximo antes de subir a la nube.
    const problem = validateCoverFile(file);
    if (problem) {
      setCoverError(problem);
      return;
    }
    // Todo en orden: limpiamos errores y activamos el indicador de subida.
    setCoverError('');
    setCoverUploading(true);
    try {
      // Subimos la imagen a Supabase Storage y recibimos su URL pública (`https://...`).
      const url = await uploadCover(file);
      // Guardamos la URL en el formulario (esto actualiza automáticamente la vista previa).
      setFormData((prev) => ({ ...prev, portada_url: url }));
    } catch (err) {
      // Si la subida falla, informamos al usuario con un mensaje legible.
      setCoverError(err?.message || 'No se pudo subir la portada.');
    } finally {
      // Terminamos el estado de carga tanto si se subió bien como si falló.
      setCoverUploading(false);
    }
  };

  // Abrir modal en modo edición, precargando el formulario con los datos del libro seleccionado.
  const handleOpenEdit = (book) => {
    // Guardamos el libro completo para saber su `id` al guardar cambios.
    setEditingBook(book);
    // Rellenamos cada campo con valores de respaldo (`||` y `??`) por si algún registro
    // antiguo tiene campos nulos o nombres alternos (como `portadaUrl` en camelCase).
    setFormData({
      titulo: book.titulo || '',
      autor: book.autor || '',
      // Buscamos el ID de cultura directo; si no existe, intentamos empatar por nombre o usar la primera.
      cultura_id: book.cultura_id || cultures.find((c) => c.nombre === book.cultura)?.id || cultures[0]?.id || '',
      isbn: book.isbn || '',
      codigo: book.codigo || book.isbn || '',
      // Verificamos `typeof === 'number'` porque `0` es un stock válido (con `||` el `0` se trataría como falso).
      stock: typeof book.stock === 'number' ? book.stock : 1,
      // El operador `??` (nullish coalescing) solo aplica `true` si `book.disponible` es `null` o `undefined`.
      disponible: book.disponible ?? true,
      // `Boolean(...)` asegura un booleano estricto (`true` o `false`) para el checkbox.
      recomendado: Boolean(book.recomendado),
      anio: book.anio || 2024,
      editorial: book.editorial || '',
      seccion: book.seccion || 'Sala de Culturas Vivas & VR (SEC-VR-01)',
      sinopsis: book.sinopsis || '',
      portada_url: book.portada_url || book.portadaUrl || ''
    });
    // Limpiamos mensajes de error y abrimos el modal.
    setIsbnError('');
    setIsbnLookupState('idle');
    setFormError('');
    setCoverError('');
    setIsModalOpen(true);
  };

  // --------------------------------------------------------------------------
  // 7. GUARDAR FORMULARIO (CREAR O ACTUALIZAR) Y ACCIONES RÁPIDAS DE INVENTARIO
  // --------------------------------------------------------------------------
  // Se ejecuta al enviar el `<form>` (clic en el botón submit o tecla Enter).
  const handleSubmitForm = async (e) => {
    // `e.preventDefault()` evita que el navegador recargue la página entera (comportamiento HTML clásico).
    e.preventDefault();
    // Si ya estamos guardando, ignoramos clics repetidos para no duplicar registros.
    if (saving) return;
    setFormError('');

    // Validación 1: título y autor son obligatorios (`.trim()` descarta espacios en blanco solos).
    if (!formData.titulo.trim() || !formData.autor.trim()) {
      setFormError('Escribe el título y el autor.');
      return;
    }

    // Validación 2: el ISBN (si se ingresó) debe tener un formato válido.
    const isbnCheck = validateIsbn(formData.isbn);
    if (!isbnCheck.valid) {
      setIsbnError(isbnCheck.message);
      return;
    }

    // Validación 3: no guardar mientras una foto de portada aún se está subiendo.
    if (coverUploading) {
      setFormError('Espera a que termine de subirse la portada.');
      return;
    }

    // Validación 4: si hay URL de portada, debe ser segura y válida (`https://` o ruta permitida).
    if (!isValidCoverUrl(formData.portada_url)) {
      setCoverError('La dirección de la portada no es válida: debe empezar con https://');
      return;
    }

    // Bloqueamos el botón y preparamos el objeto final (`payload`) que enviaremos al servicio.
    setSaving(true);
    try {
      // Buscamos el objeto completo de la cultura seleccionada para guardar también su nombre legible.
      const selectedCultObj = cultures.find((c) => c.id === formData.cultura_id);
      // Construimos el `payload` saneando textos con `.trim()` y asegurando un entero >= 0 en `stock`.
      const payload = {
        ...formData,
        titulo: formData.titulo.trim(),
        autor: formData.autor.trim(),
        isbn: formData.isbn.trim(),
        portada_url: formData.portada_url?.trim() || '',
        codigo: formData.codigo?.trim() || isbnCheck.normalized,
        // `Math.max(0, ...)` impide stocks negativos aunque alguien manipule el input.
        stock: Math.max(0, Number.parseInt(formData.stock, 10) || 0),
        cultura: selectedCultObj ? selectedCultObj.nombre : 'Cultura Viva'
      };

      // Si `editingBook` existe, actualizamos el registro; si es `null`, creamos uno nuevo.
      if (editingBook) {
        await updateBookInInventory(editingBook.id, payload);
        showFeedback(`Libro "${formData.titulo}" actualizado exitosamente.`);
      } else {
        await addBookToInventory(payload);
        showFeedback(`Libro "${formData.titulo}" agregado al inventario de Culturas Vivas.`);
      }
      // Cerramos el modal y recargamos la lista para asegurar sincronización total.
      setIsModalOpen(false);
      loadAll();
    } catch (err) {
      // Si ocurre un error de servidor o permisos, lo mostramos dentro del modal.
      console.error('Error guardando libro:', err);
      setFormError('No se pudo guardar el libro. ' + friendlyErrorMessage(err));
    } finally {
      // Reactivamos el botón de guardar pase lo que pase.
      setSaving(false);
    }
  };

  // Confirma y elimina definitivamente el libro almacenado en `deletingBook`.
  const handleConfirmDelete = async () => {
    // Cláusula de guarda: si por alguna razón no hay libro seleccionado, no hacemos nada.
    if (!deletingBook) return;
    try {
      await removeBookFromInventory(deletingBook.id);
      showFeedback(`Libro "${deletingBook.titulo}" quitado del inventario.`, 'info');
      // Al poner `deletingBook` en `null`, el modal de confirmación se cierra automáticamente.
      setDeletingBook(null);
      loadAll();
    } catch (err) {
      showFeedback('No se pudo eliminar el libro. ' + friendlyErrorMessage(err), 'error');
    }
  };

  // Ajuste rápido de stock desde la tabla (`delta` será `+1` o `-1`).
  const handleStockDelta = async (bookId, delta) => {
    try {
      await adjustStock(bookId, delta);
    } catch (err) {
      showFeedback('No se pudo cambiar el stock. ' + friendlyErrorMessage(err), 'error');
    }
  };

  // Conmutar (activar/desactivar) si el libro aparece recomendado dentro de la Sala VR.
  const handleToggleVR = async (bookId) => {
    try {
      await toggleRecommendation(bookId);
    } catch (err) {
      showFeedback('No se pudo cambiar la recomendación. ' + friendlyErrorMessage(err), 'error');
    }
  };

  // --------------------------------------------------------------------------
  // 8. DATOS DERIVADOS: FILTRADO REACTIVO Y MÉTRICAS DEL INVENTARIO
  // --------------------------------------------------------------------------
  // Cada vez que cambia `books` o alguno de los 4 filtros, React vuelve a ejecutar el
  // componente y recalcula `filteredBooks` al instante sin necesidad de un botón "Buscar".
  const filteredBooks = books.filter((b) => {
    // 1. Búsqueda de texto: convertimos a minúsculas para que no importe mayúsculas/minúsculas.
    const term = search.trim().toLowerCase();
    // También normalizamos el término por si el bibliotecario pegó un ISBN con o sin guiones.
    const isbnTerm = normalizeIsbn(search);
    const matchesSearch =
      b.titulo?.toLowerCase().includes(term) ||
      b.autor?.toLowerCase().includes(term) ||
      (isbnTerm && normalizeIsbn(b.isbn).includes(isbnTerm)) ||
      b.cultura?.toLowerCase().includes(term) ||
      b.editorial?.toLowerCase().includes(term);

    // 2. Filtro por Cultura Viva: compara por `cultura_id` o, como respaldo, por nombre de cultura.
    const matchesCulture =
      selectedCulture === 'all'
        ? true
        : b.cultura_id === selectedCulture ||
          b.cultura?.toLowerCase() === selectedCulture.toLowerCase();

    // 3. Filtro por Recomendación VR: todos, solo recomendados (`vr`) o no recomendados (`novr`).
    const matchesVR =
      selectedVR === 'all'
        ? true
        : selectedVR === 'vr'
        ? b.recomendado
        : !b.recomendado;

    // 4. Filtro por Stock: todos, con existencias (`> 0`) o agotados (`<= 0`).
    const matchesStock =
      selectedStock === 'all'
        ? true
        : selectedStock === 'in_stock'
        ? (b.stock || 0) > 0
        : (b.stock || 0) <= 0;

    // Un libro solo aparece en la tabla si cumple los 4 filtros simultáneamente (`&&`).
    return matchesSearch && matchesCulture && matchesVR && matchesStock;
  });

  // Métricas agregadas para las 4 tarjetas superiores:
  // - `.reduce()` acumula la suma de ejemplares (`stock`) de todos los libros empezando desde `0`.
  const totalStock = books.reduce((acc, b) => acc + (b.stock || 0), 0);
  // - Cuenta cuántos títulos están marcados para mostrarse en la Sala VR.
  const totalVR = books.filter((b) => b.recomendado).length;
  // - Cuenta cuántos títulos están agotados (0 ejemplares físicos).
  const outOfStock = books.filter((b) => (b.stock || 0) <= 0).length;

  // --------------------------------------------------------------------------
  // 9. RENDERIZADO DE LA INTERFAZ (JSX)
  // --------------------------------------------------------------------------
  // Todo lo que devolvemos aquí describe cómo se dibuja la pantalla en el navegador.
  return (
    <div className="space-y-5 animate-fadeIn pb-8">
      {/* ==================================================================== */}
      {/* NOTIFICACIÓN FLOTANTE (TOAST)                                        */}
      {/* Renderizado condicional con `&&`: solo existe en el DOM si           */}
      {/* `feedbackMsg` tiene datos. `z-[70]` lo mantiene encima de modales.   */}
      {/* ==================================================================== */}
      {feedbackMsg && (
        <div
          role={feedbackMsg.type === 'error' ? 'alert' : 'status'}
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[70] w-[min(92vw,36rem)] flex items-center gap-3 p-4 rounded-xl shadow-2xl border transition-all ${
            feedbackMsg.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : feedbackMsg.type === 'info'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          {/* Elegimos ícono de alerta (error) o palomita (éxito/info) según el tipo */}
          {feedbackMsg.type === 'error' ? (
            <AlertCircle size={20} className="text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
          )}
          <span className="text-sm font-semibold">{feedbackMsg.text}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* CABECERA DEL MÓDULO Y BOTÓN PRINCIPAL DE ALTA                        */}
      {/* Layout responsivo con Tailwind: columna en móvil, fila en `sm:`+.    */}
      {/* ==================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {/* Etiqueta de categoría con los colores institucionales (azul marino y ámbar) */}
            <span className="px-2.5 py-0.5 text-xs font-bold bg-[#0B1A30] text-amber-400 rounded-md uppercase tracking-wider">
              Control de Inventario
            </span>
            <span className="text-xs text-slate-400 font-medium">Acervo de Culturas Vivas</span>
          </div>
          <h2 className="text-xl font-black text-[#0B1A30]">
            Inventario de Libros — Culturas Vivas de Nayarit
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Gestiona exclusivamente las obras pertenecientes a las culturas vivas que se recomiendan o existen en la base de datos
            (Wixárika, Náayeri, O'dam, Mexicanero). Controla existencias físicas, altas y bajas en el acervo.
          </p>
        </div>

        {/* Botón CTA (llamada a la acción) que dispara `handleOpenCreate` */}
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm bg-[#E5A00D] text-[#0B1A30] hover:bg-amber-400 shadow-md shadow-amber-500/20 transition-all cursor-pointer shrink-0"
        >
          <Plus size={18} strokeWidth={2.5} />
          <span>Agregar Libro al Inventario</span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* TARJETAS MÉTRICAS DE INVENTARIO (KPIs)                               */}
      {/* Cuadrícula de 2 columnas en móvil y 4 columnas en escritorio (`md:`) */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Tarjeta 1: total de títulos distintos registrados */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs border-l-4 border-l-[#0B1A30]">
          <span className="text-xs font-semibold text-slate-500 block mb-1">Títulos de Culturas Vivas</span>
          <span className="text-2xl font-black text-[#0B1A30]">{books.length}</span>
        </div>
        {/* Tarjeta 2: suma total de copias físicas (`totalStock`) */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs border-l-4 border-l-[#E5A00D]">
          <span className="text-xs font-semibold text-slate-500 block mb-1">Ejemplares en Inventario</span>
          <span className="text-2xl font-black text-[#b45309]">{totalStock}</span>
        </div>
        {/* Tarjeta 3: cuántos libros están visibles como recomendados en el museo VR */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs border-l-4 border-l-emerald-600">
          <span className="text-xs font-semibold text-slate-500 block mb-1">Recomendados en Sala VR</span>
          <span className="text-2xl font-black text-emerald-700">{totalVR}</span>
        </div>
        {/* Tarjeta 4: alertas de títulos sin existencias físicas */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs border-l-4 border-l-rose-500">
          <span className="text-xs font-semibold text-slate-500 block mb-1">Títulos sin Ejemplares</span>
          <span className="text-2xl font-black text-rose-600">{outOfStock}</span>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* BARRA DE BÚSQUEDA Y FILTROS COMBINABLES                              */}
      {/* ==================================================================== */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Buscador controlado: cada tecla actualiza `search` y filtra la tabla al instante */}
          <div className="relative w-full md:w-80">
            <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por título, autor o ISBN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#E5A00D] transition-colors"
            />
          </div>

          {/* Grupo de selectores desplegables para refinar la tabla */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {/* Filtro por Cultura Viva: genera una `<option>` por cada cultura usando `.map()` */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500">Cultura:</span>
              <select
                value={selectedCulture}
                onChange={(e) => setSelectedCulture(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#E5A00D]"
              >
                <option value="all">Todas las Culturas Vivas</option>
                {/* En React toda lista generada con `.map()` necesita una `key` única (aquí `c.id`) */}
                {cultures.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} {c.variante ? `(${c.variante})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtro por Recomendación VR */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500">VR:</span>
              <select
                value={selectedVR}
                onChange={(e) => setSelectedVR(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#E5A00D]"
              >
                <option value="all">Todos</option>
                <option value="vr">Recomendados (Sí)</option>
                <option value="novr">No recomendados</option>
              </select>
            </div>

            {/* Filtro por Disponibilidad de Stock */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500">Stock:</span>
              <select
                value={selectedStock}
                onChange={(e) => setSelectedStock(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#E5A00D]"
              >
                <option value="all">Todos los estados</option>
                <option value="in_stock">Con ejemplares (&gt; 0)</option>
                <option value="out_of_stock">Agotados (0)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Pie de la barra de filtros: contador de resultados y acceso rápido para limpiar cultura */}
        <div className="text-xs text-slate-500 font-medium flex items-center justify-between border-t border-slate-100 pt-2">
          <span>
            Mostrando <strong className="text-[#0B1A30] font-bold">{filteredBooks.length}</strong> de{' '}
            <strong className="text-slate-700">{books.length}</strong> libros en inventario
          </span>
          {/* Solo mostramos el botón "Limpiar filtro de cultura" cuando hay una cultura filtrada */}
          {selectedCulture !== 'all' && (
            <button
              onClick={() => setSelectedCulture('all')}
              className="text-[#b45309] hover:underline font-bold"
            >
              Limpiar filtro de cultura
            </button>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* TABLA PRINCIPAL DE LIBROS E INVENTARIO                               */}
      {/* `overflow-x-auto` permite desplazamiento horizontal en pantallas     */}
      {/* estrechas sin romper el diseño de la página.                         */}
      {/* ==================================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            {/* Encabezados de las 6 columnas de la tabla */}
            <thead>
              <tr className="border-b border-slate-200/90 bg-slate-50/70 text-xs font-black text-[#0B1A30] uppercase tracking-wider">
                <th className="py-4 px-6">Título y Autor</th>
                <th className="py-4 px-5">Cultura Viva</th>
                <th className="py-4 px-4 text-center">Inventario / Stock</th>
                <th className="py-4 px-4 text-center">Disponibilidad</th>
                <th className="py-4 px-4 text-center">Recomendado VR</th>
                <th className="py-4 px-6 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {/* Renderizado de 3 posibles estados usando operadores ternarios encadenados:
                  1) `loading` -> mensaje de carga
                  2) `filteredBooks.length === 0` -> estado vacío amigable
                  3) Con resultados -> una fila `<tr>` por cada libro */}
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center py-12 text-slate-400">
                    Cargando inventario de libros de Culturas Vivas...
                  </td>
                </tr>
              ) : filteredBooks.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-14 text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2.5 max-w-md mx-auto">
                      <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-[#E5A00D]">
                        <BookOpen size={24} />
                      </div>
                      <p className="font-bold text-slate-700 text-sm">
                        Inventario vacío en espera del catálogo oficial
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Se han retirado los registros de prueba. Utiliza el botón <strong>«+ Agregar Libro»</strong> para ingresar los libros definitivos de las Culturas Vivas de Nayarit.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredBooks.map((book) => {
                  // Bandera booleana reutilizada para colorear el stock y la etiqueta "En Sala / Agotado".
                  const hasStock = (book.stock || 0) > 0;
                  return (
                    <tr
                      key={book.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      {/* Columna 1: Miniatura de portada (si existe o coincide con ISBN local) + datos bibliográficos */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          {/* Comprobamos si el libro tiene URL de portada en BD o alguna portada local de respaldo por ISBN */}
                          {(book.portada_url ||
                            book.portadaUrl ||
                            (book.isbn === '968-29-8518-8'
                              ? '/portadas/portada_relatos_huicholes.jpg'
                              : book.isbn === '978-607-8423-62-0'
                              ? '/portadas/portada_cultura_wixarika_desafios.jpg'
                              : null)) && (
                            <img
                              src={
                                book.portada_url ||
                                book.portadaUrl ||
                                (book.isbn === '968-29-8518-8'
                                  ? '/portadas/portada_relatos_huicholes.jpg'
                                  : '/portadas/portada_cultura_wixarika_desafios.jpg')
                              }
                              alt={book.titulo}
                              className="w-10 h-14 object-cover rounded-md border border-slate-200 shadow-xs shrink-0 bg-slate-100"
                              loading="lazy"
                            />
                          )}
                          <div>
                            <div className="font-bold text-sm text-[#0B1A30]">
                              {book.titulo}
                            </div>
                            <div className="text-slate-600 font-medium mt-0.5">
                              {book.autor} {book.anio ? `(${book.anio})` : ''}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                              {book.isbn || book.codigo || 'S/N'} · {book.editorial || 'Fondo Nayarit'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Columna 2: Insignia (badge) de la Cultura Viva asociada */}
                      <td className="py-4 px-5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-[#0B1A30]/5 text-[#0B1A30] border border-[#0B1A30]/15">
                          <Layers size={11} className="text-[#E5A00D]" />
                          <span>{book.cultura || 'Cultura Viva'}</span>
                        </span>
                      </td>

                      {/* Columna 3: Control rápido de Stock con botones -1 y +1 sin abrir modal */}
                      <td className="py-4 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200">
                          {/* Botón restar: deshabilitado si el stock ya es 0 para evitar negativos */}
                          <button
                            onClick={() => handleStockDelta(book.id, -1)}
                            disabled={(book.stock || 0) <= 0}
                            className="text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                            title="Restar 1 ejemplar"
                          >
                            <MinusCircle size={15} />
                          </button>

                          {/* Número de ejemplares: se pinta en rojo (`text-rose-600`) cuando está agotado */}
                          <span className={`w-8 text-center font-black text-sm ${hasStock ? 'text-slate-800' : 'text-rose-600'}`}>
                            {book.stock || 0}
                          </span>

                          {/* Botón sumar: incrementa en +1 la existencia del libro */}
                          <button
                            onClick={() => handleStockDelta(book.id, 1)}
                            className="text-slate-400 hover:text-slate-700 cursor-pointer"
                            title="Agregar 1 ejemplar"
                          >
                            <PlusCircle size={15} />
                          </button>
                        </div>
                        <span className="block text-[10px] text-slate-400 mt-0.5">ejemplares</span>
                      </td>

                      {/* Columna 4: Indicador visual de disponibilidad en sala */}
                      <td className="py-4 px-4 text-center">
                        {hasStock ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            <span>En Sala</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                            <span>Agotado</span>
                          </span>
                        )}
                      </td>

                      {/* Columna 5: Botón interruptor (toggle) para recomendar o quitar de la Sala VR */}
                      <td className="py-4 px-4 text-center">
                        <button
                          onClick={() => handleToggleVR(book.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                            book.recomendado
                              ? 'bg-[#0B1A30] text-amber-400 hover:bg-slate-800'
                              : 'bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-700'
                          }`}
                          title="Hacer clic para cambiar recomendación en VR"
                        >
                          <Sparkles size={11} className={book.recomendado ? 'text-[#E5A00D]' : 'text-slate-400'} />
                          <span>{book.recomendado ? 'Sí' : 'No'}</span>
                        </button>
                      </td>

                      {/* Columna 6: Botones de acción (abrir modal de edición o modal de confirmación de borrado) */}
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenEdit(book)}
                            className="p-1.5 text-slate-600 hover:text-[#0B1A30] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            title="Editar información del libro"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => setDeletingBook(book)}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Quitar libro del inventario"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL 1: AGREGAR O EDITAR LIBRO EN INVENTARIO            */}
      {/* Se monta solo cuando `isModalOpen` es `true`.            */}
      {/* ======================================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          {/* Ventana blanca centrada con altura máxima del 90% de pantalla y scroll interno */}
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-scaleIn max-h-[90vh] overflow-y-auto">
            {/* Cabecera del modal: cambia su título según si `editingBook` existe o es `null` */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <BookOpen size={20} className="text-[#E5A00D]" />
                <h3 className="text-base font-extrabold text-[#0B1A30]">
                  {editingBook ? 'Editar Libro en Inventario' : 'Agregar Libro de Cultura Viva'}
                </h3>
              </div>
              {/* Botón de cierre ("X") en la esquina superior derecha */}
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            {/* Formulario principal: al enviarse invoca `handleSubmitForm` */}
            <form onSubmit={handleSubmitForm} className="space-y-3.5 text-xs">
              {/* Bloque destacado de ISBN con validación al salir del campo (`onBlur`) y autocompletado */}
              <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-100">
                {/* `htmlFor="book-isbn"` vincula el label con el input por accesibilidad */}
                <label htmlFor="book-isbn" className="block font-bold text-slate-700 mb-1">
                  ISBN (opcional · con o sin guiones)
                </label>
                <div className="flex gap-2">
                  {/* Input controlado del ISBN: limpia errores al editar y valida al perder el foco */}
                  <input
                    id="book-isbn"
                    type="text"
                    inputMode="numeric"
                    placeholder="978-607-8423-62-0"
                    value={formData.isbn}
                    onChange={(e) => {
                      // Actualizamos `isbn` manteniendo el resto de campos con `...formData`
                      setFormData({ ...formData, isbn: e.target.value });
                      if (isbnError) setIsbnError('');
                      if (isbnLookupState !== 'idle') setIsbnLookupState('idle');
                    }}
                    onBlur={() => setIsbnError(validateIsbn(formData.isbn).message)}
                    aria-invalid={Boolean(isbnError)}
                    className={`flex-1 px-3 py-2 bg-white border rounded-lg focus:outline-none focus:border-[#E5A00D] ${
                      isbnError ? 'border-red-400' : 'border-slate-200'
                    }`}
                  />
                  {/* `type="button"` es clave aquí para que NO envíe el formulario al hacer clic */}
                  <button
                    type="button"
                    onClick={handleIsbnAutocomplete}
                    disabled={isbnLookupState === 'loading'}
                    className="px-3 py-2 rounded-lg bg-[#E5A00D] hover:bg-[#c98a08] text-white font-bold flex items-center gap-1 disabled:opacity-60"
                  >
                    <Sparkles size={14} />
                    {isbnLookupState === 'loading' ? 'Buscando…' : 'Autocompletar'}
                  </button>
                </div>
                {/* Mensajes de retroalimentación según el resultado de validación/búsqueda del ISBN */}
                {isbnError && <p className="mt-1 text-red-600 font-medium">{isbnError}</p>}
                {!isbnError && isbnLookupState === 'found' && (
                  <p className="mt-1 text-emerald-700 font-medium">
                    Datos encontrados: revisa y completa lo que falte.
                  </p>
                )}
                {!isbnError && isbnLookupState === 'notfound' && (
                  <p className="mt-1 text-slate-600">
                    No encontramos este ISBN en el catálogo público; llena los datos manualmente.
                  </p>
                )}
                {!isbnError && isbnLookupState === 'idle' && (
                  <p className="mt-1 text-slate-500">
                    Escribe el ISBN y pulsa Autocompletar para llenar título, autor, editorial, año y portada.
                  </p>
                )}
              </div>

              {/* Campo obligatorio: Título de la Obra */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Título de la Obra *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. El Fuego Sagrado y los Cantos del Mara'akame"
                  value={formData.titulo}
                  onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#E5A00D]"
                />
              </div>

              {/* Fila de 2 columnas: Autor(es) y Cultura Viva Asociada */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Autor(es) / Compilador *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Ramón Medina Silva"
                    value={formData.autor}
                    onChange={(e) => setFormData({ ...formData, autor: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#E5A00D]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Cultura Viva Asociada *
                  </label>
                  <select
                    required
                    value={formData.cultura_id}
                    onChange={(e) => setFormData({ ...formData, cultura_id: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#E5A00D] font-medium"
                  >
                    {/* Llenamos el desplegable dinámicamente con las culturas cargadas desde Supabase */}
                    {cultures.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} {c.variante ? `(${c.variante})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Fila de 2 columnas: Stock (número >= 0) y Año de publicación */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Ejemplares (Stock) *
                  </label>
                  {/* `parseInt(..., 10)` convierte el texto del input a entero en base decimal */}
                  <input
                    type="number"
                    min="0"
                    required
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#E5A00D]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Año Publicación
                  </label>
                  <input
                    type="number"
                    min="1900"
                    max="2030"
                    value={formData.anio}
                    onChange={(e) => setFormData({ ...formData, anio: parseInt(e.target.value, 10) || 2024 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#E5A00D]"
                  />
                </div>

              </div>

              {/* Campo opcional: Editorial o institución que publicó la obra */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Editorial / Institución
                </label>
                <input
                  type="text"
                  placeholder="Ej. Fondo Editorial Indígena / UAN"
                  value={formData.editorial}
                  onChange={(e) => setFormData({ ...formData, editorial: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#E5A00D]"
                />
              </div>

              {/* Campo opcional: Ubicación física del libro dentro de la biblioteca */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Sección en Biblioteca
                </label>
                <input
                  type="text"
                  placeholder="Ej. Sala de Culturas Vivas & VR (SEC-VR-01)"
                  value={formData.seccion}
                  onChange={(e) => setFormData({ ...formData, seccion: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#E5A00D]"
                />
              </div>

              {/* Bloque de Portada: se muestra en esta tabla y en "Libros recomendados" del museo VR */}
              <div>
                <span className="block font-bold text-slate-700 mb-1">Portada</span>
                <div className="flex items-start gap-3">
                  {/* Recuadro de vista previa en vivo: muestra la imagen si la URL es válida o un ícono genérico */}
                  <div className="shrink-0 w-16 rounded-md border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center" style={{ height: '5.5rem' }}>
                    {formData.portada_url && isValidCoverUrl(formData.portada_url) ? (
                      <img
                        src={formData.portada_url}
                        alt="Vista previa de la portada"
                        className="w-full h-full object-cover"
                        onError={() => setCoverError('No se pudo mostrar la imagen de esa dirección.')}
                        onLoad={() => setCoverError('')}
                      />
                    ) : (
                      <BookOpen size={20} className="text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    {/* Permite pegar una URL externa directamente (`https://...`) */}
                    <input
                      type="url"
                      placeholder="https://... (o súbela con el botón)"
                      value={formData.portada_url}
                      onChange={(e) => {
                        setCoverError('');
                        setFormData({ ...formData, portada_url: e.target.value });
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#E5A00D]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Truco clásico de UI accesible: el `<label>` se estiliza como botón y envuelve
                          un `<input type="file" className="sr-only" />` oculto visualmente pero accesible */}
                      <label
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-700 bg-white hover:bg-slate-50 ${
                          coverUploading ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                        }`}
                      >
                        <ImagePlus size={15} />
                        {coverUploading ? 'Subiendo…' : 'Subir foto'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={coverUploading}
                          onChange={handleCoverFile}
                        />
                      </label>
                      {/* Botón "Quitar": solo aparece cuando ya existe una URL de portada cargada */}
                      {formData.portada_url && (
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, portada_url: '' })}
                          className="px-3 py-1.5 rounded-lg font-bold text-slate-500 hover:bg-slate-100"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                    {/* Error de portada (archivo muy pesado, tipo inválido o imagen que no cargó) */}
                    {coverError && <p className="text-red-600 font-medium">{coverError}</p>}
                  </div>
                </div>
              </div>

              {/* Campo multilínea (`<textarea>`) para la reseña cultural del libro */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Sinopsis / Reseña Cultural
                </label>
                <textarea
                  rows={2}
                  placeholder="Breve resumen del contenido y relevancia cultural para la difusión..."
                  value={formData.sinopsis}
                  onChange={(e) => setFormData({ ...formData, sinopsis: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#E5A00D] leading-relaxed"
                />
              </div>

              {/* Casillas de verificación (checkboxes) controladas mediante `checked` y `e.target.checked` */}
              <div className="pt-2 flex flex-col sm:flex-row gap-3 border-t border-slate-100">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={formData.recomendado}
                    onChange={(e) => setFormData({ ...formData, recomendado: e.target.checked })}
                    className="w-4 h-4 rounded text-[#E5A00D] focus:ring-[#E5A00D]"
                  />
                  <span>Recomendar en la Sala VR</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={formData.disponible}
                    onChange={(e) => setFormData({ ...formData, disponible: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Disponible para Consulta en Sala</span>
                </label>
              </div>

              {/* Alerta de error general al validar o guardar (visible dentro del propio modal) */}
              {formError && (
                <div role="alert" className="flex items-start gap-2 p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-semibold">
                  <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Pie del formulario: botones Cancelar y Enviar (deshabilitado mientras `saving` es true) */}
              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 font-bold text-[#0B1A30] bg-[#E5A00D] hover:bg-amber-400 rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                >
                  {saving ? 'Guardando…' : editingBook ? 'Guardar Cambios' : 'Agregar al Inventario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: CONFIRMAR QUITAR LIBRO DEL INVENTARIO           */}
      {/* Se abre cuando `deletingBook` contiene un objeto libro   */}
      {/* para evitar borrados accidentales con un solo clic.      */}
      {/* ======================================================== */}
      {deletingBook && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 animate-scaleIn text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-rose-100 text-rose-600 mb-3">
              <Trash2 size={24} />
            </div>
            <h3 className="text-base font-black text-slate-900 mb-1">
              ¿Quitar libro del inventario?
            </h3>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              ¿Estás seguro de que deseas retirar <strong>"{deletingBook.titulo}"</strong> ({deletingBook.cultura}) del catálogo de la biblioteca?
            </p>

            {/* Botones de confirmación: Cancelar limpia `deletingBook`; el rojo ejecuta el borrado */}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeletingBook(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md transition-all cursor-pointer"
              >
                Sí, Quitar del Inventario
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Exportación por defecto: permite importar este componente tanto con llaves
// (`import { BooksManagementView } from ...`) como sin llaves (`import BooksManagementView from ...`).
export default BooksManagementView;
