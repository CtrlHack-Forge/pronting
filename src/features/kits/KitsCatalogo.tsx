import { useMemo, useState } from 'react'
import Fuse from 'fuse.js'
import { ESTADOS, ORIGENES_KIT, type TipoKit } from '../../../schema/constantes.ts'
import type { Kit, Prompt } from '../../../schema/prompt.schema.ts'
import { ETIQUETA_ESTADO, ETIQUETA_ORIGEN, ETIQUETA_TIPO_KIT, ETIQUETA_TIPO_KIT_PLURAL, unicos } from '../../lib/datos.ts'
import { irA } from '../../lib/useRuta.ts'
import { escalon, seguirCursor } from '../../lib/motion.ts'

const INTRO: Record<TipoKit, string> = {
  skill: 'Instrucciones empaquetadas (SKILL.md y archivos) que le enseñan a una IA a hacer una tarea de forma repetible.',
  plugin: 'Extensiones que agregan funciones, conectores o comandos a una herramienta (Claude, ChatGPT, Cursor, Figma…).',
}

export function KitsCatalogo({ tipo, kits, prompts }: { tipo: TipoKit; kits: Kit[]; prompts: Prompt[] }) {
  const delTipo = useMemo(() => kits.filter((k) => k.tipo === tipo), [kits, tipo])
  const [q, setQ] = useState('')
  const [plataforma, setPlataforma] = useState('')
  const [origen, setOrigen] = useState('')
  const [estado, setEstado] = useState('')

  const fuse = useMemo(
    () =>
      new Fuse(delTipo, {
        keys: [
          { name: 'nombre', weight: 3 },
          { name: 'tags', weight: 2 },
          { name: 'descripcion', weight: 1.5 },
          { name: 'paraQue', weight: 1 },
          { name: 'plataformas', weight: 1 },
        ],
        threshold: 0.35,
        ignoreLocation: true,
      }),
    [delTipo],
  )
  const plataformas = useMemo(() => unicos(delTipo, (k) => k.plataformas), [delTipo])
  const usos = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of prompts) for (const id of p.requiere) m.set(id, (m.get(id) ?? 0) + 1)
    return m
  }, [prompts])

  const base = q.trim() ? fuse.search(q.trim()).map((r) => r.item) : delTipo
  const lista = base.filter(
    (k) => (!plataforma || k.plataformas.includes(plataforma)) && (!origen || k.origen === origen) && (!estado || k.estado === estado),
  )

  return (
    <main className="contenedor">
      <header className="cabecera">
        <div>
          <h1>{ETIQUETA_TIPO_KIT_PLURAL[tipo]}</h1>
          <p className="sutil">{INTRO[tipo]}</p>
        </div>
        <div className="acciones">
          <input className="buscador" type="search" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Buscar ${ETIQUETA_TIPO_KIT_PLURAL[tipo].toLowerCase()}`} />
          <button className="btn btn-principal" onClick={() => irA.nuevoKit(tipo)}>+ {ETIQUETA_TIPO_KIT[tipo]}</button>
        </div>
      </header>

      <div className="filtros">
        <select value={plataforma} onChange={(e) => setPlataforma(e.target.value)} aria-label="Plataforma">
          <option value="">Cualquier plataforma</option>
          {plataformas.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select value={origen} onChange={(e) => setOrigen(e.target.value)} aria-label="Origen">
          <option value="">Propios y de terceros</option>
          {ORIGENES_KIT.map((o) => <option key={o} value={o}>{ETIQUETA_ORIGEN[o]}</option>)}
        </select>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Estado">
          <option value="">Cualquier estado</option>
          {ESTADOS.map((s) => <option key={s} value={s}>{ETIQUETA_ESTADO[s]}</option>)}
        </select>
      </div>

      {delTipo.length === 0 ? (
        <div className="vacio">
          <p>Todavía no hay {ETIQUETA_TIPO_KIT_PLURAL[tipo].toLowerCase()} registrados.</p>
          <button className="btn btn-principal" onClick={() => irA.nuevoKit(tipo)}>Registrar el primero</button>
        </div>
      ) : lista.length === 0 ? (
        <p className="vacio">Nada coincide. Prueba con menos filtros.</p>
      ) : (
        <ul className="grilla" onPointerMove={seguirCursor}>
          {lista.map((k, i) => (
            <li key={k.id} className="tarjeta" style={escalon(i)}>
              <a href={`#/k/${k.id}`} className="tarjeta-link" onClick={(e) => { e.preventDefault(); irA.kit(k.id) }}>
                {k.portada ? (
                  <img className="miniatura" src={k.portada} alt="" loading="lazy" />
                ) : (
                  <div className={`miniatura miniatura-vacia kit-${k.tipo}`}>{ETIQUETA_TIPO_KIT[k.tipo]}</div>
                )}
                <div className="tarjeta-cuerpo">
                  <div className="meta">
                    <span className={`etiqueta kit-${k.tipo}`}>{ETIQUETA_TIPO_KIT[k.tipo]}</span>
                    <span className="estado">{ETIQUETA_ORIGEN[k.origen]}</span>
                    <span className={`estado estado-${k.estado}`}>{ETIQUETA_ESTADO[k.estado]}</span>
                  </div>
                  <h2>{k.nombre}</h2>
                  <p>{k.descripcion}</p>
                  <p className="sutil pequeno">
                    {k.plataformas.join(' · ')}
                    {usos.get(k.id) ? ` · usado en ${usos.get(k.id)} prompt${usos.get(k.id)! > 1 ? 's' : ''}` : ''}
                  </p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
