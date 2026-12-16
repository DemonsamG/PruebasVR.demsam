/*
 * ============================================================================
 * EPISODIO: ORNAMENTOS CULTURALES WIXÁRIKA EN 3D (TsikuriDiamond.jsx)
 * ============================================================================
 * ¡Hola! En este episodio de código vamos a construir dos componentes 3D
 * puramente geométricos inspirados en el arte tradicional Wixárika (Huichol):
 *
 * 1. `TsikuriDiamond`: representa el "Tsikuri" u "Ojo de Dios", un símbolo
 *    sagrado en forma de rombo concéntrico de colores vibrantes que simboliza
 *    los 4 puntos cardinales, el centro espiritual de Wirikuta y la visión
 *    cósmica. Lo usamos como detalle ornamental en botones y encabezados 3D.
 * 2. `ChaquiraBorder`: dibuja un borde perimetral hecho de pequeñas cuentas
 *    romboidales de colores alternados, evocando el arte con chaquira Wixárika.
 *
 * ¿POR QUÉ EXISTE ESTE ARCHIVO EN BIBLIOVR?
 * En lugar de cargar imágenes pesadas o modelos 3D complejos para cada adorno,
 * construimos estas figuras con planos ligeros (`planeGeometry`) rotados 45°
 * (`Math.PI / 4`). Eso da una identidad visual cultural única al museo con un
 * costo gráfico mínimo en teléfonos y visores VR.
 *
 * CONCEPTOS CLAVE QUE VAS A APRENDER AQUÍ:
 * - Radianes en Three.js: por qué un giro de 45 grados se escribe `Math.PI / 4`
 *   (ya que `Math.PI` equivale a 180°).
 * - Capas en el eje Z (evitar Z-fighting): cómo apilar 5 rombos separados por
 *   1 milímetro (`0`, `0.001`, `0.002`, `0.003`, `0.004`) para que cada capa
 *   se dibuje nítidamente encima de la anterior sin parpadear.
 * - `useMemo` para generación procedural: cómo calcular una sola vez las
 *   coordenadas `[x, y, z]` y colores de todas las cuentas alrededor de un
 *   rectángulo usando bucles `for` y el operador módulo (`%`).
 * - Renderizado de listas en React Three Fiber (`beads.map(...)`).
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Es importado por componentes de interfaz 3D como `WixarikaVRButton.jsx` y
 *   paneles ceremoniales del museo para decorar esquinas y marcos.
 * ============================================================================
 */

// Importamos React y `useMemo` (que usaremos en `ChaquiraBorder` para memorizar
// el arreglo de posiciones de cuentas alrededor del rectángulo).
import React, { useMemo } from 'react';
// Importamos Three.js para acceder a `THREE.DoubleSide`, haciendo que los rombos
// sean visibles tanto de frente como si la cámara los ve ligeramente de costado/atrás.
import * as THREE from 'three';

/**
 * TsikuriDiamond - Motivo sagrado del "Ojo de Dios" Wixárika en 3D
 * Representa los 4 puntos cardinales, el centro espiritual de Wirikuta y la visión cósmica.
 * Construido con anillos romboidales concéntricos de alto contraste.
 */
