/**
 * Lee y valida los prompts semilla de prompts/<categoria>/<id>/prompt.md.
 *
 * Desde la v2 la fuente de verdad es Firestore: estos .md solo se usan para
 * cargar el contenido inicial con `npm run seed` (tools/seed.ts).
 * Ejecutado directo (`tsx tools/build-index.ts`) solo valida y lista.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'
import { z } from 'zod'
import { CATEGORIAS, ID_RE, PromptDatosSchema, type Categoria, type PromptDatos, type PromptParte } from '../schema/prompt.schema.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PROMPTS_DIR = path.join(ROOT, 'prompts')

const MARCA_PARTE = /^<!--\s*parte:\s*(.+?)\s*-->\s*$/m
const NOTAS_RE = /<!--\s*notas\s*-->([\s\S]*)$/

/** Campos del frontmatter antiguo que no van a Firestore (version semver, fecha, autor). */
const MetaSemilla = z.object({ id: z.string().regex(ID_RE, 'id en kebab-case') }).passthrough()

export interface Semilla {
  id: string
  ruta: string
  datos: PromptDatos
}

function dividirPartes(cuerpo: string): PromptParte[] {
  const trozos = cuerpo.split(new RegExp(MARCA_PARTE.source, 'gm'))
  const partes: PromptParte[] = []
  const antes = trozos[0].trim()
  if (antes) partes.push({ titulo: 'Prompt', cuerpo: antes })
  for (let i = 1; i < trozos.length; i += 2) partes.push({ titulo: trozos[i].trim(), cuerpo: (trozos[i + 1] ?? '').trim() })
  return partes
}

export function leerSemillas(): { semillas: Semilla[]; errores: string[] } {
  const semillas: Semilla[] = []
  const errores: string[] = []
  const ids = new Set<string>()

  for (const categoria of fs.readdirSync(PROMPTS_DIR)) {
    const catDir = path.join(PROMPTS_DIR, categoria)
    if (!fs.statSync(catDir).isDirectory() || categoria.startsWith('_')) continue
    if (!CATEGORIAS.includes(categoria as Categoria)) {
      errores.push(`prompts/${categoria}: categoría desconocida`)
      continue
    }
    for (const carpeta of fs.readdirSync(catDir)) {
      const archivo = path.join(catDir, carpeta, 'prompt.md')
      const ruta = `prompts/${categoria}/${carpeta}`
      if (!fs.existsSync(archivo)) continue
      const { data, content } = matter(fs.readFileSync(archivo, 'utf8'))
      const meta = MetaSemilla.safeParse(data)
      if (!meta.success) {
        errores.push(`${ruta}: ${meta.error.issues.map((i) => i.message).join(', ')}`)
        continue
      }
      const notas = content.match(NOTAS_RE)
      const cuerpo = notas ? content.slice(0, notas.index) : content
      const res = PromptDatosSchema.safeParse({ ...data, categoria, partes: dividirPartes(cuerpo), notas: notas?.[1].trim() ?? '' })
      if (!res.success) {
        for (const i of res.error.issues) errores.push(`${ruta}: ${i.path.join('.') || '(raíz)'} → ${i.message}`)
        continue
      }
      if (ids.has(meta.data.id)) errores.push(`${ruta}: id duplicado`)
      ids.add(meta.data.id)
      semillas.push({ id: meta.data.id, ruta, datos: res.data })
    }
  }
  return { semillas, errores }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { semillas, errores } = leerSemillas()
  for (const s of semillas) console.log(`✔ ${s.id} (${s.datos.categoria}, ${s.datos.partes.length} paso/s, ${s.datos.variables.length} variables)`)
  if (errores.length) {
    console.error(`\n✖ ${errores.length} error(es):\n  • ${errores.join('\n  • ')}`)
    process.exit(1)
  }
}
