/**
 * ============================================================================
 * EPISODIO: SEPARANDO DATOS DE LA INTERFAZ — EQUIPO DE DESARROLLO (developersData.js)
 * ============================================================================
 *
 * ¡Hola y bienvenidos! En este episodio súper corto pero fundamental vamos a
 * ver una de las mejores prácticas más importantes de React y JavaScript:
 * separar los DATOS puros de los COMPONENTES visuales.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * Guarda la lista oficial de integrantes del equipo de desarrollo del Museo
 * Virtual Wixárika (BiblioVR) que se muestra en la sección "Desarrolladores"
 * dentro del panel "Acerca de".
 *
 * Si el día de mañana entra un nuevo integrante o cambia un usuario de GitHub,
 * nadie tiene que tocar código 3D ni JSX: basta con editar este arreglo.
 *
 * CONCEPTOS CLAVE QUE APRENDES AQUÍ:
 * - Arreglo (`Array`) de objetos literales en JavaScript: una estructura ideal
 *   para listas que luego recorremos en React con `.map()`.
 * - Propiedad `id` única: indispensable para la prop `key={dev.id}` en React,
 *   que permite actualizar listas de forma eficiente sin errores.
 * - Exportación nombrada (`export const`) + exportación por defecto
 *   (`export default`): ofrece dos formas cómodas de importar los mismos datos.
 * - Privacidad por diseño: en este proyecto NO se publican teléfonos ni datos
 *   personales sensibles dentro del código fuente.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * Lo importan los paneles informativos del museo (como la sección "Acerca de" /
 * "Desarrolladores" en el dashboard o panel libro) para renderizar una tarjeta
 * o renglón por cada integrante del equipo.
 *
 * Guía original de mantenimiento:
 * - Integrantes del equipo de desarrollo (sección "Desarrolladores" en Acerca de).
 * - Para actualizar: cambia name, email y github (usuario de GitHub, sin la URL)
 *   de cada integrante.
 * - No se publican teléfonos.
 * - Los campos vacíos se muestran como "Por definir".
 * ============================================================================
 */

// Declaramos y exportamos con nombre la constante `DEVELOPERS`.
// Al usar `const`, evitamos que la variable pueda reasignarse accidentalmente.
// Cada elemento del arreglo `[ ... ]` es un objeto `{ ... }` con 4 propiedades:
//   - `id`: identificador único interno (usado como `key` al renderizar en React).
//   - `name`: nombre completo del integrante que se mostrará en pantalla.
//   - `email`: correo institucional de contacto del TecNM / IT Tepic.
//   - `github`: únicamente el nombre de usuario de GitHub (sin "https://github.com/").
export const DEVELOPERS = [
  // Integrante 1 del equipo de desarrollo
  { id: 'dev-1', name: 'Eddie David Altamirano Plantillas', email: 'eddaaltamiranopl@ittepic.edu.mx', github: 'EddieAltamirano11' },
  // Integrante 2 del equipo de desarrollo
  { id: 'dev-2', name: 'Luis Carlos Durán Ocampo', email: 'lucaduranoc@ittepic.edu.mx', github: 'luisontwentythree' },
  // Integrante 3 del equipo de desarrollo
  { id: 'dev-3', name: 'Samir Adrián Cárdenas Gámez', email: 'saadcardenasga@ittepic.edu.mx', github: 'demsam' },
  // Integrante 4 del equipo de desarrollo
  { id: 'dev-4', name: 'Ulises Alejandro Bautista Meza', email: 'ulalbautistame@ittepic.edu.mx', github: 'alixitoM' }
];

// Además de la exportación nombrada (`import { DEVELOPERS } from ...`),
// añadimos una exportación por defecto (`export default`) para que también
// pueda importarse sin llaves (`import DEVELOPERS from ...`).
export default DEVELOPERS;
