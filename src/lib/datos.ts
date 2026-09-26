import type { Categoria, PromptIndexado } from '../../schema/prompt.schema.ts'
import raw from '../data/prompts.json'

export const PROMPTS = raw as unknown as PromptIndexado[]

export const ETIQUETA_CATEGORIA: Record<Categoria, string> = {
  imagen: 'Imagen',
  carrusel: 'Carrusel',
  guion: 'Guion',
  texto: 'Texto',
}

export const ETIQUETA_ESTADO = { borrador: 'Borrador', probado: 'Probado', listo: 'Listo' } as const

/** Valores únicos presentes en el catálogo, ordenados por frecuencia. */
export function unicos(sel: (p: PromptIndexado) => string[]): string[] {
  const cuenta = new Map<string, number>()
  for (const p of PROMPTS) for (const x of sel(p)) cuenta.set(x, (cuenta.get(x) ?? 0) + 1)
  return [...cuenta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([x]) => x)
}
