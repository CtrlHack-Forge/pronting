# CLAUDE.md — VEXORA Pronting

Biblioteca interna de prompts-plantilla (React + Vite + TS). Uso interno de 2 personas. Lee `README.md` y `CONTRIBUTING.md`.

## Reglas
- Responder y comentar en español.
- El contenido vive en `prompts/<categoria>/<id>/prompt.md`. `src/data/prompts.json` es generado: nunca editarlo a mano.
- Cualquier cambio al frontmatter se hace en `schema/prompt.schema.ts` + `prompts/_plantilla.md` + `CONTRIBUTING.md` a la vez.
- Categorías nuevas: carpeta + `schema/constantes.ts` + `ETIQUETA_CATEGORIA` (src/lib/datos.ts) + color en `styles.css`.
- Estilos: solo tokens de `:root` en `src/styles.css`, nada de colores sueltos.
- Accesibilidad: foco visible, `prefers-reduced-motion`, contraste AA.
- No meter zod ni gray-matter en código del cliente (solo build).
- No borrar archivos sin preguntar.
- Antes de terminar: `npm run check` y `npm run build`, y decir qué se verificó.
