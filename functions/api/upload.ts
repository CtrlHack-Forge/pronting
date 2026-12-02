/**
 * POST /api/upload?prompt=<id>            imagen o video de un prompt   → p/<id>/<uuid>.<ext>
 * POST /api/upload?kit=<id>               imagen o video de skill/plugin → k/<id>/<uuid>.<ext>
 * POST /api/upload?kit=<id>&archivo=<nombre.zip>   adjunto descargable (zip, .skill, .md…)
 *   cuerpo = el archivo (binario). Devuelve { key, url, tipo, tamano, nombre }.
 * DELETE /api/upload?key=<key>   borra de R2 (solo quien lo subió o un admin).
 *
 * El documento en Firestore (…/recursos) lo crea el cliente después, con sus propias reglas.
 */
import { exigirMiembro } from '../_lib/auth.ts'
import { error, json, type Ctx } from '../_lib/env.ts'
import { EXT_ARCHIVO } from '../../schema/constantes.ts'

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Medios que se ven en la página. Nada de SVG/HTML: podrían ejecutar scripts. */
const MEDIOS: Record<string, { ext: string; tipo: 'imagen' | 'video' }> = {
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

/** Nombre seguro para Content-Disposition: sin rutas, comillas ni caracteres de control. */
function nombreSeguro(nombre: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? 'archivo'
  return base.replace(/[\u0000-\u001f"\\;]/g, '').slice(0, 120) || 'archivo'
}

export const onRequestPost = async ({ request, env }: Ctx) => {
  const usuario = await exigirMiembro(request, env)
  if (usuario instanceof Response) return usuario

  const q = new URL(request.url).searchParams
  const promptId = q.get('prompt')
  const kitId = q.get('kit')
  const dueno = promptId ?? kitId ?? ''
  if (!ID_RE.test(dueno) || (promptId && kitId)) return error(400, 'Destino inválido')
  const prefijo = promptId ? 'p' : 'k'

  const tamano = Number(request.headers.get('content-length') ?? 0)
  if (!tamano) return error(411, 'Falta el tamaño del archivo')
  if (tamano > MAX_BYTES) return error(413, 'El archivo pasa de 95 MB')
  if (!request.body) return error(400, 'Archivo vacío')

  const meta = { uid: usuario.uid, email: usuario.email }
  const nombreArchivo = q.get('archivo')

  if (nombreArchivo !== null) {
    const nombre = nombreSeguro(nombreArchivo)
    const ext = nombre.includes('.') ? nombre.split('.').pop()!.toLowerCase() : ''
    if (!(EXT_ARCHIVO as readonly string[]).includes(ext)) {
      return error(415, `Extensión no permitida (.${ext || '?'}). Usa: ${EXT_ARCHIVO.map((e) => '.' + e).join(', ')}`)
    }
    const key = `${prefijo}/${dueno}/${crypto.randomUUID()}.${ext}`
    await env.MEDIA.put(key, request.body, {
      httpMetadata: {
        // Siempre como descarga y sin tipo ejecutable: el navegador nunca lo abre como página.
        contentType: 'application/octet-stream',
        contentDisposition: `attachment; filename="${nombre.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
        cacheControl: 'public, max-age=31536000, immutable',
      },
      customMetadata: { ...meta, nombre },
    })
    return json({ key, url: `/media/${key}`, tipo: 'archivo', tamano, nombre }, 201)
  }

  const mime = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  const info = MEDIOS[mime]
  if (!info) return error(415, `Tipo no permitido (${mime || 'desconocido'}). Usa PNG, JPG, WEBP, GIF, AVIF, MP4, WEBM o MOV.`)

  const key = `${prefijo}/${dueno}/${crypto.randomUUID()}.${info.ext}`
  await env.MEDIA.put(key, request.body, {
    httpMetadata: { contentType: mime, cacheControl: 'public, max-age=31536000, immutable' },
    customMetadata: meta,
  })
  return json({ key, url: `/media/${key}`, tipo: info.tipo, tamano }, 201)
}

export const onRequestDelete = async ({ request, env }: Ctx) => {
  const usuario = await exigirMiembro(request, env)
  if (usuario instanceof Response) return usuario

  const key = new URL(request.url).searchParams.get('key') ?? ''
  if (!/^([pk]\/[a-z0-9-]+|thumbs)\/[0-9a-f-]{36}\.[a-z0-9]{2,6}$/.test(key)) return error(400, 'Clave inválida')

  const obj = await env.MEDIA.head(key)
  if (!obj) return json({ ok: true }) // ya no existe: nada que hacer
  if (obj.customMetadata?.uid !== usuario.uid && usuario.rol !== 'admin') {
    return error(403, 'Solo quien lo subió o un admin puede borrarlo')
  }
  await env.MEDIA.delete(key)
  return json({ ok: true })
}
