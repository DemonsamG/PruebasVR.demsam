/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Conectando Three.js con Realidad Virtual Nativa (WebXR)
 * Archivo: src/components/WebXRManager.jsx
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! Hoy vamos a ver cómo encender el motor
 * de Realidad Virtual nativa del navegador (estándar WebXR) dentro de una
 * aplicación hecha con React Three Fiber y Three.js.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * - Activa el subsistema WebXR del renderizador WebGL (`gl.xr.enabled = true`),
 *   indispensable para que teléfonos Android con Chrome o visores como Meta Quest
 *   puedan entrar en una sesión inmersiva de Realidad Virtual.
 * - Crea el botón oficial `VRButton` de Three.js, pero lo esconde dentro de un
 *   contenedor oculto (`display: none`). ¿Por qué? Porque BiblioVR tiene su propia
 *   pantalla de inicio amigable para visitantes de biblioteca (incluidos adultos
 *   mayores), con textos grandes en español. Aun oculto, podemos "hacerle clic"
 *   por código cuando el usuario presiona nuestra tarjeta "Experiencia VR".
 * - Escucha cuándo empieza y cuándo termina la sesión VR para avisar a React y
 *   mejorar al máximo la nitidez de la imagen y los textos 3D dentro del visor.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. `useThree()` de `@react-three/fiber`: cómo acceder al objeto interno `gl`
 *    (la instancia de `THREE.WebGLRenderer`) desde cualquier componente React.
 * 2. `useEffect()` con función de limpieza (`return () => ...`): el patrón de oro
 *    en React para registrar eventos y elementos del DOM al montar y limpiarlos
 *    al desmontar sin dejar fugas de memoria.
 * 3. Patrón de referencia imperativa (`onTriggerRef`): cómo exponer una acción
 *    (disparar el clic del botón nativo WebXR) hacia un componente padre o hermano.
 * 4. Optimización visual en WebXR: `setFramebufferScaleFactor(1.5)` (supersampling)
 *    y `setFoveation(0)` (desactivar desenfoque periférico para textos nítidos).
 * 5. Componentes "lógicos" o "headless" en React (`return null`): componentes que
 *    no dibujan nada en pantalla ni en el mundo 3D, solo coordinan comportamiento.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Se monta dentro de `src/components/MuseumScene.jsx` (y también en el prototipo
 *   `src/components/Scene.jsx`) y se re-exporta desde `src/components/index.js`.
 * - Recibe `onSessionChange` para sincronizar el estado VR de la aplicación y
 *   `onTriggerRef` para que el botón de la interfaz lance la sesión WebXR nativa.
 * - Cuando el dispositivo NO soporta WebXR (por ejemplo, iPhone con Safari), el
 *   proyecto usa en su lugar el plan B: `VRDeviceOrientation.jsx` + `StereoVRManager.jsx`.
 * ============================================================================
 */

// Importamos `useEffect` desde React: es el hook que ejecuta efectos secundarios
// (como configurar el renderizador WebGL, manipular el DOM o suscribirse a eventos)
// después de que el componente se monta en pantalla.
import { useEffect } from 'react';

// Importamos `useThree` desde React Three Fiber: nos da acceso al estado interno
// de la escena 3D (la cámara, la escena y `gl`, que es el renderizador WebGL de Three.js).
import { useThree } from '@react-three/fiber';

// Importamos `VRButton` desde los módulos oficiales de utilidades de Three.js.
// `VRButton` encapsula toda la negociación compleja con la API `navigator.xr` del
// navegador para solicitar, iniciar y cerrar sesiones `immersive-vr`.
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';

