/*
 * ============================================================================
 * 🎬 EPISODIO: src/views/DashboardView.jsx — EL TABLERO DEL ADMINISTRADOR
 * ============================================================================
 * ¡Hola y bienvenido a este episodio del Portal Administrativo de BiblioVR!
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Cuando una bibliotecaria o un administrador inicia sesión en `/admin`, lo
 * primero que ve dentro del panel es este "Dashboard" (tablero de control).
 * Su misión es dar un vistazo rápido del estado actual del acervo cultural
 * (cuántos libros hay registrados, cuántos están recomendados en el museo VR y
 * cuántos ejemplares físicos existen en sala) y ofrecer dos accesos directos:
 * 1) Ir al inventario completo de libros para dar altas/bajas/ediciones.
 * 2) Lanzar directamente el Museo Virtual Wixárika en modo VR o 2D.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. `useState` con un objeto de métricas iniciales (`stats`): así la pantalla
 *    muestra números de inmediato sin saltos bruscos mientras responde la base
 *    de datos (Supabase / servicio de inventario).
 * 2. `useEffect` con peticiones asíncronas (`Promise` con `.then()` y `.catch()`)
 *    y el patrón `let isMounted = true` en la función de limpieza (cleanup):
 *    evita actualizar el estado si el usuario cambió de pestaña antes de que
 *    llegara la respuesta de red.
 * 3. Métodos funcionales de arreglos en JavaScript:
 *    - `.reduce()` para sumar el `stock` de todos los libros.
 *    - `.filter()` para contar solo los libros marcados como `recomendado`.
 *    - `.map()` para renderizar las 3 tarjetas métricas desde un arreglo limpio.
 * 4. Optional Chaining en funciones (`onNavigate?.('books')` y
 *    `onLaunchExperience?.(mode)`): invoca un callback solo si realmente se
 *    pasó como prop, previniendo errores si el componente se usa de forma aislada.
 * 5. CSS Grid responsivo y clases `group` / `group-hover:*` de Tailwind CSS:
 *    cómo animar varios hijos (título y flecha) a la vez cuando el cursor pasa
 *    por encima de la tarjeta padre.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Se renderiza dentro de `<AdminLayout>` en `src/App.jsx` cuando
 *   `activeTab === 'dashboard'`.
 * - Consulta los libros llamando a `getInventoryBooks` desde
 *   `src/services/inventoryService.js` (conectado a Supabase con respaldo local).
 * - Reutiliza `<ExperienceSelector variant="compact" tone="light" />` desde
 *   `src/components/ExperienceSelector.jsx` para abrir el museo en modo VR o 2D.
 * ============================================================================
 */

// Importamos React y dos hooks fundamentales:
// - `useState`: guarda las métricas calculadas del inventario para que la UI se actualice al llegar los datos.
// - `useEffect`: ejecuta la consulta al servicio de inventario justo cuando se monta este componente.
import React, { useState, useEffect } from 'react';
// Importamos íconos vectoriales de `lucide-react`:
// - ArrowUpRight: flecha diagonal que indica "navegar hacia esa sección".
// - BookOpen: ícono de libro abierto para la tarjeta de inventario.
// - Glasses: ícono de visor/lentes para la tarjeta de abrir el Museo Virtual.
import { ArrowUpRight, BookOpen, Glasses } from 'lucide-react';
// Selector reutilizable de experiencia VR / 2D (aquí lo usaremos en variante compacta y tono claro).
import { ExperienceSelector } from '../components/ExperienceSelector.jsx';
// Servicio que obtiene la lista completa de libros del acervo (desde Supabase o respaldo).
import { getInventoryBooks } from '../services/inventoryService';

/**
 * Vista principal del Panel Administrativo (pestaña "Dashboard").
 *
 * Props que recibe desde `src/App.jsx`:
 * - `onNavigate`: función para cambiar de pestaña en el panel admin (ej. `'books'`).
 * - `onLaunchExperience`: función que regresa a la ruta del museo y abre el modo `'vr'` o `'2d'`.
 */
