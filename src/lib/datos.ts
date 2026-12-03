import { createContext, useContext, useEffect, useState } from 'react'
import { CATEGORIAS, type CategoriaFija } from '../../schema/constantes.ts'
import type { CategoriaDoc, Kit, Prompt } from '../../schema/prompt.schema.ts'
import { escucharCategorias, escucharKits, escucharPrompts } from './repo.ts'

const NOMBRE_FIJA: Record<CategoriaFija, string> = {
  imagen: 'Imagen',
  carrusel: 'Carrusel',
  guion: 'Guion',
  texto: 'Texto',
}

/** Categoría tal como la usa la interfaz: fija o creada por el equipo. */
export interface Cat {
  id: string
  nombre: string
  fija: boolean
  /** clase CSS que define --c (color de la categoría) */
  clase: string
  color: number
  orden: number
}

export const CATEGORIAS_FIJAS: Cat[] = CATEGORIAS.map((id, i) => ({ id, nombre: NOMBRE_FIJA[id], fija: true, clase: `chip-${id}`, color: -1, orden: i - 100 }))

export function unirCategorias(creadas: CategoriaDoc[]): Cat[] {
  return [...CATEGORIAS_FIJAS, ...creadas.map((c) => ({ id: c.id, nombre: c.nombre, fija: false, clase: `cat-c${c.color}`, color: c.color, orden: c.orden }))]
}

const CategoriasCtx = createContext<Cat[]>(CATEGORIAS_FIJAS)
export const ProveedorCategorias = CategoriasCtx.Provider

/** Lista de categorías + ayudas para mostrar nombre y color de un id. */
export function useCategorias() {
  const lista = useContext(CategoriasCtx)
  const buscar = (id: string) => lista.find((c) => c.id === id)
  return {
    lista,
    nombre: (id: string) => buscar(id)?.nombre ?? id,
    clase: (id: string) => buscar(id)?.clase ?? 'cat-sin',
  }
}

/** Categorías creadas por el equipo, en vivo. */
export function useCategoriasCreadas(): Carga<CategoriaDoc[]> {
  const [c, setC] = useState<Carga<CategoriaDoc[]>>({ estado: 'cargando' })
  useEffect(
    () =>
      escucharCategorias(
        (datos) => setC({ estado: 'ok', datos }),
        (e) => setC({ estado: 'error', mensaje: e.message }),
      ),
    [],
  )
  return c
}

export const ETIQUETA_VISTA = { texto: 'Texto', codigo: 'Código' } as const
export const ETIQUETA_ESTADO = { borrador: 'Borrador', probado: 'Probado', listo: 'Listo' } as const
export const ETIQUETA_TIPO_KIT = { skill: 'Skill', plugin: 'Plugin' } as const
export const ETIQUETA_TIPO_KIT_PLURAL = { skill: 'Skills', plugin: 'Plugins' } as const
export const ETIQUETA_ORIGEN = { propio: 'Propio', tercero: 'De terceros' } as const

/** Valores únicos presentes en una lista, ordenados por frecuencia. */
export function unicos<T>(prompts: T[], sel: (p: T) => string[]): string[] {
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

/** Skills y plugins en vivo. */
export function useKits(): Carga<Kit[]> {
  const [c, setC] = useState<Carga<Kit[]>>({ estado: 'cargando' })
  useEffect(
    () =>
      escucharKits(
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

const relativo = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
/** "hace 5 minutos", "ayer", "hace 3 días"; pasado un mes, la fecha corta. */
export function haceCuanto(d: Date, ahora = Date.now()): string {
  const min = Math.round((d.getTime() - ahora) / 60000)
  if (min > -60) return relativo.format(Math.min(min, 0), 'minute')
  const h = Math.round(min / 60)
  if (h > -24) return relativo.format(h, 'hour')
  const dias = Math.round(h / 24)
  if (dias > -30) return relativo.format(dias, 'day')
  return fechaCorta(d)
}
