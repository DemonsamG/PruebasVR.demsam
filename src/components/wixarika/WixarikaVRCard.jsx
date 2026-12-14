/* ============================================================================
 * 🎬 EPISODIO TUTORIAL: WixarikaVRCard.jsx — Tarjetas Informativas 3D en VR
 * ============================================================================
 *
 * ¡Hola! En este episodio vamos a recorrer paso a paso `WixarikaVRCard.jsx`,
 * el componente encargado de mostrar fichas culturales, resúmenes y tarjetas
 * interactivas dentro del Museo Virtual Wixárika (BiblioVR).
 *
 * ¿QUÉ HACE ESTE ARCHIVO Y POR QUÉ EXISTE?
 * A diferencia de `WixarikaVRFloatingPanel` (que es un contenedor genérico
 * donde tú metes cualquier `children`), `WixarikaVRCard` es una tarjeta con
 * estructura editorial ya maquetada en 3D:
 *   - Categoría arriba a la izquierda + insignia (`badge`) arriba a la derecha.
 *   - Título grande + subtítulo + línea separadora.
 *   - Descripción centrada (soporta saltos de línea `\n`).
 *   - Lista de metadatos clave-valor (por ejemplo: "Técnica: Chaquira").
 *   - Fila inferior de botones de acción distribuidos automáticamente.
 * Todo con tamaños tipográficos grandes y una paleta estricta de 2 colores
 * para que cualquier visitante (incluyendo adultos mayores) pueda leer sin fatiga.
 *
 * ¿QUÉ CONCEPTOS CLAVE VAS A APRENDER AQUÍ?
 * 1. Maquetación ("layout") matemática en 3D sin CSS Flexbox:
 *    En Three.js no existe `display: flex` ni `margin-bottom`. Aquí aprenderás
 *    cómo calcular coordenadas verticales (`badgeY`, `titleY`, `subtitleY`,
 *    `metaY`, `actionsY`) de arriba hacia abajo a partir de `halfH = height / 2`.
 * 2. Escalado tipográfico con límites ("clamping"):
 *    Usar `Math.max(min, Math.min(max, width * factor))` para que las letras
 *    crezcan con la tarjeta sin volverse demasiado pequeñas ni gigantes.
 * 3. Distribución horizontal dinámica con `.map()`:
 *    Cómo centrar automáticamente 1, 2, 3 o más botones de acción en fila
 *    calculando `btnWidth`, `totalSpan`, `startX` y `xPos`.
 * 4. Composición de componentes 3D en React Three Fiber:
 *    Combinar `<group>`, `<mesh>`, `<Text>`, `<TsikuriDiamond>` y `<WixarikaVRButton>`.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 * - Usa `Text` de `./VRText.jsx` (texto 3D troika que fuerza negro en modo visor VR).
 * - Usa las variantes cromáticas y paleta tipográfica de `./wixarikaTheme.js`.
 * - Coloca el emblema sagrado `<TsikuriDiamond>` en la cima de la tarjeta.
 * - Renderiza cada acción interactiva con `<WixarikaVRButton>` conectado al Gaze Fuse.
 * ============================================================================ */

// Importamos React para poder escribir componentes funcionales con JSX.
import React from 'react';

// Importamos nuestro componente `Text` de `VRText.jsx` (en lugar del de drei directo),
// que garantiza color negro de altísimo contraste cuando se usa dentro del visor VR.
import { Text } from './VRText.jsx';

// Importamos el diccionario de variantes temáticas y la paleta estricta de 2 colores.
import { WIXARIKA_VARIANTS, VR_TYPOGRAPHY_PALETTE } from './wixarikaTheme.js';

// Importamos el rombo ceremonial 3D "Ojo de Dios" para la cresta superior de la tarjeta.
import { TsikuriDiamond } from './TsikuriDiamond.jsx';

// Importamos el botón 3D interactivo para renderizar la barra inferior de acciones.
import { WixarikaVRButton } from './WixarikaVRButton.jsx';

