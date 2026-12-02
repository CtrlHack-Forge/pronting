import { z } from 'zod'

/**
 * Contrato de un prompt. Lo usan:
 *  - el editor (valida antes de guardar en Firestore),
 *  - tools/seed.ts (valida los .md semilla antes de migrarlos).
 * Las reglas de firestore.rules repiten los límites básicos: si cambias algo aquí, revísalas.
 */

import { CATEGORIAS, ESTADOS, ROLES, TIPOS_RECURSO, VAR_RE } from './constantes.ts'
export { CATEGORIAS, ESTADOS, ID_RE, ROLES, TIPOS_RECURSO, VAR_RE, type Categoria, type Estado } from './constantes.ts'

export const VariableSchema = z
  .object({
    key: z.string().regex(/^[a-z][a-z0-9_]*$/, 'la key va en snake_case, sin espacios ni tildes'),
    label: z.string().trim().min(1, 'falta la etiqueta'),
    tipo: z.enum(['texto', 'textarea', 'select', 'numero']).default('texto'),
    requerido: z.boolean().default(false),
    default: z.union([z.string(), z.number()]).optional(),
    ejemplo: z.string().optional(),
    opciones: z.array(z.string().trim().min(1)).optional(),
    ayuda: z.string().optional(),
  })
  .refine((v) => v.tipo !== 'select' || (v.opciones && v.opciones.length > 0), {
    message: 'una variable tipo select necesita opciones',
  })

export const ParteSchema = z.object({
  titulo: z.string().trim().min(1, 'falta el título del paso'),
  cuerpo: z.string().trim().min(1, 'el paso está vacío'),
})

/** Campos que se editan desde la app. */
export const PromptDatosSchema = z
  .object({
    titulo: z.string().trim().min(3, 'título muy corto').max(120),
    descripcion: z.string().trim().min(10, 'descripción muy corta (mín. 10)').max(200, 'descripción muy larga (máx. 200)'),
    categoria: z.enum(CATEGORIAS),
    tags: z.array(z.string().trim().min(1)).max(15).default([]),
    herramientas: z.array(z.string().trim().min(1)).min(1, 'indica al menos una herramienta').max(10),
    estado: z.enum(ESTADOS).default('borrador'),
    variables: z.array(VariableSchema).max(30).default([]),
    partes: z.array(ParteSchema).min(1, 'el prompt necesita al menos un paso').max(10),
    notas: z.string().max(5000).default(''),
  })
  .superRefine((p, ctx) => {
    const declaradas = new Set<string>()
    p.variables.forEach((v, i) => {
      if (declaradas.has(v.key)) ctx.addIssue({ code: 'custom', path: ['variables', i, 'key'], message: `la key "${v.key}" está repetida` })
      declaradas.add(v.key)
    })
    for (const parte of p.partes) {
      for (const m of parte.cuerpo.matchAll(VAR_RE)) {
        if (!declaradas.has(m[1])) {
          ctx.addIssue({ code: 'custom', path: ['partes'], message: `"${parte.titulo}" usa {{${m[1]}}} pero esa variable no está declarada` })
        }
      }
    }
  })

export type PromptDatos = z.infer<typeof PromptDatosSchema>
export type Variable = z.infer<typeof VariableSchema>
export type PromptParte = z.infer<typeof ParteSchema>

export interface Autor {
  uid: string
  nombre: string
}

/** Documento prompts/{id} tal como lo usa la app (fechas ya convertidas a Date). */
export interface Prompt extends PromptDatos {
  id: string
  version: number
  portada: string | null
  creadoPor: Autor
  actualizadoPor: Autor
  creadoEn: Date
  actualizadoEn: Date
}

export type TipoRecurso = (typeof TIPOS_RECURSO)[number]

/** Documento prompts/{id}/recursos/{rid}: material de referencia o ejemplo de resultado. */
export interface Recurso {
  id: string
  tipo: TipoRecurso
  /** imagen/video: /media/<key> servido desde R2. link: URL original. */
  url: string
  /** clave en R2 (solo imagen/video), para poder borrarlo. */
  key: string | null
  /** miniatura (copiada a R2) para links; igual a url en imágenes. */
  thumb: string | null
  titulo: string
  autor: string | null
  /** tiktok | youtube | instagram | web | archivo */
  proveedor: string
  /** URL del reproductor embebible (iframe), si el proveedor lo permite. */
  embed: string | null
  nota: string
  creadoPor: Autor
  creadoEn: Date
}

export type Rol = (typeof ROLES)[number]

/** Documento miembros/{email}. El id del documento es el correo en minúsculas. */
export interface Miembro {
  email: string
  rol: Rol
  nombre: string
  invitadoPor: string
  creadoEn: Date
}
