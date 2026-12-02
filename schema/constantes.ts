/** Constantes compartidas por el schema (build) y la app (cliente). Sin dependencias: no arrastra zod al bundle. */
/** Categorías fijas (siempre existen). Las demás las crea un admin en la colección categorias. */
export const CATEGORIAS = ['imagen', 'carrusel', 'guion', 'texto'] as const
export type CategoriaFija = (typeof CATEGORIAS)[number]
/** id de cualquier categoría (fija o creada). */
export type Categoria = string
/** Cantidad de colores disponibles para categorías nuevas (--cat-0 … --cat-7 en styles.css). */
export const COLORES_CATEGORIA = 8
/** Vencimientos posibles de un link de invitación, en días. */
export const DIAS_INVITACION = [1, 7, 30] as const

/** Cómo se muestra la vista previa: texto normal o bloque de código (prompts técnicos, Markdown para Claude Code…). */
export const VISTAS = ['texto', 'codigo'] as const
export type Vista = (typeof VISTAS)[number]

export const ESTADOS = ['borrador', 'probado', 'listo'] as const
export type Estado = (typeof ESTADOS)[number]

export const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const VAR_RE = /\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g

export const TIPOS_RECURSO = ['imagen', 'video', 'link', 'archivo'] as const

/** Adjuntos descargables (skills, plugins, configs). Se sirven SIEMPRE como descarga. */
export const EXT_ARCHIVO = ['zip', 'skill', 'plugin', 'md', 'txt', 'json', 'yaml', 'yml', 'toml', 'tgz', 'gz'] as const
export const ROLES = ['admin', 'miembro'] as const

/** Skills y plugins: herramientas que algunos prompts necesitan. */
export const TIPOS_KIT = ['skill', 'plugin'] as const
export type TipoKit = (typeof TIPOS_KIT)[number]
export const ORIGENES_KIT = ['propio', 'tercero'] as const
export type OrigenKit = (typeof ORIGENES_KIT)[number]

/** Opciones sugeridas en los editores (se pueden agregar otras). */
export const HERRAMIENTAS_SUGERIDAS = [
  'chatgpt', 'claude', 'gemini', 'copilot', 'perplexity', 'midjourney', 'ideogram', 'leonardo', 'flux',
  'runway', 'kling', 'capcut', 'canva', 'suno', 'elevenlabs',
] as const
export const TAGS_SUGERIDOS = [
  'instagram', 'tiktok', 'youtube', 'linkedin', 'facebook', 'marketing', 'ventas', 'branding', 'producto',
  'e-commerce', 'educativo', 'fotografia', 'video', 'copywriting', 'seo', 'diseño', 'documentos', 'academico', 'clientes',
] as const
export const PLATAFORMAS_SUGERIDAS = [
  'claude', 'claude code', 'chatgpt', 'gemini', 'cursor', 'vs code', 'figma', 'notion', 'canva', 'n8n', 'zapier',
] as const
export const TAGS_KIT_SUGERIDOS = [
  'diseño', 'desarrollo', 'documentos', 'ventas', 'marketing', 'datos', 'automatizacion', 'investigacion', 'video', 'imagen',
] as const
