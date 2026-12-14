/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Modal de Pase de Entrega y Folio de Mostrador (Flujo Lector)
 * Archivo: src/components/CounterCheckoutModal.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a un nuevo episodio de BiblioVR! En este archivo vamos a
 * construir paso a paso el modal de salida "Resumen de Libros para Pedir en Mostrador".
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * - Cuando un visitante de la Biblioteca Pública Profesor Solón Argüello (Tepic, Nayarit)
 *   recorre el Museo Virtual Wixárika, puede pulsar "Apartar en Biblioteca" en los libros
 *   asociados a las piezas culturales.
 * - Al finalizar su recorrido, este modal muestra su **folio único de mostrador**, la fecha
 *   y hora actual, y la lista completa de ejemplares apartados (título, autor, signatura,
 *   cultura y ubicación física).
 * - Permite quitar libros de la lista, copiar el ticket formateado al portapapeles, imprimir
 *   la ficha física (`window.print()`) o confirmar el cierre de la visita con una pantalla
 *   de despedida animada.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Hooks de React (`useState` y `useEffect`) combinados con el patrón Observer / Pub-Sub
 *    (`subscribeRequestedBooks`) y su función de limpieza (`return () => unsub()`) para evitar
 *    fugas de memoria cuando el modal se desmonta.
 * 2. Retorno temprano (`if (!isOpen) return null;`) para no renderizar el DOM del modal
 *    cuando está cerrado.
 * 3. APIs nativas del navegador: `navigator.clipboard?.writeText(...)` (con encadenamiento
 *    opcional `?.`), `window.print()`, `setTimeout` y formateo regional de fechas con
 *    `toLocaleDateString('es-MX')` y `toLocaleTimeString('es-MX')`.
 * 4. Renderizado condicional en JSX: tres vistas posibles (despedida final, lista de libros
 *    con acciones y estado vacío amigable) diseñadas con Tailwind CSS para ser legibles incluso
 *    por adultos mayores.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Consume el estado persistente y eventos de `src/services/counterCheckoutService.js`.
 * - Muestra el emblema institucional desde `src/components/BiblioLogo.jsx`.
 * - Es abierto desde la interfaz principal cuando el visitante quiere revisar su pase o
 *   terminar su visita, recibiendo `isOpen`, `onClose` y `onFinishVisit` como props.
 * ============================================================================
 */

// Importamos React y los hooks `useState` (estado interno del componente) y `useEffect`
// (para sincronizar datos externos y suscribirnos a cambios al montarse el componente).
import React, { useState, useEffect } from 'react';

// Importamos las funciones del servicio de mostrador (`counterCheckoutService`):
// - getRequestedBooks: devuelve el arreglo actual de libros apartados en la sesión.
// - removeRequestedBook: elimina un libro específico por su `id`.
// - clearRequestedBooks: limpia toda la lista al concluir la visita.
// - getFolio: obtiene o genera el folio identificador de la visita (ej. BIBLIO-XXXX).
// - subscribeRequestedBooks: nos permite escuchar en tiempo real cualquier cambio en la lista.
import {
  getRequestedBooks,
  removeRequestedBook,
  clearRequestedBooks,
  getFolio,
  subscribeRequestedBooks
} from '../services/counterCheckoutService';

// Importamos el logotipo oficial de la biblioteca para la cabecera del ticket/modal.
import { BiblioLogo } from './BiblioLogo';

// Importamos iconos vectoriales (SVG) limpios y livianos desde la librería `lucide-react`
// para reforzar visualmente cada botón, insignia e instrucción del modal.
import {
  CheckCircle2,
  Printer,
  Copy,
  BookOpen,
  X,
  Layers,
  Sparkles,
  Library,
  ArrowRight,
  LogOut,
  Calendar,
  Clock,
  Ticket,
  AlertCircle
} from 'lucide-react';

