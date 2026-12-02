/**
 * POST /api/upload?prompt=<id>   cuerpo = el archivo (binario), Content-Type = su tipo MIME
 *   → sube a R2 en p/<id>/<uuid>.<ext> y devuelve { key, url, tipo, tamano }.
 * DELETE /api/upload?key=<key>
 *   → borra el archivo de R2 (solo quien lo subió o un admin).
 *
 * El documento en Firestore (prompts/{id}/recursos) lo crea el cliente después,
 * con sus propias reglas de seguridad.
 */
import { exigirMiembro } from '../_lib/auth.ts'
import { error, json, type Ctx } from '../_lib/env.ts'

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Tipos permitidos → extensión. Nada de SVG/HTML: podrían ejecutar scripts. */
const TIPOS: Record<string, { ext: string; tipo: 'imagen' | 'video' }> = {
  'image/png': { ext: 'png', tipo: 'imagen' },
  'image/jpeg': { ext: 'jpg', tipo: 'imagen' },
  'image/webp': { ext: 'webp', tipo: 'imagen' },
  'image/gif': { ext: 'gif', tipo: 'imagen' },
  'image/avif': { ext: 'avif', tipo: 'imagen' },
  'video/mp4': { ext: 'mp4', tipo: 'video' },
  'video/webm': { ext: 'webm', tipo: 'video' },
  'video/quicktime': { ext: 'mov', tipo: 'video' },
}

/** Cloudflare corta cuerpos de más de 100 MB en el plan gratis. */
const MAX_BYTES = 95 * 1024 * 1024

export const onRequestPost = async ({ request, env }: Ctx) => {
  const usuario = await exigirMiembro(request, env)
  if (usuario instanceof Response) return usuario

  const promptId = new URL(request.url).searchParams.get('prompt') ?? ''
  if (!ID_RE.test(promptId)) return error(400, 'Prompt inválido')

  const mime = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  const info = TIPOS[mime]
  if (!info) return error(415, `Tipo no permitido (${mime || 'desconocido'}). Usa PNG, JPG, WEBP, GIF, AVIF, MP4, WEBM o MOV.`)

  const tamano = Number(request.headers.get('content-length') ?? 0)
  if (!tamano) return error(411, 'Falta el tamaño del archivo')
  if (tamano > MAX_BYTES) return error(413, 'El archivo pasa de 95 MB')
  if (!request.body) return error(400, 'Archivo vacío')

  const key = `p/${promptId}/${crypto.randomUUID()}.${info.ext}`
  await env.MEDIA.put(key, request.body, {
    httpMetadata: { contentType: mime, cacheControl: 'public, max-age=31536000, immutable' },
    customMetadata: { uid: usuario.uid, email: usuario.email },
  })

  return json({ key, url: `/media/${key}`, tipo: info.tipo, tamano }, 201)
}

export const onRequestDelete = async ({ request, env }: Ctx) => {
  const usuario = await exigirMiembro(request, env)
  if (usuario instanceof Response) return usuario

  const key = new URL(request.url).searchParams.get('key') ?? ''
  if (!/^(p\/[a-z0-9-]+|thumbs)\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/.test(key)) return error(400, 'Clave inválida')

  const obj = await env.MEDIA.head(key)
  if (!obj) return json({ ok: true }) // ya no existe: nada que hacer
  if (obj.customMetadata?.uid !== usuario.uid && usuario.rol !== 'admin') {
    return error(403, 'Solo quien lo subió o un admin puede borrarlo')
  }
  await env.MEDIA.delete(key)
  return json({ ok: true })
}