/**
 * WixarikaVRCard - Tarjeta 3D Reutilizable con Identidad Cultural Wixárika
 * Diseñada para máxima legibilidad en VR: paleta estricta de 2 colores,
 * tipografías sustancialmente ampliadas para visualización cómoda en cascos/visores
 * y síntesis de contenido por palabras clave.
 */
// Declaramos y exportamos `WixarikaVRCard`.
// Veamos cada prop que recibe:
// - `title`: título principal de la tarjeta.
// - `subtitle`: subtítulo opcional debajo del título.
// - `category`: etiqueta de categoría que se muestra en MAYÚSCULAS arriba a la izquierda.
// - `badge`: pastilla o insignia destacada arriba a la derecha (ej. "Sala 1", "Audio").
// - `description`: texto descriptivo (puede incluir `\n` para varias líneas).
// - `metadata`: arreglo de objetos `{ label, value }` para mostrar ficha técnica (por defecto `[]`).
// - `actions`: arreglo de botones `{ id, label, icon, iconName, variant, onClick }` (por defecto `[]`).
// - `width` / `height`: dimensiones de la tarjeta en metros (3.20m x 2.05m por defecto).
// - `position` / `rotation`: posición `[x, y, z]` y rotación `[rx, ry, rz]` en la escena 3D.
// - `variant`: variante visual del tema ('solar' por defecto, o 'cantera', 'water', etc.).
// - `onRegister`, `onUnregister`, `registerMesh`, `unregisterMesh`, `hoveredId`, `fuseProgress`, `distance`:
//   props de interacción VR que se reenvían a los `<WixarikaVRButton>` de la parte inferior.
export function WixarikaVRCard({
  title,
  subtitle,
  category,
  badge,
  description,
  metadata = [],
  actions = [],
  width = 3.20,
  height = 2.05,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  variant = 'solar',
  onRegister,
  onUnregister,
  registerMesh,
  unregisterMesh,
  hoveredId,
  fuseProgress = 0,
  distance = 2.2
}) {
  // Bandera booleana para detectar si usamos la estética clara de piedra cantera.
  const isCantera = variant === 'cantera';

  // Seleccionamos el tema de colores con respaldo seguro en `solar`.
  const theme = WIXARIKA_VARIANTS[variant] || WIXARIKA_VARIANTS.solar;

  // Paleta estricta de 2 colores para tipografía:
  // - `textColor1`: color de máxima jerarquía (título, descripción y valores de metadatos).
  // - `textColor2`: color secundario de acento (categoría, insignia, subtítulo y etiquetas de metadatos).
  const textColor1 = isCantera ? '#1c1917' : VR_TYPOGRAPHY_PALETTE.primary;   // Blanco o carbón profundo
  const textColor2 = isCantera ? '#78350f' : VR_TYPOGRAPHY_PALETTE.secondary; // Oro sagrado cálido o ámbar oscuro

  // Cálculos geométricos base para maquetación en 3D:
  // - `halfH`: distancia desde el centro vertical (`y = 0`) hasta el borde superior (`+halfH`) o inferior (`-halfH`).
  // - `contentW`: ancho útil interno (90% del ancho total), dejando un margen respirable del 5% a cada lado.
  const halfH = height / 2;
  const contentW = width * 0.90;

  // Color de la placa principal y color de la pastilla de la insignia (`badge`):
  const baseBg = isCantera ? '#faf6eb' : (theme.bgIdle || '#070a14');
  const badgeBg = isCantera ? '#f3ebd6' : 'rgba(245, 158, 11, 0.18)';

  // Tipografías sustancialmente ampliadas para garantizar máxima legibilidad en visores VR.
  // Cada tamaño proporcional al `width` pasa por un "clamp" `Math.max(mínimo, Math.min(máximo, valor))`
  // para mantener armonía visual sin importar si la tarjeta es angosta o muy ancha:
  const titleSize = Math.max(0.115, Math.min(0.140, width * 0.042));    // Título: entre 11.5 y 14 cm
  const subtitleSize = Math.max(0.082, Math.min(0.096, width * 0.029)); // Subtítulo: entre 8.2 y 9.6 cm
  const descSize = Math.max(0.086, Math.min(0.100, width * 0.030));     // Descripción: entre 8.6 y 10 cm
  const metaSize = Math.max(0.078, Math.min(0.088, width * 0.026));     // Metadatos: entre 7.8 y 8.8 cm
  const badgeSize = Math.max(0.068, Math.min(0.078, width * 0.023));    // Categoría/badge: entre 6.8 y 7.8 cm

  // --- LAYOUT VERTICAL EN 3D (de arriba hacia abajo) ---
  // En Three.js el eje Y apunta HACIA ARRIBA, así que para bajar un bloque RESTAMOS metros:
  // 1) Fila de categoría e insignia: 13 cm debajo del borde superior.
  const badgeY = halfH - 0.13;
  // 2) Título principal: 13 cm debajo de la fila de categoría.
  const titleY = badgeY - 0.13;
  // 3) Detectamos si el título tiene más de 26 caracteres (probablemente ocupará 2 líneas).
  const isTitleLong = (title?.length || 0) > 26;
  // 4) Subtítulo: baja 20 cm si el título es largo (2 líneas) o 16 cm si es corto (1 línea).
  const subtitleY = titleY - (isTitleLong ? 0.20 : 0.16);
  // 5) Línea separadora: 11 cm debajo del subtítulo.
  const separatorY = subtitleY - 0.11;
  // 6) Descripción: 8 cm debajo del separador.
  const descY = separatorY - 0.08;
  // 7) Contamos cuántas líneas explícitas tiene la descripción separando por saltos de línea `\n`.
  const descLineCount = (description?.split('\n')?.length) || 1;
  // 8) Metadatos: si hay descripción, bajamos 13 cm por cada línea más 10 cm de respiro;
  //    si no hay descripción, arrancan directamente 8 cm debajo del separador.
  const metaY = description ? descY - (descLineCount * 0.130 + 0.10) : separatorY - 0.08;
  // 9) Botones de acción: anclados a 18 cm por encima del borde inferior (`-halfH + 0.18`).
  const actionsY = -halfH + 0.18;

  // Renderizamos la tarjeta completa como un `<group>` 3D con capas cuidadosamente ordenadas en Z.
  return (
    <group position={position} rotation={rotation}>
      {/* 1. Marco exterior resplandeciente con borde sagrado:
          Plano 5 cm más grande en ancho y alto, colocado 5 mm detrás (`z = -0.005`). */}
      <mesh position={[0, 0, -0.005]}>
        <planeGeometry args={[width + 0.05, height + 0.05]} />
        <meshBasicMaterial color={theme.borderColor} transparent opacity={0.85} />
      </mesh>

      {/* 2. Placa base (Cantera o fondo sagrado):
          El lienzo de la tarjeta a `z = -0.002`, casi opaco (`0.96`) para bloquear el fondo del museo
          y facilitar la lectura. */}
      <mesh position={[0, 0, -0.002]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={baseBg} transparent opacity={0.96} />
      </mesh>

      {/* 3. Cenefa superior decorativa:
          Franja de color de acento (`accentColor`) que corona la parte superior interna de la tarjeta. */}
      <mesh position={[0, halfH - 0.040, 0.001]}>
        <planeGeometry args={[width * 0.94, 0.030]} />
        <meshBasicMaterial color={theme.accentColor} transparent opacity={0.9} />
      </mesh>

      {/* 4. Rombo Tsikuri en el centro del encabezado (Cresta Sagrada):
          Símbolo cultural Wixárika sobresaliendo 2.5 cm en la parte superior central. */}
      <TsikuriDiamond
        size={0.14}
        position={[0, halfH + 0.025, 0.005]}
        colors={theme.chaquiraBeads}
      />

      {/* 5. Categoría e insignia destacada (usando paleta de 2 colores):
          - Si existe `category`, aparece alineada a la izquierda (`anchorX="left"`) en el borde
            interno izquierdo (`-contentW / 2 + 0.03`), transformada a MAYÚSCULAS con `.toUpperCase()`
            y con espaciado amplio entre letras (`letterSpacing={0.06}`). */}
      {category && (
        <group position={[-contentW / 2 + 0.03, badgeY, 0.005]}>
          <Text
            fontSize={badgeSize}
            color={textColor2}
            anchorX="left"
            anchorY="middle"
            letterSpacing={0.06}
          >
            {category.toUpperCase()}
          </Text>
        </group>
      )}

      {/* Insignia (`badge`) opcional en el extremo superior derecho (`contentW / 2 - 0.03`):
          Consta de un rectángulo de fondo (`0.52m x 0.075m`) desplazado a `-0.24` en X para no salirse
          del margen derecho, y el texto centrado justo 2 mm delante (`z = 0.001`). */}
      {badge && (
        <group position={[contentW / 2 - 0.03, badgeY, 0.005]}>
          <mesh position={[-0.24, 0, -0.001]}>
            <planeGeometry args={[0.52, 0.075]} />
            <meshBasicMaterial color={badgeBg} transparent opacity={0.9} />
          </mesh>
          <Text
            position={[-0.24, 0, 0.001]}
            fontSize={badgeSize * 0.95}
            color={textColor2}
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.04}
          >
            {badge}
          </Text>
        </group>
      )}

      {/* 6. Título principal (Color 1 - Blanco/Carbón de alto impacto visual):
          `anchorY="top"` hace que `titleY` sea el borde SUPERIOR del texto, así que si el título
          se parte en 2 líneas crece hacia abajo de forma predecible (nunca se sube a tapar el badge). */}
      <Text
        position={[0, titleY, 0.005]}
        fontSize={titleSize}
        color={textColor1}
        anchorX="center"
        anchorY="top"
        maxWidth={contentW * 0.94}
        textAlign="center"
        outlineWidth={isCantera ? 0 : 0.002}
        outlineColor="#040711"
        lineHeight={1.15}
      >
        {title}
      </Text>

      {/* 7. Subtítulo opcional (Color 2 - Oro Sagrado / Ámbar):
          También usa `anchorY="top"` para fluir ordenadamente debajo del título. */}
      {subtitle && (
        <Text
          position={[0, subtitleY, 0.005]}
          fontSize={subtitleSize}
          color={textColor2}
          anchorX="center"
          anchorY="top"
          maxWidth={contentW * 0.94}
          textAlign="center"
        >
          {subtitle}
        </Text>
      )}

      {/* 8. Separador geométrico:
          Una línea horizontal fina (`0.005` m de alto) que divide el encabezado del cuerpo de la tarjeta. */}
      <mesh position={[0, separatorY, 0.003]}>
        <planeGeometry args={[contentW * 0.88, 0.005]} />
        <meshBasicMaterial color={theme.borderGlow} transparent opacity={0.6} />
      </mesh>

      {/* 9. Descripción sintetizada en palabras clave de gran tamaño:
          Usa `lineHeight={1.38}` para dar aire generoso entre renglones y facilitar la lectura en VR. */}
      {description && (
        <Text
          position={[0, descY, 0.005]}
          fontSize={descSize}
          color={textColor1}
          anchorX="center"
          anchorY="top"
          maxWidth={contentW * 0.94}
          textAlign="center"
          lineHeight={1.38}
        >
          {description}
        </Text>
      )}

      {/* 10. Metadatos (Etiqueta en Color 2 a la izquierda, Valor en Color 1 a la derecha):
          Solo se renderiza este bloque si el arreglo `metadata` tiene al menos un elemento. */}
      {metadata.length > 0 && (
        <group position={[0, metaY, 0.005]}>
          {/* Recorremos cada objeto `{ label, value }` con `.map()` para crear una fila 3D por metadato. */}
          {metadata.map((item, idx) => {
            // Cada fila se separa verticalmente 9.5 cm respecto a la anterior.
            const spacing = 0.095;
            // La fila 0 queda en `y = 0`, la fila 1 en `-0.095`, la fila 2 en `-0.190`, etc.
            const yPos = -idx * spacing;
            return (
              // `key={idx}` ayuda a React a identificar cada fila dentro de la lista.
              <group key={idx} position={[0, yPos, 0]}>
                {/* Columna izquierda: nombre del campo con dos puntos (ej. "Autor:"). */}
                <Text
                  position={[-contentW / 2 + 0.05, 0, 0]}
                  fontSize={metaSize}
                  color={textColor2}
                  anchorX="left"
                  anchorY="top"
                >
                  {`${item.label}:`}
                </Text>
                {/* Columna derecha: valor del metadato, desplazado 58 cm desde el borde izquierdo
                    y con `maxWidth={contentW - 0.64}` para hacer salto de línea si es largo. */}
                <Text
                  position={[-contentW / 2 + 0.58, 0, 0]}
                  fontSize={metaSize}
                  color={textColor1}
                  anchorX="left"
                  anchorY="top"
                  maxWidth={contentW - 0.64}
                >
                  {item.value}
                </Text>
              </group>
            );
          })}
        </group>
      )}

      {/* 11. Botones de Acción ampliados:
          Si `actions` tiene elementos, los colocamos en fila en la base de la tarjeta (`actionsY`)
          y 8 mm al frente (`z = 0.008`) para que el raycaster VR siempre los intercepte primero. */}
      {actions.length > 0 && (
        <group position={[0, actionsY, 0.008]}>
          {/* Calculamos dinámicamente el tamaño y la coordenada X de cada botón para centrar la fila: */}
          {actions.map((action, idx) => {
            // Número total de botones en la fila.
            const totalActions = actions.length;
            // Ancho de cada botón: repartimos `contentW` descontando los huecos de 12 cm entre botones,
            // pero limitando el ancho máximo a `1.45` m para que un botón solitario no sea gigantesco.
            const btnWidth = Math.min(1.45, (contentW - (totalActions - 1) * 0.12) / totalActions);
            // Altura cómoda para apuntar en VR: mínimo 24 cm o 12% de la altura total de la tarjeta.
            const btnHeight = Math.max(0.24, height * 0.12);
            // Ancho real que ocupará la fila completa (todos los botones + todos los espacios de 12 cm).
            const totalSpan = totalActions * btnWidth + (totalActions - 1) * 0.12;
            // Posición X del CENTRO del primer botón para que toda la fila quede centrada en `x = 0`.
            const startX = -totalSpan / 2 + btnWidth / 2;
            // Posición X final del botón actual `idx`, avanzando `(ancho + hueco)` por cada índice.
            const xPos = startX + idx * (btnWidth + 0.12);

            // Renderizamos cada botón reutilizando `WixarikaVRButton` y pasando sus props de Gaze Fuse.
            return (
              <WixarikaVRButton
                key={action.id || idx}
                id={action.id || `card-btn-${idx}`}
                label={action.label}
                icon={action.icon}
                iconName={action.iconName}
                variant={action.variant || variant}
                width={btnWidth}
                height={btnHeight}
                position={[xPos, 0, 0]}
                onClick={action.onClick}
                onRegister={onRegister}
                onUnregister={onUnregister}
                registerMesh={registerMesh}
                unregisterMesh={unregisterMesh}
                hoveredId={hoveredId}
                fuseProgress={fuseProgress}
                distance={distance}
              />
            );
          })}
        </group>
      )}
    </group>
  );
}

// Exportación por defecto además de la nombrada para máxima flexibilidad al importar.
export default WixarikaVRCard;
