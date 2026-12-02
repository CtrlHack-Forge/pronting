import { marked } from 'marked'

export function Markdown({ texto }: { texto: string }) {
  const contenido = marked.parse(texto, { async: false })
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>body{font:16px/1.6 system-ui,sans-serif;margin:20px;color:#25252a;overflow-wrap:anywhere}pre{overflow:auto;background:#f3f3f3;padding:12px;border-radius:6px}code{font-family:monospace}blockquote{border-left:3px solid #aaa;margin-left:0;padding-left:16px;color:#555}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px}</style></head><body>${contenido}</body></html>`
  return <iframe className="markdown-frame" title="Texto con formato Markdown" sandbox="" referrerPolicy="no-referrer" srcDoc={html} />
}