export function DashboardView({ onNavigate, onLaunchExperience }) {
  // Estado local con las 3 métricas numéricas que pintaremos en las tarjetas superiores.
  // Arranca con valores iniciales razonables mientras se completa la llamada a `getInventoryBooks()`.
  const [stats, setStats] = useState({
    booksCount: 2,
    recommendationsCount: 2,
    totalStock: 6
  });

  // Efecto de carga inicial: el arreglo de dependencias vacío `[]` indica a React que
  // ejecute este bloque UNA sola vez cuando el componente aparece en pantalla (mount).
  useEffect(() => {
    // Bandera de seguridad "isMounted": si el usuario cambia rápido a otra pestaña
    // antes de que termine la promesa, esta bandera pasará a `false` en el cleanup
    // y evitaremos llamar a `setStats` sobre un componente que ya fue desmontado.
    let isMounted = true;
    // `getInventoryBooks()` devuelve una Promesa que resuelve con el arreglo `books`.
    getInventoryBooks().then((books) => {
      // Solo actualizamos el estado si el componente sigue montado en pantalla.
      if (isMounted) {
        // `.reduce()` recorre cada libro `b` acumulando (`acc`) sus ejemplares físicos.
        // Usamos `(b.stock || 0)` por si algún libro no tiene stock definido (`null`/`undefined`),
        // evitando que la suma se convierta en `NaN`. El `0` final es el valor inicial del acumulador.
        const totalStock = books.reduce((acc, b) => acc + (b.stock || 0), 0);
        // `.filter()` crea un sub-arreglo solo con los libros donde `b.recomendado` es verdadero,
        // y `.length` nos da el total de recomendaciones activas visibles en el museo VR.
        const vrCount = books.filter((b) => b.recomendado).length;
        // Guardamos las tres cifras reales en el estado para que React vuelva a pintar las tarjetas.
        setStats({
          booksCount: books.length,
          recommendationsCount: vrCount,
          totalStock: totalStock
        });
      }
    // Si ocurre un error de red o Supabase falla, lo mostramos en consola sin romper la pantalla.
    }).catch(console.warn);

    // Función de limpieza (cleanup) que React ejecuta automáticamente al desmontar el componente.
    return () => {
      isMounted = false;
    };
  }, []);

  // Transformamos el objeto `stats` en un arreglo declarativo `metricCards` con etiqueta y valor en texto.
  // Esto nos permite pintar las 3 tarjetas con un solo `.map()` limpio y sin duplicar JSX.
  const metricCards = [
    {
      label: 'Títulos de Culturas Vivas',
      // `.toString()` convierte el número a cadena explícitamente para mostrarlo en la tarjeta.
      value: stats.booksCount.toString()
    },
    {
      label: 'Recomendaciones Activas en VR',
      value: stats.recommendationsCount.toString()
    },
    {
      label: 'Ejemplares Físicos en Sala',
      value: stats.totalStock.toString()
    }
  ];

  // Retornamos la interfaz del Dashboard:
  // - `space-y-6`: separa verticalmente los bloques hijos con 1.5rem (24px) de margen automático.
  // - `animate-fadeIn`: animación suave de entrada definida en los estilos globales.
  // - `pb-8`: respiro inferior para que las tarjetas no queden pegadas al borde bajo de la pantalla.
  return (
    <div className="space-y-6 animate-fadeIn pb-8">
      {/* Cuadrícula de 3 Tarjetas Métricas con Borde Izquierdo Dorado.
          `grid-cols-1 sm:grid-cols-3`: 1 columna apilada en móvil y 3 columnas iguales desde 640px. */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Recorremos el arreglo `metricCards` usando `.map((stat, idx) => ...)`.
            Cada tarjeta lleva borde izquierdo dorado (`border-l-4 border-l-[#E5A00D]`) y sombra suave. */}
        {metricCards.map((stat, idx) => (
          <div
            key={idx}
            className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm border-l-4 border-l-[#E5A00D] transition-all hover:shadow-md"
          >
            {/* Etiqueta superior descriptiva en mayúsculas y gris suave */}
            <p className="text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">
              {stat.label}
            </p>
            {/* Cifra grande destacada en azul marino institucional (`#0B1A30`) */}
            <p className="text-3xl font-extrabold text-[#0B1A30] tracking-tight">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tarjetas de Acceso Rápido / Banners de Navegación del Panel.
          En móvil van una debajo de otra (`grid-cols-1`); en tablets/PC se dividen en 2 columnas (`md:grid-cols-2`). */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
        {/* Tarjeta Azul Marino - Inventario de Libros.
            - `onClick={() => onNavigate?.('books')}`: al hacer clic, le pide al padre abrir la pestaña `'books'`.
              El operador `?.` evita errores si `onNavigate` no fue proporcionado.
            - La clase `group` de Tailwind habilita que los elementos hijos reaccionen con `group-hover:*`
              cuando el puntero pasa por cualquier parte de esta tarjeta. */}
        <div
          onClick={() => onNavigate?.('books')}
          className="group cursor-pointer bg-[#0B1A30] text-white p-6 rounded-2xl shadow-md border border-[#0B1A30] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg relative overflow-hidden flex flex-col justify-between"
        >
          <div>
            {/* Cabecera interna de la tarjeta: ícono + título a la izquierda, flecha diagonal a la derecha */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <BookOpen size={20} className="text-[#E5A00D]" />
                <h3 className="text-lg font-bold text-[#E5A00D] group-hover:text-amber-400 transition-colors">
                  Inventario de Libros
                </h3>
              </div>
              {/* La flecha se aclara y se desplaza ligeramente arriba-derecha al pasar el mouse sobre la tarjeta */}
              <ArrowUpRight
                size={18}
                className="text-[#E5A00D] opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
              />
            </div>
            {/* Breve descripción de lo que el bibliotecario puede hacer en esa sección */}
            <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">
              Alta, baja y control de existencias exclusivas de literatura sobre las culturas vivas de Nayarit con portadas y signaturas.
            </p>
          </div>
          {/* Llamado a la acción visual al pie de la tarjeta */}
          <span className="text-[11px] text-[#E5A00D] font-semibold mt-4 block">Gestionar Acervo →</span>
        </div>

        {/* Tarjeta: Abrir el museo en Experiencia VR o 2D.
            Permite al personal probar o iniciar rápidamente el recorrido del museo sin salir primero a mano. */}
        <div className="bg-white text-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200/90 flex flex-col justify-between">
          <div>
            {/* Encabezado con ícono de lentes y título en azul marino */}
            <div className="flex items-center gap-2">
              <Glasses size={20} className="text-[#0B1A30]" />
              <h3 className="text-base font-bold text-[#0B1A30]">Abrir el Museo Virtual</h3>
            </div>
            {/* Texto explicativo corto */}
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Recorre el Museo Wixárika con visor de realidad virtual o directamente en la pantalla.
            </p>
          </div>
          {/* Selector reutilizable en modo compacto y tema claro (`tone="light"`).
              Cuando se elige `'vr'` o `'2d'`, dispara `onLaunchExperience?.(mode)`. */}
          <div className="mt-4">
            <ExperienceSelector variant="compact" tone="light" onSelect={(mode) => onLaunchExperience?.(mode)} />
          </div>
        </div>
      </div>
    </div>
  );
}

// Exportación por defecto del componente para importaciones flexibles.
export default DashboardView;
