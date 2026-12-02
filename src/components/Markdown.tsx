import { marked } from 'marked'

/** El documento se aísla para que el HTML incluido en Markdown no ejecute scripts. */
export function Markdown({ texto }: { texto: string }) {
  const cabecera = texto.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/)
  const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const metadatos = cabecera ? `<pre class="metadatos"><code>${escapar(cabecera[1])}</code></pre>` : ''
  const contenido = marked.parse(cabecera ? texto.slice(cabecera[0].length) : texto, { async: false, gfm: true })
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>
    * { box-sizing: border-box }
    body { margin: 0; padding: 28px 32px; color: #1f2328; background: #fff; font: 16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; overflow-wrap: anywhere }
    h1, h2, h3, h4, h5, h6 { line-height: 1.25; margin: 1.5em 0 .6em; font-weight: 600 }
    h1 { font-size: 2em } h2 { font-size: 1.5em }
    h1, h2 { border-bottom: 1px solid #d1d9e0; padding-bottom: .3em }
    body > :first-child { margin-top: 0 }
    p, ul, ol, blockquote, pre, table { margin: 0 0 16px }
    li + li { margin-top: .25em } li > ul, li > ol { margin-bottom: 0 }
    a { color: #0969da } img { max-width: 100% }
    code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 85%; background: #eff1f3; border-radius: 4px; padding: .2em .4em }
    pre { overflow: auto; background: #f6f8fa; padding: 16px; border-radius: 6px; line-height: 1.5 }
    pre code { background: none; padding: 0; font-size: 85% }
    .metadatos { border: 1px solid #d1d9e0; color: #59636e }
    blockquote { border-left: .25em solid #d1d9e0; padding: 0 1em; color: #59636e; margin-left: 0 }
    table { display: block; max-width: 100%; overflow: auto; border-collapse: collapse }
    td, th { border: 1px solid #d1d9e0; padding: 6px 13px } tr:nth-child(2n) { background: #f6f8fa }
    hr { border: 0; border-top: 4px solid #d1d9e0; margin: 24px 0 }
    @media (max-width: 600px) { body { padding: 18px } }
  </style></head><body>${metadatos}${contenido}</body></html>`
  return <iframe className="markdown-frame" title="Documento Markdown" sandbox="" referrerPolicy="no-referrer" srcDoc={html} />
}
