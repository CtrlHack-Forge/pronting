import { z } from 'zod'

/**
 * Contrato del frontmatter de cada prompt.
 * Si cambias algo aquí, actualiza también prompts/_plantilla.md y CONTRIBUTING.md.
 */

import { ESTADOS, type Categoria } from './constantes.ts'
export { CATEGORIAS, ESTADOS, type Categoria, type Estado } from './constantes.ts'

const kebab = /^[a-z0-9]+(-[a-z0-9]+)*$/

export const VariableSchema = z
  .object({
    key: z.string().regex(/^[a-z][a-z0-9_]*$/, 'key en snake_case, sin espacios'),
    label: z.string().min(1),
    tipo: z.enum(['texto', 'textarea', 'select', 'numero']).default('texto'),
    requerido: z.boolean().default(false),
    default: z.union([z.string(), z.number()]).optional(),
    ejemplo: z.string().optional(),
    opciones: z.array(z.string()).optional(),
    ayuda: z.string().optional(),
  })
  .refine((v) => v.tipo !== 'select' || (v.opciones && v.opciones.length > 0), {
    message: 'una variable tipo select necesita "opciones"',
  })

export const FrontmatterSchema = z.object({
  id: z.string().regex(kebab, 'id en kebab-case'),
  titulo: z.string().min(3),
  descripcion: z.string().min(10).max(200),
  tags: z.array(z.string()).default([]),
  /** Dónde se pega el prompt: chatgpt, claude, midjourney, gemini, ideogram… */
  herramientas: z.array(z.string()).min(1),
  estado: z.enum(ESTADOS).default('borrador'),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'version semver: 1.0.0'),
  actualizado: z.coerce.date(),
  autor: z.string().optional(),
  variables: z.array(VariableSchema).default([]),
})

export type Frontmatter = z.infer<typeof FrontmatterSchema>
export type Variable = z.infer<typeof VariableSchema>

/** Lo que genera tools/build-index.ts y consume la app. */
export interface PromptParte {
  titulo: string
  cuerpo: string
}

export interface PromptIndexado extends Omit<Frontmatter, 'actualizado'> {
  categoria: Categoria
  actualizado: string
  partes: PromptParte[]
  ejemplos: string[]
  notas?: string
}