// Definimos y exportamos (exportación nombrada) el componente `CounterCheckoutModal`.
// Recibe tres props:
// - isOpen: booleano que controla si el modal está visible en pantalla.
// - onClose: función para cerrar el modal y seguir explorando el museo.
// - onFinishVisit: función opcional que se ejecuta al terminar oficialmente la visita.
export function CounterCheckoutModal({ isOpen, onClose, onFinishVisit }) {
  // Estado 1: arreglo con los libros que el visitante ha apartado hasta el momento.
  const [requestedBooks, setRequestedBooks] = useState([]);

  // Estado 2: cadena con el código de folio único asignado a esta visita de mostrador.
  const [folio, setFolio] = useState('');

  // Estado 3: bandera booleana que muestra temporalmente "¡Copiado!" tras copiar la ficha.
  const [copied, setCopied] = useState(false);

  // Estado 4: bandera booleana que activa la pantalla verde de agradecimiento al finalizar.
  const [finished, setFinished] = useState(false);

  // Efecto de inicialización y suscripción (se ejecuta una sola vez al montar por el `[]`):
  useEffect(() => {
    // Cargamos la lista inicial de libros apartados desde el servicio.
    setRequestedBooks(getRequestedBooks());
    // Cargamos el folio actual de la sesión.
    setFolio(getFolio());

    // Nos suscribimos al servicio (patrón Pub-Sub): cada vez que otro componente agregue
    // o quite un libro, esta función callback actualizará `requestedBooks` al instante.
    const unsub = subscribeRequestedBooks((updated) => {
      setRequestedBooks(updated);
    });

    // Función de limpieza (cleanup) de React: al desmontar el componente cancelamos
    // la suscripción para no dejar listeners colgados en memoria.
    return () => unsub();
  }, []);

  // Patrón "early return" (retorno temprano): si el modal está cerrado (`!isOpen`),
  // devolvemos `null` para que React no pinte nada en el DOM.
  // Nota: siempre se coloca DESPUÉS de todos los hooks para respetar las Reglas de los Hooks.
  if (!isOpen) return null;

  // Manejador para quitar un libro individual de la solicitud usando su identificador.
  // Como estamos suscritos al servicio, al borrarlo ahí la UI se refrescará automáticamente.
  const handleRemove = (bookId) => {
    removeRequestedBook(bookId);
  };

  // Manejador del botón "Imprimir": abre el diálogo nativo de impresión del navegador
  // para que el visitante pueda imprimir su pase o guardarlo como PDF.
  const handlePrint = () => {
    window.print();
  };

  // Manejador del botón "Copiar Ficha": construye un ticket en texto plano bien alineado
  // y lo copia al portapapeles del sistema operativo.
  const handleCopy = () => {
    // Armamos un arreglo de líneas de texto que luego uniremos con saltos de línea (`\n`).
    const lines = [
      // Separador decorativo superior del ticket.
      '====================================================',
      // Nombre de la institución sede.
      'BIBLIOTECA PÚBLICA PROFESOR SOLÓN ARGÜELLO (TEPIC, NAYARIT)',
      // Interpolamos el folio actual con template string.
      `FOLIO DE MOSTRADOR: ${folio}`,
      // Formateamos la fecha y hora actuales al formato mexicano (`es-MX`) con horas y minutos en 2 dígitos.
      `FECHA: ${new Date().toLocaleDateString('es-MX')} ${new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`,
      '====================================================',
      'LIBROS SOLICITADOS PARA CONSULTA FÍSICA EN MOSTRADOR:',
      // Operador spread (`...`) + `.map()`: convertimos cada libro en un bloque numerado
      // con su título, autor, cultura, código/ISBN y sección física donde está en la biblioteca.
      ...requestedBooks.map(
        (b, i) =>
          `${i + 1}. "${b.titulo}" - ${b.autor}\n   Cultura: ${b.cultura} | Código: ${b.codigo || b.isbn}\n   Ubicación: ${b.seccion}`
      ),
      '====================================================',
      'Presenta este folio al bibliotecario en el mostrador.'
    ];

    // Usamos encadenamiento opcional (`?.`) por si el navegador no expone la API Clipboard
    // (por ejemplo, en contextos HTTP sin HTTPS), y copiamos todo el texto unido por `\n`.
    navigator.clipboard?.writeText(lines.join('\n'));
    // Mostramos confirmación visual "¡Copiado!" en el botón.
    setCopied(true);
    // Después de 3 segundos (3000 ms), restauramos el texto original del botón.
    setTimeout(() => setCopied(false), 3000);
  };

  // Manejador del botón principal "Finalizar Visita y Pedir en Mostrador":
  // Muestra la pantalla de despedida durante 2.2 segundos y luego limpia la sesión.
  const handleFinishAndExit = () => {
    // Activamos la vista de agradecimiento (`finished = true`).
    setFinished(true);
    // Esperamos 2200 milisegundos para que el visitante alcance a leer su folio y despedida.
    setTimeout(() => {
      // Vaciamos la lista de libros apartados para dejar listo el equipo para el siguiente visitante.
      clearRequestedBooks();
      // Restablecemos el estado local `finished` a false.
      setFinished(false);
      // Si el padre nos dio un callback específico de fin de visita, lo llamamos;
      // de lo contrario, simplemente cerramos el modal con `onClose()`.
      if (onFinishVisit) onFinishVisit();
      else onClose();
    }, 2200);
  };

  // Calculamos la fecha legible en español de México (ej. "domingo, 13 de diciembre de 2026")
  // para mostrarla en la cabecera del pase.
  const todayStr = new Date().toLocaleDateString('es-MX', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Calculamos la hora actual en formato corto de dos dígitos (ej. "10:28 p. m.").
  const timeStr = new Date().toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit'
  });

  // Renderizado del modal completo:
  // El `div` externo crea el fondo oscuro semitransparente (`fixed inset-0 z-50`) con desenfoque
  // (`backdrop-blur-md`) que cubre toda la pantalla y centra la tarjeta del modal.
  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A30]/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fadeIn select-none">
      {/* Contenedor principal de la tarjeta modal:
          Fondo azul marino institucional (`bg-[#0F223D]`), borde dorado sutil (`border-amber-500/40`),
          altura máxima del 92% de la pantalla (`max-h-[92vh]`) y layout flexbox vertical. */}
      <div className="relative w-full max-w-2xl bg-[#0F223D] border border-amber-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl text-slate-100 my-8 max-h-[92vh] flex flex-col justify-between overflow-hidden">
        {/* Barra superior de acento dorado: franja decorativa con degradado cálido en el borde superior */}
        <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-500 via-[#E5A00D] to-amber-600 rounded-t-3xl" />

        {/* Botón Cerrar (Esquina Superior Derecha): llama a `onClose` para volver al recorrido sin perder los libros */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-all cursor-pointer z-10"
          title="Cerrar y continuar en el museo"
        >
          {/* Icono de equis (X) de 20px */}
          <X size={20} />
        </button>

        {/* PANTALLA DE DESPEDIDA / FINALIZACIÓN:
            Renderizado condicional ternario (`finished ? <Despedida /> : <Resumen />`).
            Cuando el usuario pulsa "Finalizar Visita", reemplazamos el contenido por este mensaje de cierre. */}
        {finished ? (
          <div className="py-16 text-center space-y-4 animate-scaleIn">
            {/* Círculo verde esmeralda con icono de palomita indicando éxito */}
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-400 mb-2">
              <CheckCircle2 size={44} />
            </div>
            {/* Mensaje principal de agradecimiento en dorado destacado */}
            <h2 className="text-2xl font-black text-amber-400">
              ¡Gracias por tu Visita Cultural!
            </h2>
            {/* Instrucción clara repitiendo el número de folio para mostrarlo al bibliotecario */}
            <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
              Tu folio <strong className="text-white bg-[#0B1A30] px-2 py-0.5 rounded border border-amber-500/40">{folio}</strong> ha sido registrado.
              Dirígete al mostrador contiguo para que el bibliotecario te entregue tus ejemplares.
            </p>
            {/* Pie institucional de la biblioteca */}
            <div className="text-xs text-slate-400 pt-2">
              Biblioteca Pública Profesor Solón Argüello · Difusión de Culturas Vivas de Nayarit
            </div>
          </div>
        ) : (
          /* Fragmento de React (`<>...</>`) para agrupar cabecera, cuerpo y pie sin agregar un `div` innecesario */
          <>
            {/* CABECERA DE LA PANTALLA DE SALIDA */}
            <div className="pb-4 border-b border-slate-700/80">
              {/* Fila con el logo de la biblioteca y los títulos principales */}
              <div className="flex items-center gap-3 mb-2">
                {/* Recuadro contenedor del logotipo BiblioLogo */}
                <div className="p-2 rounded-xl bg-[#0B1A30] border border-amber-500/40 shadow-xs">
                  <BiblioLogo size={32} />
                </div>
                <div>
                  {/* Insignia de flujo lector y subtítulo descriptivo */}
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-300 rounded border border-amber-500/30">
                      Sprint 5 · Flujo Lector
                    </span>
                    <span className="text-xs text-slate-400">Salida del Recorrido Inmersivo</span>
                  </div>
                  {/* Título principal del modal */}
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    Resumen de Libros para Pedir en Mostrador
                  </h1>
                </div>
              </div>

              {/* Barra de metadatos: fecha/hora a la izquierda y etiqueta destacada de FOLIO a la derecha */}
              <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800 text-xs text-slate-400">
                {/* Bloque de fecha y hora actuales con icono de calendario */}
                <div className="flex items-center gap-1.5">
                  <Calendar size={13} className="text-[#E5A00D]" />
                  <span className="capitalize">{todayStr} · {timeStr}</span>
                </div>
                {/* Etiqueta monoespaciada con el folio único de mostrador */}
                <div className="flex items-center gap-1.5 font-mono text-white bg-[#0B1A30] px-2.5 py-1 rounded-md border border-amber-500/50">
                  <Ticket size={13} className="text-amber-400" />
                  <span>FOLIO: <strong className="text-amber-400 font-bold">{folio}</strong></span>
                </div>
              </div>
            </div>

            {/* CONTENIDO PRINCIPAL: LISTA O ESTADO VACÍO.
                `flex-1 overflow-y-auto` hace que solo esta zona central tenga scroll si hay muchos libros,
                manteniendo siempre visibles la cabecera arriba y los botones de acción abajo. */}
            <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
              {/* Verificamos si el visitante apartó al menos un libro */}
              {requestedBooks.length > 0 ? (
                <>
                  {/* Tarjeta de Instrucción para el Mostrador: explica con claridad cómo recoger los libros físicos */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#0B1A30] to-[#122b52] border border-amber-500/30 flex items-start gap-3">
                    {/* Icono de biblioteca a la izquierda */}
                    <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 shrink-0">
                      <Library size={22} />
                    </div>
                    {/* Texto explicativo con pluralización dinámica ('libro' vs 'libros') */}
                    <div className="text-xs text-slate-300 leading-relaxed">
                      <strong className="text-amber-400 block font-bold text-sm mb-0.5">
                        Pase de Entrega en Mostrador de Atención
                      </strong>
                      Has apartado <strong className="text-white font-bold">{requestedBooks.length} {requestedBooks.length === 1 ? 'libro' : 'libros'}</strong> durante tu recorrido.
                      Muestra esta pantalla, imprime tu ticket o proporciona tu número de folio al bibliotecario para recibirlos físicamente.
                    </div>
                  </div>

                  {/* Listado de Libros Apartados */}
                  <div className="space-y-3">
                    {/* Encabezado de sección con el contador total de ejemplares */}
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                      Ejemplares Solicitados ({requestedBooks.length}):
                    </span>

                    {/* Recorremos el arreglo `requestedBooks` con `.map()` para dibujar una tarjeta por cada libro.
                        En React cada elemento de una lista necesita una prop `key` única (`book.id || index`)
                        para reconciliar eficientemente qué elementos se agregan o eliminan. */}
                    {requestedBooks.map((book, index) => (
                      <div
                        key={book.id || index}
                        className="bg-[#0B1A30]/80 p-4 rounded-2xl border border-slate-700/80 hover:border-amber-500/40 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md"
                      >
                        {/* Columna izquierda: información bibliográfica del ejemplar */}
                        <div className="space-y-1">
                          {/* Número consecutivo (index + 1) y título del libro */}
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 font-bold text-xs flex items-center justify-center shrink-0">
                              {index + 1}
                            </span>
                            <h4 className="text-sm font-bold text-white">
                              {book.titulo}
                            </h4>
                          </div>

                          {/* Nombre del autor con sangría alineada al título (`pl-7`) */}
                          <p className="text-xs text-amber-300/90 pl-7">
                            Autor: <span className="text-slate-200">{book.autor}</span>
                          </p>

                          {/* Fila de etiquetas técnicas para el bibliotecario: signatura/código, cultura y sala */}
                          <div className="flex flex-wrap items-center gap-2 pl-7 pt-1 text-[11px]">
                            {/* Signatura topográfica o ISBN (con valor de respaldo 'SEC-VR-01' si faltara) */}
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
                              Signatura: <strong className="text-amber-400">{book.codigo || book.isbn || 'SEC-VR-01'}</strong>
                            </span>
                            {/* Etiqueta de cultura originaria a la que pertenece el ejemplar */}
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-800/60">
                              <Layers size={11} />
                              <span>{book.cultura || 'Cultura Viva'}</span>
                            </span>
                            {/* Ubicación física dentro de la biblioteca */}
                            <span className="text-slate-400">
                              Ubicación: <strong className="text-slate-300">{book.seccion || 'Sala de Lectura'}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Botón para quitar de la lista: pasamos una función flecha `() => handleRemove(book.id)`
                            para que solo se ejecute al hacer clic y no durante el renderizado */}
                        <button
                          onClick={() => handleRemove(book.id)}
                          className="self-end sm:self-center p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer text-xs flex items-center gap-1"
                          title="Quitar libro de la solicitud"
                        >
                          <X size={14} />
                          {/* En pantallas pequeñas (móvil) mostramos la palabra "Quitar"; en escritorio (`sm:hidden`) solo la X */}
                          <span className="sm:hidden">Quitar</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                /* ESTADO VACÍO: SI EL USUARIO AÚN NO HA APARTADO NINGUNO.
                   En lugar de dejar un recuadro en blanco, le explicamos amigablemente cómo apartar libros
                   y le ofrecemos un botón directo para regresar a explorar las salas culturales. */
                <div className="py-12 text-center space-y-3 rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-6">
                  {/* Icono decorativo de libro abierto */}
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto mb-1">
                    <BookOpen size={28} />
                  </div>
                  {/* Título explicativo del estado vacío */}
                  <h3 className="text-base font-bold text-white">
                    Aún no has apartado libros en esta visita
                  </h3>
                  {/* Guía rápida mencionando las cuatro culturas originarias de Nayarit */}
                  <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                    Durante tu recorrido puedes pulsar <strong>"Apartar en Biblioteca"</strong> en los cuadros y paneles culturales de las culturas Wixárika, Náayeri, O'dam y Mexicanera.
                  </p>
                  {/* Botón dorado de llamada a la acción para cerrar el modal y seguir recorriendo */}
                  <button
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 px-4 py-2 mt-2 font-bold text-xs text-[#0B1A30] bg-[#E5A00D] hover:bg-amber-400 rounded-xl transition-all cursor-pointer shadow-md"
                  >
                    <span>Explorar Museo y Acervo</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* PIE DE ACCIONES DE LA PANTALLA DE SALIDA:
                Agrupa botones secundarios a la izquierda y el botón principal de cierre a la derecha */}
            <div className="pt-4 border-t border-slate-700/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              {/* Grupo izquierdo de botones: Continuar, Copiar Ficha e Imprimir */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                {/* Botón secundario siempre disponible para volver al museo */}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 transition-all cursor-pointer text-center"
                >
                  Continuar Explorando
                </button>

                {/* Botón "Copiar Ficha": solo aparece cuando hay al menos un libro apartado (operador cortocircuito `&&`) */}
                {requestedBooks.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl font-semibold text-slate-300 hover:text-amber-400 hover:bg-slate-800 border border-slate-700 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    title="Copiar lista de libros con folio"
                  >
                    <Copy size={14} />
                    {/* Cambia el texto dinámicamente a '¡Copiado!' durante 3 segundos tras copiar */}
                    <span>{copied ? '¡Copiado!' : 'Copiar Ficha'}</span>
                  </button>
                )}

                {/* Botón "Imprimir": también se muestra únicamente si hay libros en la lista */}
                {requestedBooks.length > 0 && (
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl font-semibold text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    title="Imprimir ficha para mostrador"
                  >
                    <Printer size={14} />
                    <span>Imprimir</span>
                  </button>
                )}
              </div>

              {/* Botón principal destacado (dorado): cierra la visita, muestra la confirmación y limpia la lista */}
              {requestedBooks.length > 0 && (
                <button
                  type="button"
                  onClick={handleFinishAndExit}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-[#0B1A30] bg-[#E5A00D] hover:bg-amber-400 shadow-lg shadow-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <LogOut size={15} />
                  <span>Finalizar Visita y Pedir en Mostrador</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Exportación por defecto adicional para permitir importar el componente tanto con llaves
// (`import { CounterCheckoutModal } from ...`) como sin llaves (`import CounterCheckoutModal from ...`).
export default CounterCheckoutModal;
