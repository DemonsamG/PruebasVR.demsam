/**
 * ============================================================================
 * 🎬 EPISODIO: Píldora de Ayuda para Pointer Lock (PointerLockHint.jsx)
 * ============================================================================
 *
 * ¡Hola! En este episodio vamos a ver cómo guiamos a los visitantes que
 * exploran **BiblioVR (Museo Virtual Wixárika)** desde una computadora con
 * mouse (la llamada "Experiencia 2D").
 *
 * 📌 ¿Qué hace este archivo y por qué existe?
 * En la Experiencia 2D de escritorio, la cámara funciona como en un videojuego
 * en primera persona usando la **Pointer Lock API** del navegador: cuando el
 * usuario hace clic en la escena 3D, el puntero del mouse se oculta ("se
 * captura") para que pueda girar la cámara libremente 360° sin chocar con los
 * bordes del monitor.
 * Para un visitante de biblioteca (especialmente adultos mayores o personas que
 * no juegan videojuegos), que el cursor desaparezca de repente puede confundir.
 * Este componente muestra una pequeña píldora flotante en la parte inferior:
 * - Si el cursor está libre: le indica que haga clic en el fondo para explorar.
 * - Cuando acaba de capturar el cursor: le recuerda durante 3.5 segundos que
 *   puede pulsar cualquier tecla para volver a ver el cursor, y luego se oculta
 *   para no estorbar la vista del museo.
 * - En celulares o tabletas (sin mouse): no se muestra nunca.
 *
 * 🧠 Conceptos clave que aprendes aquí:
 * - **Pointer Lock API (`document.pointerLockElement` y evento `pointerlockchange`)**:
 *   cómo saber en JavaScript si el navegador tiene capturado el mouse o no.
 * - **Media Query `(pointer: fine)`**: cómo distinguir una PC con mouse/trackpad
 *   preciso frente a una pantalla táctil.
 * - **Temporizadores (`setTimeout` y `clearTimeout`) dentro de `useEffect`**:
 *   cómo mostrar un aviso temporal de 3.5 segundos y cancelar el temporizador
 *   si el estado cambia antes o si el componente se desmonta.
 * - **Estilos en línea con CSS moderno**: `env(safe-area-inset-bottom)` y
 *   `backdropFilter: 'blur(6px)'` para un acabado tipo cristal translúcido.
 * - **Fragmentos de React (`<>...</>`)**: agrupar texto y etiquetas `<b>` sin
 *   agregar nodos innecesarios al DOM.
 *
 * 🔗 ¿Cómo se conecta con el resto del proyecto?
 * - Se renderiza desde `src/App.jsx` únicamente cuando estamos en modo 2D y ya
 *   se cerró el tutorial inicial:
 *   `{experience !== null && !vrMode && !tutorialOpen && <PointerLockHint />}`.
 * - Complementa la interacción de cámara 2D (mouse pointer lock) configurada
 *   en la escena 3D y explicada previamente en `Tutorial2D.jsx`.
 * ============================================================================
 */

// Importamos React junto con los hooks `useState` (estado local) y `useEffect` (eventos del DOM).
import React, { useEffect, useState } from 'react';

// Función auxiliar que comprueba si el dispositivo principal tiene un puntero fino (mouse o trackpad).
// Protegemos con `typeof window !== 'undefined'` y `typeof window.matchMedia === 'function'`
// para que no falle en entornos de pruebas donde `matchMedia` podría no estar definido.
const hasFinePointer = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: fine)').matches;

// Función auxiliar que pregunta al navegador si actualmente algún elemento tiene "bloqueado"
// (capturado) el puntero del mouse.
// `document.pointerLockElement` es el elemento DOM que capturó el mouse, o `null` si está libre.
// `Boolean(...)` lo convierte limpiamente a `true` o `false`.
const isLocked = () => typeof document !== 'undefined' && Boolean(document.pointerLockElement);

/**
 * Aviso de la Experiencia 2D con mouse (estilo juego):
 * - Cursor libre: "Haz clic en el fondo para explorar".
 * - Cursor capturado: recuerda unos segundos que cualquier tecla lo libera.
 * No aparece en celulares/tabletas (sin mouse).
 */
