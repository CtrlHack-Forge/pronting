/**
 * Lee prompts/<categoria>/<id>/prompt.md, valida el frontmatter y genera:
 *  - src/data/prompts.json         (índice que consume la app)
 *  - public/ejemplos/<id>/*        (copias de las imágenes de ejemplo)
 *
 * Falla (exit 1) si algún prompt es inválido: así no entra basura al catálogo.
 * Se ejecuta con `npm run index` y automáticamente en `npm run dev` (plugin en vite.config.ts).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'
import {
  CATEGORIAS,
  FrontmatterSchema,
  type Categoria,
  type PromptIndexado,
  type PromptParte,
} from '../schema/prompt.schema.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PROMPTS_DIR = path.join(ROOT, 'prompts')
const OUT_JSON = path.join(ROOT, 'src', 'data', 'prompts.json')
const OUT_EJEMPLOS = path.join(ROOT, 'public', 'ejemplos')
const IMG_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'])

const MARCA_PARTE = /^<!--\s*parte:\s*(.+?)\s*-->\s*$/m
const VAR_RE = /\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g
const NOTAS_RE = /<!--\s*notas\s*-->([\s\S]*)$/

/** Divide el cuerpo en partes usando <!-- parte: Título --> como separador. */
function dividirPartes(cuerpo: string): PromptParte[] {
  const trozos = cuerpo.split(new RegExp(MARCA_PARTE.source, 'gm'))
  // split con grupo de captura => [antes, titulo1, cuerpo1, titulo2, cuerpo2...]
  const partes: PromptParte[] = []
  const antes = trozos[0].trim()
  if (antes) partes.push({ titulo: 'Prompt', cuerpo: antes })
  for (let i = 1; i < trozos.length; i += 2) {
    partes.push({ titulo: trozos[i].trim(), cuerpo: (trozos[i + 1] ?? '').trim() })
  }
  return partes
}

export function buildIndex(): { ok: boolean; total: number; errores: string[] } {
  const errores: string[] = []
  const avisos: string[] = []
  const prompts: PromptIndexado[] = []
  const ids = new Map<string, string>()

  fs.rmSync(OUT_EJEMPLOS, { recursive: true, force: true })

  for (const categoria of fs.readdirSync(PROMPTS_DIR)) {
    const catDir = path.join(PROMPTS_DIR, categoria)
    if (!fs.statSync(catDir).isDirectory() || categoria.startsWith('_')) continue
    if (!CATEGORIAS.includes(categoria as Categoria)) {
      errores.push(`prompts/${categoria}: categoría desconocida (válidas: ${CATEGORIAS.join(', ')})`)
      continue
    }

    for (const carpeta of fs.readdirSync(catDir)) {
      const dir = path.join(catDir, carpeta)
      const rel = `prompts/${categoria}/${carpeta}`
      if (!fs.statSync(dir).isDirectory()) continue
      const archivo = path.join(dir, 'prompt.md')
      if (!fs.existsSync(archivo)) {
        errores.push(`${rel}: falta prompt.md`)
        continue
      }

      const { data, content } = matter(fs.readFileSync(archivo, 'utf8'))
      const res = FrontmatterSchema.safeParse(data)
      if (!res.success) {
        for (const issue of res.error.issues) {
          errores.push(`${rel}: ${issue.path.join('.') || '(raíz)'} → ${issue.message}`)
        }
        continue
      }
      const fm = res.data

      if (fm.id !== carpeta) errores.push(`${rel}: el id "${fm.id}" debe ser igual al nombre de la carpeta`)
      if (ids.has(fm.id)) errores.push(`${rel}: id duplicado (ya existe en ${ids.get(fm.id)})`)
      ids.set(fm.id, rel)

      const notasMatch = content.match(NOTAS_RE)
      const cuerpoSinNotas = notasMatch ? content.slice(0, notasMatch.index) : content
      const partes = dividirPartes(cuerpoSinNotas)
      if (partes.length === 0) errores.push(`${rel}: el prompt está vacío`)

      // Variables usadas vs declaradas
      const declaradas = new Set(fm.variables.map((v) => v.key))
      const usadas = new Set<string>()
      for (const p of partes) for (const m of p.cuerpo.matchAll(VAR_RE)) usadas.add(m[1])
      for (const u of usadas) if (!declaradas.has(u)) errores.push(`${rel}: usa {{${u}}} pero no está declarada en variables`)
      for (const d of declaradas) if (!usadas.has(d)) avisos.push(`${rel}: la variable "${d}" está declarada pero no se usa`)

      // Ejemplos: prompts/<cat>/<id>/ejemplos/*.png → public/ejemplos/<id>/
      const ejemplos: string[] = []
      const ejDir = path.join(dir, 'ejemplos')
      if (fs.existsSync(ejDir)) {
        const destino = path.join(OUT_EJEMPLOS, fm.id)
        fs.mkdirSync(destino, { recursive: true })
        for (const f of fs.readdirSync(ejDir).sort()) {
          if (!IMG_EXT.has(path.extname(f).toLowerCase())) continue
          fs.copyFileSync(path.join(ejDir, f), path.join(destino, f))
          ejemplos.push(`ejemplos/${fm.id}/${f}`)
        }
      }

      prompts.push({
        ...fm,
        categoria: categoria as Categoria,
        actualizado: fm.actualizado.toISOString().slice(0, 10),
        partes,
        ejemplos,
        notas: notasMatch?.[1].trim() || undefined,
      })
    }
  }

  prompts.sort((a, b) => b.actualizado.localeCompare(a.actualizado) || a.titulo.localeCompare(b.titulo))

  for (const a of avisos) console.warn(`  ⚠ ${a}`)
  if (errores.length === 0) {
    fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true })
    fs.writeFileSync(OUT_JSON, JSON.stringify(prompts, null, 2) + '\n')
  }
  return { ok: errores.length === 0, total: prompts.length, errores }
}

// Ejecución directa: `tsx tools/build-index.ts`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { ok, total, errores } = buildIndex()
  if (!ok) {
    console.error(`\n✖ ${errores.length} error(es) en prompts/:\n`)
    for (const e of errores) console.error(`  • ${e}`)
    process.exit(1)
  }
  console.log(`✔ ${total} prompts indexados → src/data/prompts.json`)
}
