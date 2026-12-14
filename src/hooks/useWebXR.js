/* ============================================================================
 * 🎬 EPISODIO: Cómo crear un Custom Hook en React para detectar Realidad Virtual
 * Archivo: src/hooks/useWebXR.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este archivo vamos a ver uno de los patrones más elegantes y
 * comunes en React: un "Custom Hook" (hook personalizado) que encapsula una
 * consulta asíncrona al navegador y nos devuelve un estado limpio listo para
 * usar en la interfaz.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Antes de ofrecer un botón para entrar a Realidad Virtual nativa, la app
 * necesita preguntarle al navegador si el dispositivo actual realmente soporta
 * sesiones WebXR (por ejemplo, lentes Meta Quest, Pico o un navegador con
 * soporte XR). Este hook se encarga de lanzar esa comprobación apenas se monta
 * el componente y avisarle cuándo terminó y cuál fue el resultado.
 *
 * ¿QUÉ CONCEPTOS CLAVE SE APRENDEN AQUÍ?
 * - Custom Hooks en React: funciones que empiezan con `use...` y combinan
 *   hooks integrados (`useState`, `useEffect`) para reutilizar lógica.
 * - `useState`: memoria interna de un componente que, al cambiar, vuelve a
 *   dibujar la interfaz automáticamente.
 * - `useEffect` con arreglo de dependencias vacío `[]`: código que corre una
 *   sola vez cuando el componente aparece en pantalla ("al montarse").
 * - Patrón de limpieza con bandera `mounted`: truco clásico para evitar
 *   actualizar el estado de un componente que ya se cerró antes de que
 *   terminara una Promesa (`.then(...)`).
 * - WebXR: estándar web oficial para experiencias de Realidad Virtual y
 *   Realidad Aumentada directamente desde el navegador.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Importa `WebXRService` desde `src/services/webxrService.js`, que es quien
 *   habla directamente con `navigator.xr`.
 * - Se re-exporta a través del archivo barril `src/hooks/index.js`.
 * - Complementa la detección más amplia de `src/utils/vrSupport.js` (que
 *   además detecta celulares con giroscopio tipo Cardboard / Homido Grab).
 * ============================================================================
 */

// Importamos dos hooks fundamentales de React:
// - `useState`: permite guardar valores que cambian con el tiempo (estado).
// - `useEffect`: permite ejecutar efectos secundarios (como consultar una API
//   asíncrona del navegador) después de que el componente se renderiza.
import { useState, useEffect } from 'react';

// Importamos nuestro servicio `WebXRService`, que encapsula el acceso técnico
// a la API `navigator.xr` del navegador para no mezclar detalles de bajo nivel
// directamente dentro del hook de React.
import { WebXRService } from '../services/webxrService.js';

/**
 * Hook personalizado (Custom Hook) para detectar si el dispositivo y navegador
 * actual soportan sesiones de Realidad Virtual mediante WebXR.
 *
 * Devuelve un objeto con dos propiedades:
 * - `isSupported` (boolean): `true` si hay soporte WebXR VR, `false` si no.
 * - `checking` (boolean): `true` mientras todavía estamos esperando la
 *   respuesta del navegador, y `false` en cuanto la comprobación termina.
 */
export function useWebXR() {
  // Estado 1: ¿El dispositivo soporta WebXR VR?
  // Empieza en `false` por precaución hasta que el navegador confirme lo contrario.
  const [isSupported, setIsSupported] = useState(false);

  // Estado 2: ¿Seguimos revisando si hay soporte?
  // Empieza en `true` porque la verificación es asíncrona y tarda unos milisegundos.
  const [checking, setChecking] = useState(true);

  // `useEffect` ejecuta esta función automáticamente cuando el componente que
  // usa `useWebXR()` se monta en pantalla. Como el segundo argumento es `[]`
  // (arreglo vacío), esta comprobación se ejecutará UNA sola vez.
  useEffect(() => {
    // Bandera de seguridad: recuerda si el componente sigue vivo en pantalla.
    // Si el usuario navega a otra vista antes de que responda la promesa,
    // no queremos intentar llamar a `setIsSupported` sobre un componente desmontado.
    let mounted = true;

    // Llamamos al método asíncrono `checkVRSupport()`, que devuelve una Promesa.
    // Cuando la promesa se resuelve, recibimos el booleano `supported` dentro de `.then(...)`.
    WebXRService.checkVRSupport().then((supported) => {
      // Solo actualizamos los estados de React si el componente sigue montado.
      if (mounted) {
        // Guardamos si el dispositivo soporta o no WebXR inmersivo.
        setIsSupported(supported);
        // Avisamos a la interfaz que la comprobación ya terminó.
        setChecking(false);
      }
    });

    // Función de limpieza ("cleanup function") de `useEffect`:
    // React la ejecuta automáticamente justo cuando el componente se desmonta.
    // Al poner `mounted = false`, evitamos actualizaciones de estado tardías.
    return () => {
      mounted = false;
    };
  }, []);

  // Devolvemos un objeto con ambos estados usando sintaxis abreviada de ES6
  // (equivale a `{ isSupported: isSupported, checking: checking }`).
  return { isSupported, checking };
}

// También exportamos el hook como exportación por defecto (`export default`),
// permitiendo importarlo tanto con llaves `{ useWebXR }` como sin llaves `useWebXR`.
export default useWebXR;
