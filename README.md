# Pronting · VEXORA

Biblioteca interna de **prompts-plantilla**: prompts ya probados que producen un resultado final. Rellenas unas variables en la página, copias y pegas en la herramienta (ChatGPT, Claude, Gemini, Midjourney…).

Uso interno, para dos personas. No hay backend: los prompts son archivos `.md` en este repo.

## Arrancar

```bash
npm install
npm run dev        # http://localhost:5173 · reindexa solo al editar prompts/
npm run check      # valida prompts + tipos (correr antes de cada PR)
npm run build      # build de producción en dist/
```

## Estructura

```
prompts/                       ← CONTENIDO (lo único que se toca a diario)
  _plantilla.md                ← copiar para crear uno nuevo
  imagen/<id>/prompt.md        ← una carpeta por prompt
  imagen/<id>/ejemplos/*.png   ← capturas del resultado (opcional, recomendado)
  carrusel/  guion/  texto/
schema/
  constantes.ts                ← categorías y estados (cliente + build)
  prompt.schema.ts             ← contrato del frontmatter (zod)
tools/build-index.ts           ← valida prompts/ y genera el índice
src/
  data/prompts.json            ← GENERADO (no editar, está en .gitignore)
  lib/                         ← rellenado de {{variables}}, rutas, localStorage
  features/catalog/            ← catálogo, búsqueda y filtros
  features/detail/             ← formulario de variables + vista previa + copiar
  components/
```

## Cómo funciona

1. `tools/build-index.ts` lee `prompts/<categoria>/<id>/prompt.md`, valida el frontmatter con zod y genera `src/data/prompts.json`. **Si hay un error, el build falla** y te dice qué archivo y qué campo.
2. La categoría sale del nombre de la carpeta (una sola fuente de verdad). Los tags, herramientas y estado van en el frontmatter y se usan como filtros.
3. En el cuerpo, `{{variable}}` se reemplaza con lo que escribas en el formulario. Lo que dejes vacío toma el `default`; si no hay default queda como `[Etiqueta]` resaltado en rojo.
4. `<!-- parte: Título -->` divide un prompt en pasos (ej. carrusel: guion → estilo → slide). Cada paso se copia por separado.
5. `<!-- notas -->` al final: notas internas que se muestran pero no se copian.
6. Tus últimos valores y favoritos se guardan en tu navegador (localStorage), no se comparten.

## Categorías

| Carpeta | Para qué |
|---|---|
| `imagen` | Una imagen: producto, retrato, fondo, mockup |
| `carrusel` | Series de imágenes coherentes (multiparte: guion → estilo → slide) |
| `guion` | Guiones de video, reels, anuncios, podcasts |
| `texto` | Corrección, reescritura, resúmenes, copys |

Para agregar una categoría: crear la carpeta **y** añadirla en `schema/constantes.ts` y `ETIQUETA_CATEGORIA` en `src/lib/datos.ts`.

## Hoja de ruta

- **v1 (actual):** catálogo, filtros, búsqueda, variables, multiparte, favoritos y ejemplos.
- **v2:** agregar/editar prompts desde la página. Opción recomendada: un editor que solo funciona en `npm run dev` y escribe el `.md` en disco; luego commit normal. Sin backend ni auth.
- **v3:** enlace compartible con valores (`?tema=...`), historial de versiones visible, prompts encadenados.
- **v4 (solo si lo usan desde el celular o fuera de la PC):** mover a Supabase con auth de 2 usuarios y deploy en Vercel con protección.
