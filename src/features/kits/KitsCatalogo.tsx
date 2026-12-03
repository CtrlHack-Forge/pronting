import { useId, useMemo, useState } from 'react'
import Fuse from 'fuse.js'
import { ESTADOS, ORIGENES_KIT, type TipoKit } from '../../../schema/constantes.ts'
import type { Kit, Prompt } from '../../../schema/prompt.schema.ts'
import { ETIQUETA_ESTADO, ETIQUETA_ORIGEN, ETIQUETA_TIPO_KIT, ETIQUETA_TIPO_KIT_PLURAL, unicos } from '../../lib/datos.ts'
import { irA } from '../../lib/useRuta.ts'
import { escalon, seguirCursor } from '../../lib/motion.ts'
import { TarjetaRecurso } from '../../components/TarjetaRecurso.tsx'
import { BarraExplorar, EstadoVacio, ordenar, useExplorar } from '../../components/Explorar.tsx'
import { Icono } from '../../components/Icono.tsx'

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
  const ex = useExplorar(`kits-${tipo}`)
  const idFiltros = useId()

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
  const coinciden = base.filter(
    (k) => (!plataforma || k.plataformas.includes(plataforma)) && (!origen || k.origen === origen) && (!estado || k.estado === estado),
  )
  const lista = q.trim() ? coinciden : ordenar(coinciden, ex.orden, (k) => k.nombre)
  const activos = [plataforma, origen, estado].filter(Boolean).length

  return (
    <main className="contenedor">
      <header className="cabecera">
        <div>
          <h1>{ETIQUETA_TIPO_KIT_PLURAL[tipo]}</h1>
          <p className="sutil">{INTRO[tipo]}</p>
        </div>
        <div className="acciones">
          <label className="buscador-caja">
            <Icono nombre="buscar" tamano={18} />
            <input className="buscador" type="search" placeholder="Buscar por nombre, tag o plataforma" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Buscar ${ETIQUETA_TIPO_KIT_PLURAL[tipo].toLowerCase()}`} />
          </label>
          <button className="btn btn-principal" onClick={() => irA.nuevoKit(tipo)}><Icono nombre="mas" tamano={18} /> {ETIQUETA_TIPO_KIT[tipo]}</button>
        </div>
      </header>

      <BarraExplorar ex={ex} total={delTipo.length} mostrados={lista.length} activos={activos} buscando={Boolean(q.trim())} idFiltros={idFiltros} />

      <div className={`filtros ${ex.filtrosAbiertos ? 'abiertos' : ''}`} id={idFiltros}>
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
        {activos > 0 && (
          <button className="btn-link" onClick={() => { setPlataforma(''); setOrigen(''); setEstado('') }}>Limpiar</button>
        )}
      </div>

      {delTipo.length === 0 ? (
        <EstadoVacio titulo={`Todavía no hay ${ETIQUETA_TIPO_KIT_PLURAL[tipo].toLowerCase()}`} texto="Registra el primero con su instalación y su contenido.">
          <button className="btn btn-principal" onClick={() => irA.nuevoKit(tipo)}>Registrar el primero</button>
        </EstadoVacio>
      ) : lista.length === 0 ? (
        <EstadoVacio titulo="Nada coincide" texto="Prueba con otra búsqueda o quita algunos filtros." />
      ) : (
        <ul className={`grilla ${ex.vista === 'lista' ? 'grilla-lista' : ''}`} onPointerMove={seguirCursor}>
          {lista.map((k, i) => {
            const n = usos.get(k.id) ?? 0
            return (
              <TarjetaRecurso
                key={k.id}
                tipo={k.tipo}
                href={`#/k/${k.id}`}
                onAbrir={() => irA.kit(k.id)}
                titulo={k.nombre}
                descripcion={k.descripcion}
                claseColor={`kit-${k.tipo}`}
                categoria={ETIQUETA_ORIGEN[k.origen]}
                estado={{ clase: `estado-${k.estado}`, etiqueta: ETIQUETA_ESTADO[k.estado] }}
                plataformas={k.plataformas}
                version={k.version}
                actualizadoEn={k.actualizadoEn}
                portada={k.portada}
                extra={[n ? `usado en ${n} prompt${n > 1 ? 's' : ''}` : '']}
                style={escalon(i)}
              />
            )
          })}
        </ul>
      )}
    </main>
  )
}
