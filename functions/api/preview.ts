/**
 * POST /api/preview   { url }
 *   → { proveedor, url, titulo, autor, thumb, embed }
 *
 * - TikTok y YouTube: usa su oEmbed público (título, autor, miniatura).
 * - Instagram: arma el embed oficial (/embed/) y, si se puede, lee Open Graph.
 * - Cualquier otra web: lee Open Graph (og:title, og:image).
 * La miniatura se COPIA a R2: las URLs de miniatura de TikTok/Instagram caducan.
 */
import { exigirMiembro, type Usuario } from '../_lib/auth.ts'
import { error, json, type Ctx, type Env } from '../_lib/env.ts'
import {
  embedDe,
  esCorto,
  extensionDeImagen,
  idTikTok,
  leerOpenGraph,
  proveedorDe,
  validarUrl,
  type Proveedor,
} from '../_lib/links.ts'

const UA = 'Mozilla/5.0 (compatible; ProntingBot/1.0; +https://pronting.pages.dev)'
const TIMEOUT = 8000
const MAX_HTML = 400_000
const MAX_THUMB = 5 * 1024 * 1024

interface OEmbed {
  title?: string
  author_name?: string
  thumbnail_url?: string
  embed_product_id?: string
}

async function oembed(endpoint: string): Promise<OEmbed | null> {
  try {
    const r = await fetch(endpoint, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT) })
    return r.ok ? ((await r.json()) as OEmbed) : null
  } catch {
    return null
  }
}

async function htmlDe(url: URL): Promise<string | null> {
  try {
    const r = await fetch(url, {
      headers: { 'user-agent': UA, accept: 'text/html', 'accept-language': 'es,en;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT),
    })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('text/html') || !r.body) return null
    // Leer solo el principio: las etiquetas <meta> están en el <head>.
    const lector = r.body.getReader()
    const dec = new TextDecoder()
    let html = ''
    while (html.length < MAX_HTML) {
      const { value, done } = await lector.read()
      if (done) break
      html += dec.decode(value, { stream: true })
      if (html.includes('</head>')) break
    }
    lector.cancel().catch(() => {})
    return html
  } catch {
    return null
  }
}

/** Descarga la miniatura y la guarda en R2. Devuelve /media/thumbs/<uuid>.<ext> o null. */
async function copiarMiniatura(env: Env, usuario: Usuario, origen: string | null | undefined): Promise<string | null> {
  if (!origen) return null
  const url = validarUrl(origen)
  if (!url) return null
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(TIMEOUT) })
    const ext = extensionDeImagen(r.headers.get('content-type') ?? '')
    if (!r.ok || !ext) return null
    const datos = await r.arrayBuffer()
    if (datos.byteLength === 0 || datos.byteLength > MAX_THUMB) return null
    const key = `thumbs/${crypto.randomUUID()}.${ext}`
    await env.MEDIA.put(key, datos, {
      httpMetadata: { contentType: r.headers.get('content-type')!, cacheControl: 'public, max-age=31536000, immutable' },
      customMetadata: { uid: usuario.uid, email: usuario.email },
    })
    return `/media/${key}`
  } catch {
    return null
  }
}

export const onRequestPost = async ({ request, env }: Ctx) => {
  const usuario = await exigirMiembro(request, env)
  if (usuario instanceof Response) return usuario

  let cuerpo: { url?: unknown }
  try {
    cuerpo = await request.json()
  } catch {
    return error(400, 'Cuerpo inválido')
  }
  let url = validarUrl(String(cuerpo.url ?? ''))
  if (!url) return error(400, 'URL inválida')

  // Links cortos (vm.tiktok.com, youtu.be…): seguir la redirección para ver el destino real.
  if (esCorto(url)) {
    try {
      const r = await fetch(url, { method: 'GET', redirect: 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(TIMEOUT) })
      const final = validarUrl(r.url)
      if (final) url = final
      r.body?.cancel().catch(() => {})
    } catch {
      /* nos quedamos con la URL corta */
    }
  }

  const proveedor: Proveedor = proveedorDe(url)
  let titulo: string | null = null
  let autor: string | null = null
  let thumbOrigen: string | null = null
  let idExtra: string | null = null

  if (proveedor === 'tiktok') {
    const o = await oembed(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url.toString())}`)
    titulo = o?.title || null
    autor = o?.author_name || null
    thumbOrigen = o?.thumbnail_url || null
    idExtra = o?.embed_product_id || idTikTok(url)
  } else if (proveedor === 'youtube') {
    const o = await oembed(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url.toString())}`)
    titulo = o?.title || null
    autor = o?.author_name || null
    thumbOrigen = o?.thumbnail_url || null
  }

  // Instagram, webs y cualquier proveedor cuyo oEmbed no respondió: Open Graph.
  if (!titulo || !thumbOrigen) {
    const html = await htmlDe(url)
    if (html) {
      const og = leerOpenGraph(html, url)
      titulo ||= og.titulo
      thumbOrigen ||= og.imagen
      autor ||= proveedor === 'web' ? og.sitio : null
    }
  }

  const thumb = await copiarMiniatura(env, usuario, thumbOrigen)

  return json({
    proveedor,
    url: url.toString(),
    titulo: (titulo || url.hostname).slice(0, 300),
    autor: autor ? autor.slice(0, 120) : null,
    thumb,
    embed: embedDe(proveedor, url, idExtra),
  })
}
