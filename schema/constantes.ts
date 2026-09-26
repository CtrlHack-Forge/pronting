/** Constantes compartidas por el schema (build) y la app (cliente). Sin dependencias: no arrastra zod al bundle. */
export const CATEGORIAS = ['imagen', 'carrusel', 'guion', 'texto'] as const
export type Categoria = (typeof CATEGORIAS)[number]

export const ESTADOS = ['borrador', 'probado', 'listo'] as const
export type Estado = (typeof ESTADOS)[number]
