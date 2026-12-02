/**
 * GET /media/<key>  → sirve un archivo de R2.
 *
 * Soporta Range (necesario para adelantar videos) y ETag (caché del navegador).
 * No pide sesión: <img> y <video> no pueden mandar el token. La protección es que
 * las claves llevan un UUID imposible de adivinar y solo se conocen desde la app.
 */
import type { Ctx } from '../_lib/env.ts'

export const onRequestGet = async ({ request, env, params }: Ctx<'path'>) => {
  const partes = Array.isArray(params.path) ? params.path : [params.path]
  const key = partes.join('/')
  if (!key || key.includes('..')) return new Response('No encontrado', { status: 404 })

  const obj = await env.MEDIA.get(key, { range: request.headers, onlyIf: request.headers })
  if (!obj) return new Response('No encontrado', { status: 404 })

  const headers = new Headers()
  obj.writeHttpMetadata(headers)
  headers.set('etag', obj.httpEtag)
  headers.set('accept-ranges', 'bytes')
  headers.set('x-content-type-options', 'nosniff')

  // onlyIf no se cumplió (If-None-Match coincide): el navegador ya lo tiene.
  if (!('body' in obj)) return new Response(null, { status: 304, headers })

  const rango = obj.range as { offset?: number; length?: number; suffix?: number } | undefined
  if (rango && request.headers.has('range')) {
    let inicio: number
    let fin: number
    if (rango.suffix !== undefined) {
      inicio = obj.size - rango.suffix
      fin = obj.size - 1
    } else {
      inicio = rango.offset ?? 0
      fin = rango.length !== undefined ? inicio + rango.length - 1 : obj.size - 1
    }
    headers.set('content-range', `bytes ${inicio}-${fin}/${obj.size}`)
    headers.set('content-length', String(fin - inicio + 1))
    return new Response(obj.body, { status: 206, headers })
  }

  headers.set('content-length', String(obj.size))
  return new Response(obj.body, { status: 200, headers })
}
