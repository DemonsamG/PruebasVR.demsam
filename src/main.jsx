/*
 * ============================================================================
 * EPISODIO: EL PUNTO DE ENTRADA DE REACT (src/main.jsx)
 * Proyecto: Museo Virtual Wixárika (BiblioVR)
 * ============================================================================
 *
 * ¡Hola y bienvenidos! Este pequeño archivo es literalmente la "puerta de
 * entrada" de toda nuestra aplicación en React. Si alguna vez te preguntaste
 * dónde empieza a ejecutarse un proyecto moderno hecho con Vite y React 18,
 * ¡es justo aquí!
 *
 * ¿POR QUÉ EXISTE ESTE ARCHIVO?
 * El navegador primero abre `index.html`, donde hay un único contenedor vacío:
 * `<div id="root"></div>`, y una etiqueta `<script type="module" src="/src/main.jsx">`.
 * Este archivo toma el control de ese `div` vacío y le dice a React que dibuje
 * (renderice) ahí dentro todo nuestro Museo Virtual Wixárika (la experiencia
 * 3D/VR y el portal administrativo de la biblioteca).
 *
 * CONCEPTOS CLAVE QUE APRENDERÁS AQUÍ:
 * 1. Módulos ES (`import`): cómo traer librerías externas y archivos propios.
 * 2. `ReactDOM.createRoot`: la API moderna de React 18 para conectar React con
 *    el DOM real del navegador.
 * 3. `<React.StrictMode>`: una herramienta de desarrollo que nos ayuda a
 *    detectar errores y malas prácticas antes de publicar la app.
 * 4. Importación global de CSS: cómo Vite inyecta `index.css` en toda la web.
 *
 * ¿CÓMO SE CONECTA CON EL RESTO DEL PROYECTO?
 *   index.html  --->  src/main.jsx  --->  src/App.jsx (toda la app)
 *                                   --->  src/index.css (estilos globales)
 * ============================================================================
 */

// Importamos la librería principal de React. La necesitamos para usar JSX y
// componentes integrados como `<React.StrictMode>`.
import React from 'react';

// Importamos `ReactDOM` desde `'react-dom/client'` (específico de React 18+).
// Mientras `react` define qué son los componentes, `react-dom` es el puente
// que sabe cómo pintarlos dentro de una página web (el DOM del navegador).
import ReactDOM from 'react-dom/client';

// Importamos el componente raíz `App` desde `./App.jsx`.
// Dentro de `App` vive absolutamente toda la experiencia: el selector 2D/VR,
// la escena 3D del Museo Wixárika, el panel de libros y el portal de admin.
import App from './App.jsx';

// Importamos la hoja de estilos globales `./index.css`.
// Al importarla aquí una sola vez, Vite la compila (junto con Tailwind CSS)
// y la aplica automáticamente a todos los componentes de la aplicación.
import './index.css';

// Paso 1: `document.getElementById('root')` busca en `index.html` el elemento
// HTML con `id="root"`.
// Paso 2: `ReactDOM.createRoot(...)` crea una "raíz" de React 18 sobre ese nodo
// del DOM, habilitando renderizado concurrente y actualizaciones eficientes.
// Paso 3: `.render(...)` monta nuestro árbol de componentes React dentro de esa raíz.
ReactDOM.createRoot(document.getElementById('root')).render(
  // `<React.StrictMode>` es un envoltorio invisible (no agrega ningún HTML extra
  // en pantalla). Solo actúa en modo desarrollo (`npm run dev`): ejecuta ciertos
  // ciclos de vida dos veces a propósito para ayudarnos a atrapar fugas de
  // memoria, efectos sin limpieza o APIs obsoletas. En producción no tiene costo.
  <React.StrictMode>
    {/* Aquí montamos `<App />`, el componente padre de todo BiblioVR. */}
    <App />
  </React.StrictMode>
);
