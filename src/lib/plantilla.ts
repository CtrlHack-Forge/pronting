import type { Variable } from '../../schema/prompt.schema.ts'

/** Lo único que necesita el rellenado: la lista de variables. */
type ConVariables = { variables: Variable[] }

export type Valores = Record<string, string>

const VAR_RE = /\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g

/** Valor efectivo: lo escrito por el usuario o, si está vacío, el default. */
export function valorDe(v: Variable, valores: Valores): string {
  const escrito = valores[v.key]?.trim()
  if (escrito) return valores[v.key]
  return v.default !== undefined ? String(v.default) : ''
}

export type Segmento = { tipo: 'texto'; texto: string } | { tipo: 'var'; key: string; valor: string; vacio: boolean }

/** Divide el cuerpo en segmentos para pintar las variables resaltadas en la vista previa. */
export function segmentar(cuerpo: string, prompt: ConVariables, valores: Valores): Segmento[] {
  const porKey = new Map(prompt.variables.map((v) => [v.key, v]))
  const out: Segmento[] = []
  let ultimo = 0
  for (const m of cuerpo.matchAll(VAR_RE)) {
    const i = m.index ?? 0
    if (i > ultimo) out.push({ tipo: 'texto', texto: cuerpo.slice(ultimo, i) })
    const v = porKey.get(m[1])
    const valor = v ? valorDe(v, valores) : ''
    out.push({ tipo: 'var', key: m[1], valor: valor || `[${v?.label ?? m[1]}]`, vacio: !valor })
    ultimo = i + m[0].length
  }
  if (ultimo < cuerpo.length) out.push({ tipo: 'texto', texto: cuerpo.slice(ultimo) })
  return out
}

/** Texto final para copiar. Las variables sin valor quedan como [Etiqueta] para que se note. */
export function rellenar(cuerpo: string, prompt: ConVariables, valores: Valores): string {
  return segmentar(cuerpo, prompt, valores)
    .map((s) => (s.tipo === 'texto' ? s.texto : s.valor))
    .join('')
}

/** Variables usadas en un cuerpo concreto (para saber qué falta en cada parte). */
export function variablesDe(cuerpo: string): Set<string> {
  return new Set([...cuerpo.matchAll(VAR_RE)].map((m) => m[1]))
}

export function faltantes(cuerpo: string, prompt: ConVariables, valores: Valores): Variable[] {
  const usadas = variablesDe(cuerpo)
  return prompt.variables.filter((v) => v.requerido && usadas.has(v.key) && !valorDe(v, valores))
}
