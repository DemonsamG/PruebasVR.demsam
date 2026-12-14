/* ============================================================================
 * 🎬 EPISODIO: Cómo abrir enlaces externos de forma segura desde una app 3D/VR
 * Archivo: src/utils/externalLink.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! Abrir un enlace en la web parece tan simple como un `<a href="...">`,
 * ¿verdad? Pues en una experiencia 3D inmersiva con Pointer Lock y selección
 * por mirada (gaze), hay varios detalles técnicos y de seguridad que debemos
 * cuidar para que el visitante nunca se quede atrapado ni vea un clic que "no
 * hace nada".
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Cuando el visitante del Museo Virtual Wixárika consulta las fuentes o
 * referencias bibliográficas en el panel de bienvenida y confirma que desea
 * abrir el sitio externo, esta función se encarga de:
 * 1. Soltar el cursor capturado (Pointer Lock) en la Experiencia 2D, para que
 *    el usuario recupere su flecha normal del mouse y pueda navegar afuera.
 * 2. Intentar abrir el enlace en una pestaña nueva (`_blank`) desconectando
 *    `win.opener` por seguridad (protección contra "reverse tabnabbing").
 * 3. Si el navegador bloquea la pestaña nueva (muy común cuando el usuario
 *    seleccionó el botón manteniendo la mirada fija en lugar de hacer un clic
 *    tradicional), redirigir en la misma pestaña para cumplir lo que pidió.
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - Pointer Lock API (`document.exitPointerLock()`): cómo liberar el mouse
 *   capturado en entornos 3D de primera persona.
 * - Encadenamiento opcional (`?.`): llamar un método solo si existe en el
 *   navegador sin provocar un error.
 * - Seguridad web (`win.opener = null`): evitar que la página externa pueda
 *   manipular la pestaña original de BiblioVR.
 * - Fallback ante bloqueadores de popups: usar `window.location.assign(url)`
 *   cuando `window.open(...)` devuelve `null`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Lo importa `src/components/wixarika/WixarikaWelcomeDashboard.jsx` para
 *   abrir las fuentes externas de referencia después de que el visitante
 *   confirme en el diálogo 3D que desea salir de la experiencia.
 * ============================================================================
 */

/**
 * Abre un enlace externo (fuente de una referencia) fuera de BiblioVR.
 * Se llama después de que el visitante confirma que quiere salir de la experiencia.
 * - Libera el cursor capturado (Experiencia 2D) para que pueda usar la nueva pestaña.
 * - Intenta abrir una pestaña nueva. Si el navegador la bloquea (p. ej. al seleccionar con la
 *   mirada, sin un clic real), abre el enlace en la misma pestaña: el visitante ya aceptó salir.
 */
export function openExternalLink(url) {
  // Validación defensiva: si no recibimos una URL válida o si estamos corriendo
  // en un entorno sin objeto global `window` (por ejemplo, SSR o pruebas sin DOM),
  // salimos devolviendo `false` para indicar que no se abrió nada.
  if (!url || typeof window === 'undefined') return false;

  // Intentamos liberar el "Pointer Lock" (cuando el navegador oculta y atrapa
  // el cursor para mover la cámara 3D en 360° en la Experiencia 2D).
  // Usamos `try / catch` y encadenamiento opcional `?.()` porque algunos
  // navegadores móviles no tienen este método o lanzan error si el cursor no
  // estaba capturado.
  try {
    document.exitPointerLock?.();
  } catch {
    // Sin cursor capturado: no es un error grave, simplemente continuamos.
  }

  // Intentamos abrir la dirección en una pestaña nueva (`'_blank'`).
  // Si el navegador permite la ventana emergente, devuelve una referencia `win`;
  // si el bloqueador de popups la bloqueó (típico cuando se dispara por mirada
  // tras un temporizador y no por un evento directo de clic), devuelve `null`.
  const win = window.open(url, '_blank');

  // Si la nueva pestaña SÍ se logró abrir:
  if (win) {
    try {
      // Medida de seguridad clásica ("noopener"): cortamos el vínculo `opener`
      // para que la página externa NO pueda redirigir ni controlar la pestaña de BiblioVR.
      win.opener = null; // la página externa no puede controlar BiblioVR
    } catch {
      // Navegador sin acceso a opener (por restricciones de origen/privacidad).
    }
    // Confirmamos que la navegación se inició correctamente.
    return true;
  }

  // Plan B (fallback): si el navegador bloqueó la pestaña nueva (`win === null`),
  // cargamos la URL en la pestaña actual. Usamos `.assign(url)` para conservar
  // la página de BiblioVR en el historial (así el botón "Atrás" funciona).
  window.location.assign(url);

  // Confirmamos que la redirección se ejecutó.
  return true;
}

// Exportación por defecto adicional para flexibilidad al importar la utilidad.
export default openExternalLink;
