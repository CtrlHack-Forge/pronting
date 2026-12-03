# CLAUDE.md — CTRLHACK Pronting

Biblioteca interna de prompts-plantilla. React + Vite + TS · Firebase (Auth + Firestore) · Cloudflare Pages Functions + R2. Lee `README.md` y `CONTRIBUTING.md`.

## Reglas
- Responder y comentar en español.
- La fuente de verdad es Firestore. `prompts/*.md` son solo semillas para `npm run seed`.
- Contrato de datos en `schema/prompt.schema.ts`. Si cambias un campo, actualiza a la vez: `firestore.rules` (`promptValido`), `src/lib/repo.ts`, `tools/seed.ts` y `tests/reglas/`.
- Constantes sin dependencias en `schema/constantes.ts`. El código del cliente importa de ahí o con `import type`: zod solo entra en el editor (carga diferida).
- Categorías: las 4 fijas viven en `schema/constantes.ts` (CATEGORIAS) y en `firestore.rules`; las demás las crea un admin desde Ajustes (colección `categorias`). Usar `useCategorias()` para nombre y color, nunca etiquetas fijas.
- Skills y plugins = colección `kits` (`tipo`). Prompts y kits comparten recursos, versiones y subidas (`Coleccion` en repo.ts).
- Adjuntos descargables: extensiones en `EXT_ARCHIVO` (constantes.ts); se sirven siempre como `attachment`.
- Funciones de Cloudflare (`functions/`): toda ruta que escriba debe llamar a `exigirMiembro`. Nunca aceptar SVG/HTML en subidas.
- Nunca poner claves privadas en el cliente ni en `wrangler.toml`. `EMULADOR=1` solo en `.dev.vars`.
- Estilos: solo tokens de `:root` en `src/styles.css`, nada de colores sueltos.
- Accesibilidad: foco visible, `prefers-reduced-motion`, contraste AA.
- No borrar archivos sin preguntar.
- Git: hacer un commit después de cada cambio (uno por cambio, no uno gigante al final). Al terminar todas las tareas de un turno, hacer `git push` de la rama actual una sola vez.
- Antes de terminar: `npm run check` y `npm run build`, y decir qué se verificó. Si tocaste `firestore.rules`, también `npm run test:reglas`.
