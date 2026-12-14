/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Pruebas de WebXR y Sensores de Orientación
 * Archivo: src/services/webxrService.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola! En este episodio vamos a ver cómo probar código que depende del
 * hardware del navegador (como un visor Meta Quest o el giroscopio de un
 * celular) ¡sin necesidad de tener un visor conectado a tu computadora!
 *
 * 📌 ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * El Museo Virtual Wixárika se abre tanto en computadoras comunes (que NO
 * tienen soporte WebXR) como en visores VR y celulares con giroscopio.
 * `WebXRService` es el servicio que le pregunta al navegador si existe VR
 * inmersiva y gestiona los permisos del sensor de orientación.
 * Este archivo de pruebas simula distintos entornos de navegador para confirmar:
 *   1. Si el navegador NO tiene `navigator.xr`, responde `false` sin tronar.
 *   2. Si el navegador SÍ tiene `navigator.xr`, llama a
 *      `navigator.xr.isSessionSupported('immersive-vr')` y devuelve su respuesta.
 *   3. Si el navegador no exige permiso explícito para el giroscopio (todo lo
 *      que no sea iOS Safari 13+), concede el acceso automáticamente (`true`).
 *
 * 🧠 CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Mocking con `vi.fn()` en Vitest: cómo crear una función "espía/falsa" que
 *   finge responder una Promesa resuelta (`mockResolvedValue(true)`) y además
 *   recuerda con qué argumentos fue llamada (`.toHaveBeenCalledWith(...)`).
 * - Ciclo de vida `beforeEach` + `vi.restoreAllMocks()`: limpiar simulaciones
 *   antes de cada prueba para que un test nunca contamine al siguiente.
 * - Guardar y restaurar globales del navegador (`const originalXR = navigator.xr`):
 *   buena práctica esencial cuando modificamos objetos globales como `navigator`.
 * - `async / await`: probar métodos asíncronos que devuelven Promesas.
 *
 * 🔗 ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Valida directamente los métodos `checkVRSupport` y `requestOrientationPermission`
 *   de `src/services/webxrService.js`.
 * - Garantiza que los botones de entrada a modo VR y control por movimiento en
 *   BiblioVR no rompan la aplicación en navegadores de escritorio.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES: Vitest (con espías y hooks) y WebXRService
// ----------------------------------------------------------------------------

// Importamos las herramientas de Vitest:
// - `describe`, `it`, `expect`: estructura y verificaciones de prueba.
// - `vi`: objeto de utilidades de Vitest para crear mocks (`vi.fn`) y restaurarlos.
// - `beforeEach`: hook que se ejecuta automáticamente ANTES de cada `it(...)`.
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Importamos el servicio de Realidad Virtual y sensores que vamos a probar.
import { WebXRService } from './webxrService.js';

// ----------------------------------------------------------------------------
// 2. SUITE DE PRUEBAS: WebXRService
// ----------------------------------------------------------------------------

describe('WebXRService', () => {
  // Antes de correr cada caso de prueba, restauramos cualquier mock previo
  // para empezar siempre con un estado limpio e independiente.
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1: Navegador sin soporte WebXR (`navigator.xr` ausente)
  // --------------------------------------------------------------------------
  it('should return false when WebXR is not present in navigator', async () => {
    // Guardamos el valor original de `navigator.xr` para poder restaurarlo al final.
    const originalXR = navigator.xr;

    // Eliminamos temporalmente la propiedad `xr` para simular un navegador común
    // de escritorio o móvil que no tiene la API WebXR.
    delete navigator.xr;

    // Llamamos al método asíncrono y esperamos (`await`) su resultado booleano.
    const isSupported = await WebXRService.checkVRSupport();

    // Debe devolver `false` limpiamente, sin lanzar ningún error.
    expect(isSupported).toBe(false);

    // Restauramos `navigator.xr` para no afectar a otras pruebas que corran después.
    navigator.xr = originalXR;
  });

  // --------------------------------------------------------------------------
  // PRUEBA 2: Navegador con WebXR disponible (`navigator.xr.isSessionSupported`)
  // --------------------------------------------------------------------------
  it('should query navigator.xr.isSessionSupported if available', async () => {
    // Inyectamos un objeto `navigator.xr` simulado (mock).
    // `vi.fn().mockResolvedValue(true)` crea una función falsa que devuelve
    // `Promise.resolve(true)` y registra cuántas veces y con qué parámetros se llamó.
    navigator.xr = {
      isSessionSupported: vi.fn().mockResolvedValue(true)
    };

    // Ejecutamos la verificación de soporte VR.
    const isSupported = await WebXRService.checkVRSupport();

    // Comprobamos que devolvió `true` (el valor que simulamos arriba).
    expect(isSupported).toBe(true);

    // Comprobamos además que el servicio preguntó específicamente por el modo
    // `'immersive-vr'` (y no por otro modo como `'inline'` o `'immersive-ar'`).
    expect(navigator.xr.isSessionSupported).toHaveBeenCalledWith('immersive-vr');
  });

  // --------------------------------------------------------------------------
  // PRUEBA 3: Permiso de giroscopio en dispositivos que no lo piden (no-iOS)
  // --------------------------------------------------------------------------
  it('should grant orientation permission automatically if DeviceOrientationEvent does not require permission', async () => {
    // En el entorno de pruebas (jsdom / navegadores estándar distintos a iOS Safari),
    // `DeviceOrientationEvent.requestPermission` no existe, por lo que no hace falta
    // mostrar un cuadro de diálogo y el servicio debe otorgar permiso directo (`true`).
    const granted = await WebXRService.requestOrientationPermission();

    // Confirmamos que se concedió el permiso automáticamente.
    expect(granted).toBe(true);
  });
});
