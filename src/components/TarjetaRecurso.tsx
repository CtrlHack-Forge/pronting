import type { CSSProperties, ReactNode } from 'react'
import { haceCuanto } from '../lib/datos.ts'
import { Icono, type NombreIcono } from './Icono.tsx'

export type TipoRecurso = 'prompt' | 'skill' | 'plugin'

const TIPO: Record<TipoRecurso, { etiqueta: string; icono: NombreIcono; accion: string }> = {
  prompt: { etiqueta: 'Prompt', icono: 'prompt', accion: 'Usar prompt' },
  skill: { etiqueta: 'Skill', icono: 'skill', accion: 'Ver ficha' },
  plugin: { etiqueta: 'Plugin', icono: 'plugin', accion: 'Ver ficha' },
}

/** Cuántas plataformas se muestran como chip antes de resumir con "+N". */
const MAX_PLATAFORMAS = 3

export interface TarjetaRecursoProps {
  tipo: TipoRecurso
  href: string
  onAbrir: () => void
  titulo: string
  descripcion: string
  /** Clase que define --c (color de categoría o del tipo de kit). */
  claseColor: string
  /** Categoría del prompt u origen del kit. Va como texto, nunca solo color. */
  categoria?: string
  estado: { clase: string; etiqueta: string }
  plataformas: string[]
  version: number
  actualizadoEn: Date
  portada: string | null
  /** Datos secundarios cortos ("3 pasos", "usado en 2 prompts"). */
  extra?: string[]
  /** Botón superpuesto (favorito). Va fuera del enlace para no anidar controles. */
  accesorio?: ReactNode
  style?: CSSProperties
}

export function TarjetaRecurso(p: TarjetaRecursoProps) {
  const t = TIPO[p.tipo]
  const visibles = p.plataformas.slice(0, MAX_PLATAFORMAS)
  const resto = p.plataformas.length - visibles.length
  return (
    <li className={`tarjeta tarjeta-${p.tipo} ${p.claseColor}`} style={p.style}>
      <a href={p.href} className="tarjeta-link" onClick={(e) => { e.preventDefault(); p.onAbrir() }}>
        {p.portada ? (
          <img className="miniatura" src={p.portada} alt="" loading="lazy" decoding="async" />
        ) : (
          <div className="tarjeta-banda" aria-hidden="true">
            <span className="tarjeta-icono"><Icono nombre={t.icono} tamano={22} /></span>
          </div>
        )}
        <div className="tarjeta-cuerpo">
          <div className="meta">
            <span className="tipo-recurso"><Icono nombre={t.icono} tamano={14} />{t.etiqueta}</span>
            {p.categoria && <span className="etiqueta">{p.categoria}</span>}
            <span className={`estado ${p.estado.clase}`}>{p.estado.etiqueta}</span>
          </div>
          <h2>{p.titulo}</h2>
          {p.descripcion && <p className="tarjeta-desc">{p.descripcion}</p>}
          {p.plataformas.length > 0 && (
            <ul className="plataformas" aria-label="Plataformas compatibles">
              {visibles.map((x) => <li key={x}>{x}</li>)}
              {resto > 0 && <li title={p.plataformas.slice(MAX_PLATAFORMAS).join(', ')}>+{resto}</li>}
            </ul>
          )}
          <div className="tarjeta-pie">
            <span className="pequeno sutil">
              v{p.version} · <time dateTime={p.actualizadoEn.toISOString()}>{haceCuanto(p.actualizadoEn)}</time>
              {p.extra?.filter(Boolean).map((x) => <span key={x}> · {x}</span>)}
            </span>
            <span className="tarjeta-accion">{t.accion}<span aria-hidden="true">→</span></span>
          </div>
        </div>
      </a>
      {p.accesorio}
    </li>
  )
}
