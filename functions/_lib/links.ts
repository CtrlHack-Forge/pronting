/**
 * Utilidades puras (sin APIs de Cloudflare) para reconocer links y armar sus embeds.
 * Se prueban con `npm test`.
 */

export type Proveedor = 'tiktok' | 'youtube' | 'instagram' | 'web'

/** Dominios de links cortos que hay que seguir (redirect) para saber a dónde apuntan. */
const CORTOS = new Set(['vm.tiktok.com', 'vt.tiktok.com', 'youtu.be', 'instagr.am'])

export function validarUrl(entrada: string): URL | null {
  let url: URL
  try {
    url = new URL(entrada.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.toLowerCase()
  // Nada de IPs ni hosts internos: el servidor no debe usarse para explorar redes.
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return null
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':') || host.startsWith('[')) return null
  if (!host.includes('.')) return null
  url.hash = ''
  return url
}

export function esCorto(url: URL): boolean {
  const h = url.hostname.toLowerCase()
  return CORTOS.has(h) || (h.endsWith('tiktok.com') && url.pathname.startsWith('/t/'))
}

export function proveedorDe(url: URL): Proveedor {
  const h = url.hostname.toLowerCase().replace(/^www\.|^m\./, '')
  if (h === 'tiktok.com' || h.endsWith('.tiktok.com')) return 'tiktok'
  if (h === 'youtube.com' || h === 'youtu.be' || h === 'youtube-nocookie.com' || h === 'music.youtube.com') return 'youtube'
  if (h === 'instagram.com' || h === 'instagr.am') return 'instagram'
  return 'web'
}

export function idTikTok(url: URL): string | null {
  return url.pathname.match(/\/(?:video|photo)\/(\d{8,25})/)?.[1] ?? null
}

export function idYouTube(url: URL): string | null {
  const h = url.hostname.replace(/^www\.|^m\./, '')
  if (h === 'youtu.be') return url.pathname.slice(1).split('/')[0] || null
  const v = url.searchParams.get('v')
  if (v) return v
  return url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{6,20})/)?.[1] ?? null
}

/** Código de un post o reel de Instagram: /p/<code>/, /reel/<code>/, /tv/<code>/ */
export function codigoInstagram(url: URL): { tipo: string; codigo: string } | null {
  const m = url.pathname.match(/\/(p|reel|reels|tv)\/([\w-]{5,40})/)
  return m ? { tipo: m[1] === 'reels' ? 'reel' : m[1], codigo: m[2] } : null
}

export function embedDe(proveedor: Proveedor, url: URL, idExtra?: string | null): string | null {
  switch (proveedor) {
    case 'tiktok': {
      const id = idExtra || idTikTok(url)
      return id ? `https://www.tiktok.com/player/v1/${id}?rel=0&description=1` : null
    }
    case 'youtube': {
      const id = idYouTube(url)
      return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null
    }
    case 'instagram': {
      const c = codigoInstagram(url)
      return c ? `https://www.instagram.com/${c.tipo}/${c.codigo}/embed/` : null
    }
    default:
      return null
  }
}

function decodificar(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim()
}

function meta(html: string, ...nombres: string[]): string | null {
  for (const n of nombres) {
    const esc = n.replace(/[.:]/g, (c) => `\\${c}`)
    // <meta property="og:title" content="..."> en cualquier orden de atributos
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${esc}["'][^>]*content=["']([^"']*)["']`, 'i')
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${esc}["']`, 'i')
    const m = html.match(re1) ?? html.match(re2)
    if (m?.[1]) return decodificar(m[1])
  }
  return null
}

/** Lee título, imagen y sitio de las etiquetas Open Graph / Twitter / <title>. */
export function leerOpenGraph(html: string, base: URL): { titulo: string | null; imagen: string | null; sitio: string | null } {
  const titulo = meta(html, 'og:title', 'twitter:title') ?? (html.match(/<title[^>]*>([^<]{1,300})<\/title>/i)?.[1] ? decodificar(html.match(/<title[^>]*>([^<]{1,300})<\/title>/i)![1]) : null)
  let imagen = meta(html, 'og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src')
  if (imagen) {
    try {
      imagen = new URL(imagen, base).toString()
    } catch {
      imagen = null
    }
  }
  return { titulo, imagen, sitio: meta(html, 'og:site_name') }
}

export function extensionDeImagen(mime: string): string | null {
  const m: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/avif': 'avif',
  }
  return m[mime.split(';')[0].trim().toLowerCase()] ?? null
}