// Declaramos y exportamos el componente funcional `WebXRManager`.
// Recibe dos props desestructuradas:
// - `onSessionChange`: callback opcional que avisa al padre (`true` al entrar a VR, `false` al salir).
// - `onTriggerRef`: objeto `ref` opcional donde guardaremos una función para iniciar VR bajo demanda.
export function WebXRManager({ onSessionChange, onTriggerRef }) {
  // Extraemos `gl` (el `THREE.WebGLRenderer`) del contexto de React Three Fiber.
  // Todo lo relacionado con WebXR vive en la propiedad `gl.xr`.
  const { gl } = useThree();

  // Usamos `useEffect` para inicializar WebXR una sola vez cuando el componente se monta
  // (o si llegaran a cambiar `gl`, `onSessionChange` o `onTriggerRef`).
  useEffect(() => {
    // 1. Habilitar el motor WebXR en Three.js.
    // Sin esta línea en `true`, Three.js ignora por completo los visores VR y no
    // usa el bucle de animación sincronizado con la tasa de refresco del visor.
    gl.xr.enabled = true;

    // 2. Crear el botón nativo de WebXR pero SIN mostrarlo: la compatibilidad se comunica en la
    //    pantalla de inicio (tarjeta "Experiencia VR" opaca con aviso). Three.js reescribe
    //    style.display del botón, por eso se aloja dentro de un contenedor oculto; click()
    //    programático sigue funcionando para iniciar la sesión inmersiva.
    // Llamamos a la fábrica de Three.js, que nos devuelve un elemento HTML (<button> o <a>).
    const button = VRButton.createButton(gl);
    // Creamos un `<div>` envoltorio propio para poder esconder el botón de forma definitiva.
    const hiddenHost = document.createElement('div');
    // Marcamos el contenedor como oculto para lectores de pantalla (buena práctica de accesibilidad).
    hiddenHost.setAttribute('aria-hidden', 'true');
    // Añadimos un atributo `data-webxr-hidden-button="true"` para identificarlo fácilmente al inspeccionar el DOM.
    hiddenHost.dataset.webxrHiddenButton = 'true';
    // Ocultamos visualmente el contenedor padre: así, aunque Three.js cambie `button.style.display`,
    // el botón nunca aparecerá flotando sobre nuestra interfaz.
    hiddenHost.style.display = 'none';
    // Metemos el botón nativo de Three.js dentro de nuestro contenedor oculto.
    hiddenHost.appendChild(button);
    // Insertamos el contenedor en el `<body>` del documento HTML para que el botón exista en el DOM.
    document.body.appendChild(hiddenHost);

    // 3. Vincular ref para que cualquier otro boton pueda disparar el clic nativo.
    // Si el componente padre nos pasó un `ref` (`onTriggerRef`), guardamos en `.current`
    // una función que simula un clic en el botón oculto de WebXR.
    if (onTriggerRef) {
      onTriggerRef.current = () => {
        // Disparar `.click()` ejecuta el handler interno de `VRButton`, iniciando (o cerrando)
        // la sesión WebXR oficial usando el gesto del usuario.
        button.click();
      };
    }

    // 4. Escuchar eventos de inicio y fin de sesion VR.
    // Definimos el manejador `onStart` que se ejecutará en cuanto el visor confirme el inicio de la sesión.
    const onStart = () => {
      // Registro informativo en consola para facilitar depuración en desarrollo o con dispositivos conectados.
      console.log('Sesion WebXR iniciada');

      // Maximizar nitidez: factor de escala 1.5 en el framebuffer WebXR (supersampling).
      // Verificamos primero con `typeof ... === 'function'` porque no todas las versiones o
      // implementaciones del navegador exponen este método.
      if (typeof gl.xr.setFramebufferScaleFactor === 'function') {
        gl.xr.setFramebufferScaleFactor(1.5);
      }

      // Eliminar foveación periférica para evitar textos borrosos.
      // La foveación reduce la resolución en los bordes del visor para ahorrar GPU,
      // pero en un museo lleno de fichas de lectura hace que las letras se vean borrosas;
      // ponerla en `0` mantiene todo el campo de visión igual de nítido.
      if (typeof gl.xr.setFoveation === 'function') {
        gl.xr.setFoveation(0);
      }

      // Si el padre proporcionó `onSessionChange`, le avisamos que ya estamos dentro de VR (`true`).
      if (onSessionChange) onSessionChange(true);
    };

    // Definimos el manejador `onEnd` para cuando el usuario sale de la sesión VR
    // (por ejemplo, presionando atrás o cerrando la vista inmersiva).
    const onEnd = () => {
      // Registramos en consola que la sesión inmersiva terminó.
      console.log('Sesion WebXR finalizada');
      // Notificamos al componente padre que volvimos al modo normal (`false`).
      if (onSessionChange) onSessionChange(false);
    };

    // Registramos ambos listeners en el gestor XR de Three.js (`gl.xr`).
    gl.xr.addEventListener('sessionstart', onStart);
    gl.xr.addEventListener('sessionend', onEnd);

    // Función de limpieza (cleanup) de `useEffect`: React la ejecuta cuando el componente
    // se desmonta o antes de volver a correr el efecto si cambian las dependencias.
    return () => {
      // Quitamos los listeners para evitar ejecuciones duplicadas y fugas de memoria.
      gl.xr.removeEventListener('sessionstart', onStart);
      gl.xr.removeEventListener('sessionend', onEnd);
      // Eliminamos el `<div>` oculto (y con él, el botón de WebXR) del DOM.
      hiddenHost.remove();
    };
    // Arreglo de dependencias: el efecto se re-ejecuta solo si cambia alguna de estas referencias.
  }, [gl, onSessionChange, onTriggerRef]);

  // Devolvemos `null` porque este componente no renderiza elementos visibles en JSX ni mallas 3D:
  // su único trabajo es configurar y escuchar el ciclo de vida de WebXR.
  return null;
}
