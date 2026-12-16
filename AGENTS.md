# AGENTS.md — Museo Virtual Wixárika (BiblioVR)

## Ramas y push (obligatorio)

- **Siempre hacer push a `develop`** al terminar un cambio (después de que pasen lint, build y tests).
- **Nunca hacer push a `main` sin consultar primero al equipo.** Cuando lo aprueben, se adelanta `main`
  a `develop` (fast-forward): `git push origin origin/develop:main`.

## Antes de subir

- `npm run lint`, `npm run build` y `npm test` deben pasar.
- Los cambios visuales o de interacción 3D se verifican renderizando (Chrome sin interfaz con
  `--enable-unsafe-swiftshader --use-angle=swiftshader`); los tests unitarios no ven la escena.
- No dejar código ni páginas de prueba temporales (`window.__probe`, `public/__probe*.html`).

## Convenciones

- Todo en **español**: textos de la interfaz, comentarios, mensajes de commit.
- Usuarios reales: visitantes de una biblioteca (incluye adultos mayores): letra grande, pocos botones,
  textos cortos.
- Texto 3D: usar `Text` de `src/components/wixarika/VRText.jsx` (en el visor fuerza texto negro), no el de drei.
  Evitar caracteres fuera de Latin-1 en texto 3D (p. ej. "•"): troika descarga otra fuente y el texto no aparece.
- Paneles 3D nuevos (menús, fichas): envolver en `<Suspense>` propio y en `DrawOnTop`.
- El GLB se genera con `node scripts/generate_museo_glb_v16.js` (no editar a mano) y, al regenerarlo, subir
  la versión de caché `?v=` en `src/services/museumModelLoader.js`.
- No guardar teléfonos ni otros datos personales sensibles en el código.

Contexto detallado del proyecto: `CONTEXTO_PROYECTO_MUSEO_VR.md`.
