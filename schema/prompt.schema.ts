import { z } from 'zod'

/**
 * Contrato de un prompt. Lo usan:
 *  - el editor (valida antes de guardar en Firestore),
 *  - tools/seed.ts (valida los .md semilla antes de migrarlos).
 * Las reglas de firestore.rules repiten los límites básicos: si cambias algo aquí, revísalas.
 */

import { ESTADOS, VISTAS, ID_RE, ORIGENES_KIT, ROLES, TIPOS_KIT, TIPOS_RECURSO, VAR_RE } from './constantes.ts'
export { CATEGORIAS, ESTADOS, ID_RE, ORIGENES_KIT, ROLES, TIPOS_KIT, TIPOS_RECURSO, VAR_RE, type Categoria, type Estado, type OrigenKit, type TipoKit } from './constantes.ts'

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
    categoria: z.string().regex(ID_RE, 'elige una categoría'),
    tags: z.array(z.string().trim().min(1)).max(15).default([]),
    herramientas: z.array(z.string().trim().min(1)).min(1, 'indica al menos una herramienta').max(10),
    estado: z.enum(ESTADOS).default('borrador'),
    variables: z.array(VariableSchema).max(30).default([]),
    partes: z.array(ParteSchema).min(1, 'el prompt necesita al menos un paso').max(10),
    notas: z.string().max(5000).default(''),
    /** vista previa como texto o como bloque de código */
    vista: z.enum(VISTAS).default('texto'),
    vistaHtml: z.string().max(100_000).default(''),
    /** ids de skills/plugins (colección kits) que este prompt necesita */
    requiere: z.array(z.string().regex(ID_RE)).max(10).default([]),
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

/** Documento {prompts|kits}/{id}/recursos/{rid}: referencias, ejemplos de resultado y adjuntos descargables. */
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
  /** solo adjuntos: tamaño en bytes */
  tamano: number | null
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

/** Documento categorias/{id}: categorías creadas por el equipo (además de las fijas). */
export interface CategoriaDoc {
  id: string
  nombre: string
  /** índice de color 0..7 */
  color: number
  orden: number
}

/** Documento invitaciones/{token}: link de un solo uso. El id ES el secreto del link. */
export interface Invitacion {
  token: string
  rol: Rol
  nota: string
  creadoPor: Autor
  creadoEn: Date
  expira: Date
  usada: boolean
  usadaPor: string | null
  usadaEn: Date | null
}

// ---------------- Skills y plugins ----------------

/** Campos editables de una skill o plugin (colección kits). */
export const KitDatosSchema = z.object({
  tipo: z.enum(TIPOS_KIT),
  origen: z.enum(ORIGENES_KIT),
  nombre: z.string().trim().min(2, 'nombre muy corto').max(80),
  descripcion: z.string().trim().min(10, 'descripción muy corta (mín. 10)').max(200, 'descripción muy larga (máx. 200)'),
  plataformas: z.array(z.string().trim().min(1)).min(1, 'indica al menos una plataforma').max(10),
  tags: z.array(z.string().trim().min(1)).max(15).default([]),
  estado: z.enum(ESTADOS).default('borrador'),
  paraQue: z.string().trim().min(10, 'explica para qué sirve (mín. 10)').max(3000),
  comoFunciona: z.string().trim().max(5000).default(''),
  comoSeUsa: z.string().trim().min(10, 'explica cómo se usa (mín. 10)').max(5000),
  instalacion: z.string().trim().max(2000).default(''),
  enlace: z.union([z.literal(''), z.string().trim().url('el enlace no es una URL válida').max(500)]).default(''),
  /** Contenido propio: SKILL.md, manifest, config… (vacío para los de terceros) */
  contenido: z.string().max(100_000, 'el contenido pasa de 100.000 caracteres').default(''),
  vistaHtml: z.string().max(100_000).default(''),
})

export type KitDatos = z.infer<typeof KitDatosSchema>

export interface Kit extends KitDatos {
  id: string
  version: number
  portada: string | null
  creadoPor: Autor
  actualizadoPor: Autor
  creadoEn: Date
  actualizadoEn: Date
}
