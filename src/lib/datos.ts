import { useEffect, useState } from 'react'
import type { Categoria, Prompt } from '../../schema/prompt.schema.ts'
import { escucharPrompts } from './repo.ts'

export const ETIQUETA_CATEGORIA: Record<Categoria, string> = {
  imagen: 'Imagen',
  carrusel: 'Carrusel',
  guion: 'Guion',
  texto: 'Texto',
}

export const ETIQUETA_ESTADO = { borrador: 'Borrador', probado: 'Probado', listo: 'Listo' } as const

/** Valores únicos presentes en el catálogo, ordenados por frecuencia. */
export function unicos(prompts: Prompt[], sel: (p: Prompt) => string[]): string[] {
  const cuenta = new Map<string, number>()
  for (const p of prompts) for (const x of sel(p)) cuenta.set(x, (cuenta.get(x) ?? 0) + 1)
  return [...cuenta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([x]) => x)
}

export type Carga<T> = { estado: 'cargando' } | { estado: 'error'; mensaje: string } | { estado: 'ok'; datos: T }

/** Catálogo completo en vivo: si alguien guarda un prompt, aparece sin recargar. */
export function usePrompts(): Carga<Prompt[]> {
  const [c, setC] = useState<Carga<Prompt[]>>({ estado: 'cargando' })
  useEffect(
    () =>
      escucharPrompts(
        (datos) => setC({ estado: 'ok', datos }),
        (e) => setC({ estado: 'error', mensaje: e.message }),
      ),
    [],
  )
  return c
}

export function fechaCorta(d: Date): string {
  return d.toLocaleDateString('es-BO', { day: 'numeric', month: 'short', year: 'numeric' })
}
