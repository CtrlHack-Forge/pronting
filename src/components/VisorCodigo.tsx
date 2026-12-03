import { useState, type ReactNode } from 'react'
import { BotonCopiar } from './BotonCopiar.tsx'
import { Icono } from './Icono.tsx'

export type Lenguaje = 'markdown' | 'json' | 'yaml' | 'shell' | 'texto'

/** Adivina el lenguaje por el nombre de archivo o por cómo empieza el contenido. */
export function detectarLenguaje(texto: string, nombre = ''): Lenguaje {
  const ext = nombre.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'md') return 'markdown'
  if (ext === 'json') return 'json'
  if (ext === 'yaml' || ext === 'yml') return 'yaml'
  if (ext === 'sh') return 'shell'
  const t = texto.trimStart()
  if (/^[{[]/.test(t)) return 'json'
  if (/^(#!|\$ )/.test(t)) return 'shell'
  if (/^(---|#{1,6}\s)/m.test(t)) return 'markdown'
  return 'texto'
}

const ETIQUETA: Record<Lenguaje, string> = { markdown: 'Markdown', json: 'JSON', yaml: 'YAML', shell: 'Shell', texto: 'Texto' }

/** Resaltado por línea, sin HTML crudo: devuelve nodos React (a prueba de inyección). */
function resaltar(linea: string, leng: Lenguaje, enBloque: boolean): ReactNode {
  if (!linea) return null
  if (leng === 'markdown') {
    if (enBloque || /^\s*```/.test(linea)) return <span className="tk-codigo">{linea}</span>
    if (/^#{1,6}\s/.test(linea)) return <span className="tk-titulo">{linea}</span>
    if (/^\s*>/.test(linea)) return <span className="tk-cita">{linea}</span>
    if (/^---\s*$/.test(linea)) return <span className="tk-meta">{linea}</span>
    const m = linea.match(/^(\s*(?:[-*+]|\d+[.)])\s)(.*)$/)
    if (m) return <><span className="tk-lista">{m[1]}</span>{m[2]}</>
    return linea
  }
  if (leng === 'shell') {
    if (/^\s*#/.test(linea)) return <span className="tk-comentario">{linea}</span>
    const m = linea.match(/^(\s*\$?\s*)(\S+)(.*)$/)
    return m ? <>{m[1]}<span className="tk-clave">{m[2]}</span>{m[3]}</> : linea
  }
  if (leng === 'json' || leng === 'yaml') {
    if (leng === 'yaml' && /^\s*#/.test(linea)) return <span className="tk-comentario">{linea}</span>
    const partes: ReactNode[] = []
    const re = leng === 'json' ? /("(?:[^"\\]|\\.)*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g : /^(\s*-?\s*)([\w.-]+)(:)|("[^"]*"|'[^']*')|\b(true|false|null)\b/g
    let ultimo = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(linea))) {
      if (m.index > ultimo) partes.push(linea.slice(ultimo, m.index))
      if (leng === 'json') {
        if (m[1]) partes.push(<span key={m.index} className={m[2] ? 'tk-clave' : 'tk-texto'}>{m[1]}</span>, m[2] ?? '')
        else if (m[3]) partes.push(<span key={m.index} className="tk-literal">{m[3]}</span>)
        else partes.push(<span key={m.index} className="tk-numero">{m[4]}</span>)
      } else if (m[2]) partes.push(m[1], <span key={m.index} className="tk-clave">{m[2]}</span>, m[3])
      else if (m[4]) partes.push(<span key={m.index} className="tk-texto">{m[4]}</span>)
      else partes.push(<span key={m.index} className="tk-literal">{m[5]}</span>)
      ultimo = re.lastIndex
    }
    partes.push(linea.slice(ultimo))
    return partes
  }
  return linea
}

export function VisorCodigo({ texto, nombre = '', lenguaje }: { texto: string; nombre?: string; lenguaje?: Lenguaje }) {
  const leng = lenguaje ?? detectarLenguaje(texto, nombre)
  const [ajustar, setAjustar] = useState(true)
  const lineas = texto.replace(/\r/g, '').split('\n')
  let enBloque = false
  return (
    <div className="codigo" role="region" aria-label={`Código${nombre ? ` de ${nombre}` : ''}`}>
      <div className="codigo-barra">
        <span className="codigo-puntos" aria-hidden="true"><i /><i /><i /></span>
        <span className="codigo-nombre">{nombre || ETIQUETA[leng]} · {lineas.length} líneas</span>
        <span className="codigo-barra-acciones">
          <button type="button" className="codigo-boton" aria-pressed={ajustar} onClick={() => setAjustar(!ajustar)} title="Ajustar líneas largas">
            <Icono nombre="ajustar" tamano={16} /> <span>Ajustar líneas</span>
          </button>
          <BotonCopiar texto={texto} etiqueta="Copiar" />
        </span>
      </div>
      <pre className={`codigo-cuerpo ${ajustar ? '' : 'sin-ajuste'}`} tabIndex={0}>
        <code>
          {lineas.map((l, i) => {
            const abre = leng === 'markdown' && /^\s*```/.test(l)
            const nodo = resaltar(l, leng, enBloque && !abre)
            if (abre) enBloque = !enBloque
            return <span key={i} className="codigo-linea">{nodo}{'\n'}</span>
          })}
        </code>
      </pre>
    </div>
  )
}