// Componente funcional que dibuja un Ojo de Dios 3D compuesto por 5 cuadrados rotados 45°.
// Props con valores por defecto:
// - `size`: tamaño en metros del rombo exterior más grande (0.08 m = 8 cm).
// - `position`: coordenadas locales `[x, y, z]` donde se coloca el rombo.
// - `rotation`: rotación adicional `[rotX, rotY, rotZ]` en radianes para todo el grupo.
// - `colors`: arreglo de 4 colores hexadecimales para las 4 capas externas del rombo.
// - `centerColor`: color oscuro del centro ("pupila") del Ojo de Dios.
export function TsikuriDiamond({
  size = 0.08,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  colors = ['#f59e0b', '#ef4444', '#38bdf8', '#ffffff'],
  centerColor = '#070a14'
}) {
  // En Three.js los ángulos siempre se miden en RADIANES (no en grados).
  // Como `Math.PI` radianes = 180°, dividir entre 4 nos da exactamente 45°.
  // Al rotar un cuadrado 45° sobre el eje Z, ¡obtenemos un rombo perfecto!
  const diamondRot = Math.PI / 4; // Rotado 45 grados para formar el rombo sagrado

  return (
    // Agrupamos las 5 capas en un `<group>` para moverlas o rotarlas juntas como una sola pieza.
    <group position={position} rotation={rotation}>
      {/* Capa 1 exterior: Rombo dorado / ámbar (100% del tamaño `size`, en `z = 0`).
          `colors[0] || '#f59e0b'` usa un color de respaldo si alguien pasa un arreglo incompleto */}
      <mesh rotation={[0, 0, diamondRot]} position={[0, 0, 0]}>
        <planeGeometry args={[size, size]} />
        <meshBasicMaterial color={colors[0] || '#f59e0b'} side={THREE.DoubleSide} />
      </mesh>

      {/* Capa 2: Rombo coral ceremonial (76% del tamaño, 1 milímetro más adelante en `z = 0.001`) */}
      <mesh rotation={[0, 0, diamondRot]} position={[0, 0, 0.001]}>
        <planeGeometry args={[size * 0.76, size * 0.76]} />
        <meshBasicMaterial color={colors[1] || '#ef4444'} side={THREE.DoubleSide} />
      </mesh>

      {/* Capa 3: Rombo turquesa cielo (52% del tamaño, en `z = 0.002`) */}
      <mesh rotation={[0, 0, diamondRot]} position={[0, 0, 0.002]}>
        <planeGeometry args={[size * 0.52, size * 0.52]} />
        <meshBasicMaterial color={colors[2] || '#38bdf8'} side={THREE.DoubleSide} />
      </mesh>

      {/* Capa 4: Ojo central blanco (30% del tamaño, en `z = 0.003`) */}
      <mesh rotation={[0, 0, diamondRot]} position={[0, 0, 0.003]}>
        <planeGeometry args={[size * 0.3, size * 0.3]} />
        <meshBasicMaterial color={colors[3] || '#ffffff'} side={THREE.DoubleSide} />
      </mesh>

      {/* Capa 5: Pupila central en tono obsidiana (14% del tamaño, al frente en `z = 0.004`) */}
      <mesh rotation={[0, 0, diamondRot]} position={[0, 0, 0.004]}>
        <planeGeometry args={[size * 0.14, size * 0.14]} />
        <meshBasicMaterial color={centerColor} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * ChaquiraBorder - Borde perimetral con cuentas geométricas estilo chaquira Wixárika
 */
// Segundo componente exportado: crea un marco rectangular rodeado de "cuentas" (chaquiras)
// colocadas de forma procedural a lo largo de los 4 bordes (arriba, abajo, izquierda y derecha).
// Props:
// - `width`, `height`: ancho y alto del rectángulo que se quiere enmarcar (en metros 3D).
// - `beadSize`: tamaño de cada cuentita romboidal (0.016 m = 1.6 cm).
// - `colors`: paleta de colores que se irá alternando cuenta por cuenta.
// - `density`: densidad base de cuántas cuentas colocar (a mayor número, más juntas van).
export function ChaquiraBorder({
  width = 1.0,
  height = 0.3,
  beadSize = 0.016,
  colors = ['#f59e0b', '#38bdf8', '#ef4444', '#ffffff'],
  density = 16
}) {
  // Generamos la lista de cuentas (posición y color) dentro de `useMemo` para que
  // los 4 bucles solo corran si cambian las dimensiones, densidad o colores del borde.
  const beads = useMemo(() => {
    // Arreglo acumulador donde iremos guardando cada cuenta `{ pos: [x, y, z], color }`.
    const list = [];
    // Como en Three.js el centro de un plano está en `(0, 0)`, los bordes quedan en
    // `-halfW` a `+halfW` horizontalmente y `-halfH` a `+halfH` verticalmente.
    const halfW = width / 2;
    const halfH = height / 2;
    // Calculamos la separación (`stepX` y `stepY`) entre cuentas consecutivas.
    // Escalamos `density` proporcionalmente al tamaño para mantener una densidad visual pareja,
    // garantizando al menos 4 pasos en X (`Math.max(4, ...)`) y 3 en Y (`Math.max(3, ...)`).
    const stepX = width / Math.max(4, Math.floor(density * (width / 0.5)));
    const stepY = height / Math.max(3, Math.floor(density * (height / 0.3)));

    // Contador secuencial para ir rotando colores sin perder el ritmo entre los 4 lados.
    let colorIdx = 0;
    // Borde superior: recorremos `x` de izquierda (`-halfW + beadSize`) hacia la derecha (`< halfW`),
    // manteniendo `y` fijo en la orilla superior (`halfH`) y `z` en `0.002` (2 mm al frente).
    for (let x = -halfW + beadSize; x < halfW; x += stepX) {
      // `colorIdx % colors.length` (operador módulo) devuelve siempre 0, 1, 2, 3, 0, 1, 2, 3...
      // haciendo que la paleta de colores se repita en ciclo infinito.
      list.push({ pos: [x, halfH, 0.002], color: colors[colorIdx % colors.length] });
      colorIdx++;
    }
    // Borde inferior: mismo recorrido horizontal en `x`, pero con `y` fijo en `-halfH`.
    for (let x = -halfW + beadSize; x < halfW; x += stepX) {
      list.push({ pos: [x, -halfH, 0.002], color: colors[colorIdx % colors.length] });
      colorIdx++;
    }
    // Borde izquierdo: recorremos `y` de abajo (`-halfH + beadSize`) hacia arriba (`< halfH`),
    // manteniendo `x` fijo en la orilla izquierda (`-halfW`).
    for (let y = -halfH + beadSize; y < halfH; y += stepY) {
      list.push({ pos: [-halfW, y, 0.002], color: colors[colorIdx % colors.length] });
      colorIdx++;
    }
    // Borde derecho: mismo recorrido vertical en `y`, pero con `x` fijo en `+halfW`.
    for (let y = -halfH + beadSize; y < halfH; y += stepY) {
      list.push({ pos: [halfW, y, 0.002], color: colors[colorIdx % colors.length] });
      colorIdx++;
    }
    // Devolvemos la lista completa de cuentas calculadas para que React la renderice.
    return list;
  // Dependencias: solo recalculamos si cambia alguno de estos 5 parámetros.
  }, [width, height, beadSize, colors, density]);

  return (
    // Agrupamos todas las cuentas generadas dentro de un `<group>`.
    <group>
      {/* Recorremos cada cuenta de `beads` y creamos un pequeño rombo 3D (plano rotado 45°) */}
      {beads.map((bead, i) => (
        <mesh key={i} position={bead.pos} rotation={[0, 0, Math.PI / 4]}>
          {/* Cuadrado diminuto del tamaño de una chaquira */}
          <planeGeometry args={[beadSize, beadSize]} />
          {/* Color sólido de esta cuenta, visible por ambos lados */}
          <meshBasicMaterial color={bead.color} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

// Exportación por defecto del rombo sagrado Tsikuri.
export default TsikuriDiamond;
