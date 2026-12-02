/** Constantes compartidas por el schema (build) y la app (cliente). Sin dependencias: no arrastra zod al bundle. */
export const CATEGORIAS = ['imagen', 'carrusel', 'guion', 'texto'] as const
export type Categoria = (typeof CATEGORIAS)[number]

export const ESTADOS = ['borrador', 'probado', 'listo'] as const
export type Estado = (typeof ESTADOS)[number]

export const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const VAR_RE = /\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g

export const TIPOS_RECURSO = ['imagen', 'video', 'link'] as const
export const ROLES = ['admin', 'miembro'] as const