// Definimos y exportamos el componente funcional `PointerLockHint`.
export function PointerLockHint() {
  // Estado 1: `locked` guarda si el mouse está capturado ahora mismo (`true`) o libre (`false`).
  // Se inicializa con `isLocked` al montar el componente.
  const [locked, setLocked] = useState(isLocked);

  // Estado 2: `showEscTip` controla si todavía debemos mostrar el recordatorio temporal
  // de "Pulsa cualquier tecla para mostrar el cursor" justo después de capturar el mouse.
  const [showEscTip, setShowEscTip] = useState(false);

  // Estado 3: `finePointer` detecta una sola vez al inicio si el usuario tiene mouse.
  // No necesitamos su función `set...` porque no cambia durante la sesión, así que solo
  // tomamos el primer elemento del arreglo devuelto por `useState`.
  const [finePointer] = useState(hasFinePointer);

  // Efecto para suscribirnos al evento nativo `pointerlockchange` del documento.
  // Este evento se dispara automáticamente cada vez que el usuario entra o sale del Pointer Lock.
  useEffect(() => {
    // Variable local para guardar el ID del temporizador (`setTimeout`) y poder cancelarlo
    // si el usuario entra y sale rápido del Pointer Lock.
    let timer = null;

    // Función que se ejecuta cada vez que cambia el estado de captura del mouse:
    const onChange = () => {
      // Consultamos si el cursor quedó capturado (`true`) o liberado (`false`).
      const now = isLocked();
      // Actualizamos el estado `locked` para que React vuelva a renderizar si cambió.
      setLocked(now);
      // Cancelamos cualquier temporizador anterior pendiente para evitar que apague el aviso antes de tiempo.
      clearTimeout(timer);
      // Si acaba de capturarse (`now === true`), mostramos el consejo; si se liberó, lo apagamos.
      setShowEscTip(now);
      // Si el cursor está capturado, programamos que el consejo desaparezca solo a los 3500 ms (3.5 segundos)
      // para dejar la vista del museo completamente limpia.
      if (now) timer = setTimeout(() => setShowEscTip(false), 3500);
    };

    // Registramos el listener en `document`.
    document.addEventListener('pointerlockchange', onChange);

    // Función de limpieza al desmontar el componente: cancelamos el temporizador activo
    // y quitamos el listener para no dejar procesos colgados en memoria.
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerlockchange', onChange);
    };
  }, []);

  // Regla de visibilidad (retorno temprano):
  // No renderizamos nada (`return null`) en cualquiera de estos dos casos:
  // 1) `!finePointer`: el dispositivo no tiene mouse (es celular o tableta táctil).
  // 2) `locked && !showEscTip`: el cursor ya está capturado Y ya pasaron los 3.5 segundos del aviso.
  if (!finePointer || (locked && !showEscTip)) return null;

  // Renderizamos la píldora informativa flotante en la parte inferior central de la pantalla.
  return (
    // Contenedor estilo "píldora" (pill badge):
    // - `aria-live="polite"`: permite que lectores de pantalla anuncien cambios en el mensaje.
    // - `style={{ ... }}`: objeto de estilos CSS en línea (en React los nombres van en camelCase):
    //   * `position: 'fixed'` + `left: '50%'` + `transform: 'translateX(-50%)'`: centrado horizontal exacto.
    //   * `bottom: 'max(28px, env(safe-area-inset-bottom))'`: deja al menos 28px abajo o respeta la barra segura del sistema.
    //   * `zIndex: 900`: encima de la escena 3D pero debajo de modales críticos como el tutorial o la carga.
    //   * `pointerEvents: 'none'`: ¡MUY IMPORTANTE! Hace que los clics "atraviesen" este aviso,
    //     de modo que nunca bloquee hacer clic en el lienzo 3D de atrás.
    //   * `background` azul marino translúcido + `border` dorado + `backdropFilter: 'blur(6px)'`:
    //     efecto "glassmorphism" acorde a la identidad visual de BiblioVR.
    //   * `whiteSpace: 'nowrap'`, `maxWidth`, `overflow: 'hidden'`, `textOverflow: 'ellipsis'`:
    //     mantiene el texto en una sola línea limpia sin desbordar pantallas angostas.
    <div
      aria-live="polite"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 'max(28px, env(safe-area-inset-bottom))',
        transform: 'translateX(-50%)',
        zIndex: 900,
        pointerEvents: 'none',
        padding: '10px 18px',
        borderRadius: '24px',
        background: 'rgba(11, 26, 48, 0.82)',
        border: '1px solid rgba(229, 160, 13, 0.7)',
        color: '#f8fafc',
        fontSize: '14px',
        fontWeight: 600,
        letterSpacing: '0.2px',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.4)',
        backdropFilter: 'blur(6px)',
        whiteSpace: 'nowrap',
        maxWidth: 'calc(100vw - 32px)',
        overflow: 'hidden',
        textOverflow: 'ellipsis'
      }}
    >
      {/* Renderizado condicional del texto según si el cursor está capturado (`locked`) o libre:
          Resaltamos las acciones clave ("cualquier tecla" o "clic") en dorado `#E5A00D` usando `<b>`. */}
      {locked ? (
        <>Pulsa <b style={{ color: '#E5A00D' }}>cualquier tecla</b> para mostrar el cursor</>
      ) : (
        <>Haz <b style={{ color: '#E5A00D' }}>clic</b> en el fondo para explorar · mueve el mouse para mirar</>
      )}
    </div>
  );
}

// Exportación por defecto para poder importarlo de ambas formas (default o nombrada).
export default PointerLockHint;
