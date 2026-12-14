/**
 * ============================================================================
 * 🎬 EPISODIO TUTORIAL: Probando Resaltado 3D, Gaze Fuse en 2D y Créditos del Equipo
 * Archivo: src/components/HoverOutline.test.js
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos a este episodio! En un museo interactivo 3D hay varios
 * detalles que marcan la diferencia entre una experiencia confusa y una
 * intuitiva para visitantes de biblioteca:
 * 1. Cuando apuntas a un cuadro del archivo `.glb`, debe aparecer un marco azul
 *    plano justo delante del cuadro (rodeando todo el cuadro y no solo una pieza
 *    interna), mientras que los menús flotantes no deben enmarcarse.
 * 2. En la Experiencia 2D (mouse/computadora), simplemente mirar un objeto NO
 *    debe abrirlo automáticamente (a diferencia del modo VR con Gaze Fuse); solo
 *    debe resaltar el enfoque y esperar a que el visitante haga clic.
 * 3. En la sección "Acerca de", los créditos de los desarrolladores deben mostrar
 *    nombre, correo y usuario de GitHub, NUNCA datos sensibles como teléfonos.
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE EN BIBLIOVR?
 * Reúne tres suites de pruebas unitarias con Vitest que protegen estos tres
 * comportamientos clave usando objetos reales de Three.js (`Group`, `Mesh`,
 * `Box3`, `Vector3`) sin necesidad de levantar un navegador ni un `<canvas>`.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * - Construcción de jerarquías de escena de Three.js (`THREE.Group`, `THREE.Mesh`,
 *   `.add()`) dentro de un test unitario para probar recorrido padre-hijo.
 * - Uso de cajas envolventes (`THREE.Box3`) y vectores 3D (`THREE.Vector3`) para
 *   verificar geometría generada por código (`frontRectangle`).
 * - Cómo probar una máquina de estados basada en tiempo (`GazeFuseController`)
 *   inyectando `delta = 0` en un bucle de 500 frames sin esperar tiempo real.
 * - Validación de estructura de datos y privacidad (asegurar con `.not.toHaveProperty`
 *   que nadie agregue por accidente un campo `phone` a los créditos públicos).
 * - Expresiones regulares con `.toMatch(/^[A-Za-z0-9-]+$/)` para validar formatos.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Prueba `src/components/HoverOutline.jsx` (el contorno azul al apuntar obras).
 * - Prueba `src/services/gazeFuseService.js` (el temporizador de selección por mirada).
 * - Prueba `src/components/wixarika/developersData.js` (los datos de "Acerca de").
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. IMPORTACIONES Y UTILIDADES DE APOYO
// ----------------------------------------------------------------------------

// Primitivas básicas de Vitest para organizar (`describe`), declarar (`it`) y
// verificar (`expect`) cada prueba unitaria.
import { describe, it, expect } from 'vitest';

// Importamos Three.js para crear grupos, mallas, cajas 3D y vectores reales en memoria
// (Three.js funciona perfecto en Node/Vitest para cálculos matemáticos sin GPU).
import * as THREE from 'three';

// Importamos las funciones puras del sistema de contorno 3D desde `HoverOutline.jsx`:
// - `frontRectangle`: calcula los 5 vértices `[x, y, z]` de un marco plano frente a la cámara.
// - `setOutlineRoot`: registra a qué objeto raíz pertenece una malla del modelo GLB.
// - `findOutlineRoot`: sube por la jerarquía desde cualquier malla tocada hasta hallar esa raíz.
import { frontRectangle, findOutlineRoot, setOutlineRoot } from './HoverOutline.jsx';

// Función auxiliar pequeña: `frontRectangle` devuelve un arreglo de tuplas `[x, y, z]`;
// `boxPts` convierte cada tupla en una instancia `THREE.Vector3` usando el operador
// spread (`...a`) para poder usar métodos útiles como `.equals()`, `.x`, `.y`, `.z`.
const boxPts = (arr) => arr.map((a) => new THREE.Vector3(...a));

// Importamos la lista oficial de desarrolladores mostrada en la sección "Acerca de".
import { DEVELOPERS } from './wixarika/developersData.js';

// Importamos el controlador de "Gaze Fuse" (selección por mirada sostenida en VR).
import { GazeFuseController } from '../services/gazeFuseService.js';

// ----------------------------------------------------------------------------
// 2. SUITE 1: CONTORNO DE RESALTADO DE OBJETOS DEL GLB
// ----------------------------------------------------------------------------

describe('Contorno de resaltado de objetos del GLB', () => {
  // --------------------------------------------------------------------------
  // PRUEBA 1.1: Búsqueda ascendente en la jerarquía 3D
  // --------------------------------------------------------------------------
  // Un cuadro dentro del archivo GLB suele ser un `Group` con varias sub-mallas
  // anidadas (marco, lienzo, adornos). Si el rayo del usuario golpea un detalle
  // hijo profundo, debemos poder subir por `.parent` y encontrar todo el cuadro.
  it('encuentra el objeto completo (cuadro) desde cualquier malla hija', () => {
    // Creamos el grupo raíz que representa la estación/cuadro completo.
    const station = new THREE.Group();
    // Creamos una malla principal (el lienzo) y una sub-malla hija (un detalle).
    const lienzo = new THREE.Mesh();
    const detalle = new THREE.Mesh();
    // Armamos el árbol 3D: `station` -> `lienzo` -> `detalle`.
    station.add(lienzo);
    lienzo.add(detalle);
    // Registramos que la malla `lienzo` pertenece al objeto resaltable `station`.
    setOutlineRoot(lienzo, station);
    // Al consultar directamente desde `lienzo`, debe devolver `station`.
    expect(findOutlineRoot(lienzo)).toBe(station);
    // Al consultar desde `detalle` (hijo de `lienzo`), debe subir por los padres y
    // encontrar también `station`, evitando resaltar solo un pedacito del cuadro.
    expect(findOutlineRoot(detalle)).toBe(station);
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1.2: Los objetos no registrados (como menús flotantes) no se resaltan
  // --------------------------------------------------------------------------
  it('los menús flotantes (sin raíz registrada) no se resaltan', () => {
    // Una malla recién creada que nunca pasó por `setOutlineRoot` debe devolver `null`.
    expect(findOutlineRoot(new THREE.Mesh())).toBeNull();
    // Si no estamos apuntando a nada (`null`), también debe responder `null` sin lanzar error.
    expect(findOutlineRoot(null)).toBeNull();
  });

  // --------------------------------------------------------------------------
  // PRUEBA 1.3: Geometría exacta del rectángulo frontal plano
  // --------------------------------------------------------------------------
  // Queremos un rectángulo plano de 4 esquinas (5 puntos para cerrar el trazo),
  // flotando ligeramente delante de la cara del cuadro que mira al visitante,
  // con un margen extra (`PADDING = 0.03 m` por lado, o sea `+0.06 m` totales).
  it('dibuja un rectángulo plano (no una caja) frente al visitante', () => {
    // Cuadro en el muro norte (-Z): 1.2 m de ancho, 0.8 m de alto, 5 cm de grosor
    // Definimos su caja envolvente `Box3` con esquina mínima `(-0.6, 1.6, -7.05)` y
    // máxima `(0.6, 2.4, -7.0)`: ancho = 1.2 m, alto = 0.8 m, cara frontal en `z = -7.0`.
    const box = new THREE.Box3(new THREE.Vector3(-0.6, 1.6, -7.05), new THREE.Vector3(0.6, 2.4, -7.0));
    // Calculamos el rectángulo visto desde un visitante parado en `(0, 1.6, 0)` (origen, a 1.6 m de ojos).
    const pts = boxPts(frontRectangle(box, new THREE.Vector3(0, 1.6, 0)));
    // Un rectángulo cerrado necesita 5 puntos: esquina 0 -> 1 -> 2 -> 3 -> regreso a esquina 0.
    expect(pts).toHaveLength(5); // 4 esquinas + cierre
    // Confirmamos que el último punto (`pts[4]`) es exactamente igual al primero (`pts[0]`).
    expect(pts[0].equals(pts[4])).toBe(true);
    // Todas las esquinas en el mismo plano, delante de la cara frontal del cuadro
    // La cara frontal está en `z = -7.0` y el marco se adelanta `0.015 m` hacia el visitante (`+Z`),
    // quedando plano en `z = -6.985` para evitar "z-fighting" (parpadeo con la pintura).
    pts.forEach((p) => expect(p.z).toBeCloseTo(-6.985, 6));
    // Extraemos todas las coordenadas X y todas las coordenadas Y para medir ancho y alto del marco.
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    // El ancho total del marco debe ser el ancho del cuadro (1.2 m) + 3 cm de margen a cada lado (+0.06 m).
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(1.2 + 0.06, 6);
    // El alto total del marco debe ser el alto del cuadro (0.8 m) + 3 cm arriba y abajo (+0.06 m).
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(0.8 + 0.06, 6);
  });
});

// ----------------------------------------------------------------------------
// 3. SUITE 2: COMPORTAMIENTO DE GAZE FUSE EN LA EXPERIENCIA 2D
// ----------------------------------------------------------------------------

describe('Gaze Fuse desactivado en la Experiencia 2D', () => {
  // En VR sin controles, mantener la mirada ~1.5 s dispara la selección ("Gaze Fuse").
  // En la Experiencia 2D pasamos `delta = 0` a `ctrl.update(target, 0)`: así el
  // sistema detecta que empezaste a apuntar al objeto (para iluminarlo), pero el
  // temporizador jamás avanza y solo el clic explícito lo abre.
  it('con delta 0 (modo 2D) mirar un objeto nunca lo selecciona, pero sí detecta el enfoque', () => {
    // Contadores locales para registrar cuántas veces se dispara la selección y el enfoque.
    let triggered = 0;
    let hovered = 0;
    // Instanciamos el controlador pasándole callbacks que incrementan nuestros contadores.
    const ctrl = new GazeFuseController({ onTrigger: () => triggered++, onHoverStart: () => hovered++ });
    // Objeto ficticio que representa cualquier obra o botón apuntado por el raycaster.
    const target = {};
    // Simulamos 500 fotogramas seguidos mirando al mismo objeto con `delta = 0` (modo 2D).
    for (let i = 0; i < 500; i++) ctrl.update(target, 0);
    // Tras 500 frames mirando, la selección automática debe seguir en 0.
    expect(triggered).toBe(0);
    // Pero `onHoverStart` sí debió dispararse exactamente 1 vez al entrar la mirada al objeto.
    expect(hovered).toBe(1);
    // Ahora simulamos que el visitante hace clic (`triggerImmediate`): debe retornar `true`...
    expect(ctrl.triggerImmediate(target)).toBe(true); // el clic sí selecciona
    // ...y haber invocado el callback `onTrigger` exactamente 1 vez.
    expect(triggered).toBe(1);
  });
});

// ----------------------------------------------------------------------------
// 4. SUITE 3: CRÉDITOS DE DESARROLLADORES Y PROTECCIÓN DE PRIVACIDAD
// ----------------------------------------------------------------------------

describe('Acerca de · Desarrolladores', () => {
  // Validamos la lista de integrantes del equipo y aplicamos la regla de privacidad
  // del proyecto: nunca guardar teléfonos ni datos personales sensibles en el código.
  it('4 integrantes con nombre, correo y cuenta de GitHub (sin teléfono)', () => {
    // Deben existir exactamente los 4 integrantes del equipo.
    expect(DEVELOPERS).toHaveLength(4);
    // Comprobamos que los nombres completos coincidan exactamente en orden y ortografía.
    expect(DEVELOPERS.map((d) => d.name)).toEqual([
      'Eddie David Altamirano Plantillas',
      'Luis Carlos Durán Ocampo',
      'Samir Adrián Cárdenas Gámez',
      'Ulises Alejandro Bautista Meza'
    ]);
    // Recorremos cada integrante para verificar sus campos obligatorios y prohibidos.
    DEVELOPERS.forEach((d) => {
      // Debe tener propiedad `name`.
      expect(d).toHaveProperty('name');
      // Debe tener propiedad `email`.
      expect(d).toHaveProperty('email');
      // Su handle de GitHub debe contener únicamente letras ASCII, dígitos o guiones (sin URL ni espacios).
      expect(d.github).toMatch(/^[A-Za-z0-9-]+$/);
      // Regla de privacidad estricta: ningún integrante debe tener campo `phone`.
      expect(d).not.toHaveProperty('phone');
    });
  });
});
