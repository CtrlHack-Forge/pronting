import { useCallback, useEffect, useRef, useState } from 'react'
import { marked } from 'marked'
import { Icono } from './Icono.tsx'

/**
 * Documento Markdown aislado en un iframe.
 *
 * Seguridad: sandbox SIN allow-scripts y CSP sin script-src → nada del documento se ejecuta
 * (ni <script>, ni onerror=…, ni javascript:). allow-same-origin solo sirve para que la app
 * mida la altura y arme el índice leyendo el DOM; el documento no puede hacer nada por sí mismo.
 * Los enlaces abren en pestaña nueva (allow-popups) con noopener.
 */
const TOKENS = ['--superficie', '--superficie-2', '--borde', '--texto', '--texto-sutil', '--acento', '--codigo-bg', '--codigo-texto', '--fuente', '--mono'] as const

function leerTokens(): string {
  const cs = getComputedStyle(document.documentElement)
  return TOKENS.map((t) => `${t}:${cs.getPropertyValue(t)}`).join(';')
}

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function armarHtml(texto: string, tokens: string, oscuro: boolean) {
  const cabecera = texto.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/)
  const metadatos = cabecera ? `<pre class="metadatos"><code>${escapar(cabecera[1])}</code></pre>` : ''
  const contenido = marked.parse(cabecera ? texto.slice(cabecera[0].length) : texto, { async: false, gfm: true })
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<base target="_blank"><style>
:root{${tokens};color-scheme:${oscuro ? 'dark' : 'light'}}
*{box-sizing:border-box}
html,body{margin:0;overflow:hidden}
body{padding:4px 2px 8px;color:var(--texto);background:var(--superficie);font:16px/1.7 var(--fuente);overflow-wrap:anywhere;max-width:76ch}
h1,h2,h3,h4,h5,h6{line-height:1.25;margin:1.8em 0 .6em;font-weight:650;letter-spacing:-.01em;scroll-margin-top:12px}
h1{font-size:1.7em}h2{font-size:1.35em;padding-bottom:.3em;border-bottom:1px solid var(--borde)}h3{font-size:1.12em}h4{font-size:1em;color:var(--texto-sutil)}
body>:first-child{margin-top:0}
p,ul,ol,blockquote,pre,table{margin:0 0 1em}
ul,ol{padding-left:1.4em}li+li{margin-top:.3em}li>ul,li>ol{margin:.3em 0 0}li::marker{color:var(--texto-sutil)}
a{color:var(--acento);text-underline-offset:3px}
img{max-width:100%;border-radius:8px}
strong{font-weight:650}
code{font-family:var(--mono);font-size:.86em;background:var(--superficie-2);border:1px solid var(--borde);border-radius:5px;padding:.1em .35em}
pre{overflow:auto;background:var(--codigo-bg);color:var(--codigo-texto);padding:14px 16px;border-radius:8px;line-height:1.55;font-size:.9em}
pre code{background:none;border:0;padding:0;font-size:inherit;color:inherit}
.metadatos{background:var(--superficie-2);color:var(--texto-sutil);border:1px solid var(--borde);position:relative;padding-top:28px}
.metadatos::before{content:"Metadatos";position:absolute;top:8px;left:16px;font:600 .7em var(--fuente);text-transform:uppercase;letter-spacing:.08em}
blockquote{border-left:3px solid var(--acento);padding:.2em 1em;color:var(--texto-sutil);margin-left:0;background:var(--superficie-2);border-radius:0 6px 6px 0}
table{display:block;max-width:100%;overflow:auto;border-collapse:collapse;font-size:.94em}
th{text-align:left;background:var(--superficie-2);font-weight:650}
td,th{border:1px solid var(--borde);padding:7px 12px;vertical-align:top;overflow-wrap:normal;min-width:9ch}
hr{border:0;border-top:1px solid var(--borde);margin:2em 0}
input[type=checkbox]{margin-right:.4em}
</style></head><body>${metadatos}${contenido}</body></html>`
}

interface Titulo {
  id: string
  texto: string
  nivel: number
}

/** Índice: aparece con 3 o más títulos (h1–h3). */
const MIN_TITULOS_INDICE = 3

export function Markdown({ texto, indice = true }: { texto: string; indice?: boolean }) {
  const marco = useRef<HTMLIFrameElement>(null)
  const [titulos, setTitulos] = useState<Titulo[]>([])
  const [esquema, setEsquema] = useState(() => (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro'))
  const [html, setHtml] = useState('')
  const observador = useRef<ResizeObserver | null>(null)
  useEffect(() => () => observador.current?.disconnect(), [])

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const cambio = () => setEsquema(mq.matches ? 'oscuro' : 'claro')
    mq.addEventListener('change', cambio)
    return () => mq.removeEventListener('change', cambio)
  }, [])

  useEffect(() => {
    setHtml(armarHtml(texto, leerTokens(), esquema === 'oscuro'))
  }, [texto, esquema])

  const alCargar = useCallback(() => {
    const doc = marco.current?.contentDocument
    if (!doc?.body) return
    // Enlaces: siempre fuera, sin acceso a esta ventana.
    doc.querySelectorAll('a[href]').forEach((a) => a.setAttribute('rel', 'noopener noreferrer'))
    // Títulos con id para el índice.
    const encontrados: Titulo[] = []
    doc.querySelectorAll('h1, h2, h3').forEach((h, i) => {
      h.id = `t-${i}`
      encontrados.push({ id: h.id, texto: h.textContent ?? '', nivel: Number(h.tagName[1]) })
    })
    setTitulos(encontrados)
    // Altura = contenido: sin doble barra de desplazamiento.
    const ajustar = () => {
      // Se mide el body (no el <html>, que nunca baja de la altura actual del iframe).
      if (marco.current) marco.current.style.height = `${Math.ceil(doc.body.getBoundingClientRect().bottom) + 8}px`
    }
    ajustar()
    observador.current?.disconnect()
    observador.current = new ResizeObserver(ajustar)
    observador.current.observe(doc.body)
  }, [])

  function ir(id: string) {
    const h = marco.current?.contentDocument?.getElementById(id)
    if (!h || !marco.current) return
    const y = marco.current.getBoundingClientRect().top + window.scrollY + h.offsetTop - 80
    window.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  const conIndice = indice && titulos.length >= MIN_TITULOS_INDICE
  return (
    <div className={conIndice ? 'documento con-indice' : 'documento'}>
      {conIndice && (
        <nav className="documento-indice" aria-label="Índice del documento">
          <p className="documento-indice-titulo"><Icono nombre="indice" tamano={16} /> En este documento</p>
          <ol>
            {titulos.map((t) => (
              <li key={t.id} className={`nivel-${t.nivel}`}>
                <button type="button" onClick={() => ir(t.id)}>{t.texto}</button>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <iframe
        ref={marco}
        className="markdown-frame"
        title="Documento Markdown"
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer"
        srcDoc={html}
        onLoad={alCargar}
      />
    </div>
  )
}
