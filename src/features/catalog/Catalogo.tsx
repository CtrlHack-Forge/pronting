import { useEffect, useId, useMemo, useRef, useState } from 'react'
import Fuse from 'fuse.js'
import { ESTADOS } from '../../../schema/constantes.ts'
import type { Kit, Prompt } from '../../../schema/prompt.schema.ts'
import { ETIQUETA_ESTADO, unicos, useCategorias } from '../../lib/datos.ts'
import { almacen } from '../../lib/almacen.ts'
import { irA } from '../../lib/useRuta.ts'
import { escalon, seguirCursor } from '../../lib/motion.ts'
import { TarjetaRecurso } from '../../components/TarjetaRecurso.tsx'
import { BarraExplorar, EstadoVacio, ordenar, useExplorar } from '../../components/Explorar.tsx'
import { Icono } from '../../components/Icono.tsx'

export function Catalogo({ prompts: PROMPTS, kits = [] }: { prompts: Prompt[]; kits?: Kit[] }) {
  const [kit, setKit] = useState('')
  const categorias = useCategorias()
  const kitsUsados = useMemo(() => kits.filter((k) => PROMPTS.some((p) => p.requiere.includes(k.id))), [kits, PROMPTS])
  const fuse = useMemo(
    () =>
      new Fuse(PROMPTS, {
        keys: [
          { name: 'titulo', weight: 3 },
          { name: 'tags', weight: 2 },
          { name: 'descripcion', weight: 1.5 },
          { name: 'partes.cuerpo', weight: 0.5 },
        ],
        threshold: 0.35,
        ignoreLocation: true,
      }),
    [PROMPTS],
  )
  const HERRAMIENTAS = useMemo(() => unicos(PROMPTS, (p) => p.herramientas), [PROMPTS])
  const TAGS = useMemo(() => unicos(PROMPTS, (p) => p.tags), [PROMPTS])

  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [herr, setHerr] = useState<string | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const [estado, setEstado] = useState<string>('')
  const [soloFav, setSoloFav] = useState(false)
  const [favs, setFavs] = useState<string[]>(() => almacen.favoritos())
  const buscador = useRef<HTMLInputElement>(null)
  const ex = useExplorar('prompts')
  const idFiltros = useId()

  // "/" enfoca el buscador
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault()
        buscador.current?.focus()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const base = useMemo(() => (q.trim() ? fuse.search(q.trim()).map((r) => r.item) : PROMPTS), [q, fuse, PROMPTS])

  const coinciden = base.filter(
    (p) =>
      (!cat || p.categoria === cat) &&
      (!herr || p.herramientas.includes(herr)) &&
      (!tag || p.tags.includes(tag)) &&
      (!estado || p.estado === estado) &&
      (!kit || (kit === '__ninguno' ? p.requiere.length === 0 : p.requiere.includes(kit))) &&
      (!soloFav || favs.includes(p.id)),
  )

  const filtrados = q.trim() ? coinciden : ordenar(coinciden, ex.orden, (p) => p.titulo)
  const activos = [herr, tag, estado, soloFav, kit].filter(Boolean).length

  const conteo = (c: string) => base.filter((p) => p.categoria === c).length

  function alternarFav(id: string) {
    const nuevos = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id]
    setFavs(nuevos)
    almacen.guardarFavoritos(nuevos)
  }

  const hayFiltros = cat || herr || tag || estado || soloFav || q || kit

  return (
    <main className="contenedor">
      <header className="cabecera">
        <div>
          <h1>Prompts</h1>
          <p className="sutil">{PROMPTS.length} prompts listos para rellenar y copiar</p>
        </div>
        <label className="buscador-caja">
          <Icono nombre="buscar" tamano={18} />
          <input
            ref={buscador}
            className="buscador"
            type="search"
            placeholder="Buscar por título, tag o texto"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Buscar prompts"
            aria-keyshortcuts="/"
          />
          <kbd aria-hidden="true">/</kbd>
        </label>
      </header>

      <nav className="chips" aria-label="Categorías">
        <button className={`chip ${!cat ? 'activo' : ''}`} onClick={() => setCat(null)}>
          Todas <span className="conteo">{base.length}</span>
        </button>
        {categorias.lista
          .filter((c) => c.fija || conteo(c.id) > 0 || cat === c.id)
          .map((c) => (
            <button key={c.id} className={`chip ${c.clase} ${cat === c.id ? 'activo' : ''}`} onClick={() => setCat(cat === c.id ? null : c.id)}>
              {c.nombre} <span className="conteo">{conteo(c.id)}</span>
            </button>
          ))}
      </nav>

      <BarraExplorar ex={ex} total={PROMPTS.length} mostrados={filtrados.length} activos={activos} buscando={Boolean(q.trim())} idFiltros={idFiltros} />

      <div className={`filtros ${ex.filtrosAbiertos ? 'abiertos' : ''}`} id={idFiltros}>
        <select value={herr ?? ''} onChange={(e) => setHerr(e.target.value || null)} aria-label="Herramienta">
          <option value="">Cualquier herramienta</option>
          {HERRAMIENTAS.map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
        <select value={tag ?? ''} onChange={(e) => setTag(e.target.value || null)} aria-label="Tag">
          <option value="">Cualquier tag</option>
          {TAGS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Estado">
          <option value="">Cualquier estado</option>
          {ESTADOS.map((s) => (
            <option key={s} value={s}>
              {ETIQUETA_ESTADO[s]}
            </option>
          ))}
        </select>
        {kitsUsados.length > 0 && (
          <select value={kit} onChange={(e) => setKit(e.target.value)} aria-label="Skill o plugin">
            <option value="">Con o sin skills/plugins</option>
            <option value="__ninguno">No necesita nada extra</option>
            {kitsUsados.map((k) => <option key={k.id} value={k.id}>Usa: {k.nombre}</option>)}
          </select>
        )}
        <label className="check">
          <input type="checkbox" checked={soloFav} onChange={(e) => setSoloFav(e.target.checked)} /> Solo favoritos
        </label>
        {hayFiltros && (
          <button
            className="btn-link"
            onClick={() => {
              setQ(''); setCat(null); setHerr(null); setTag(null); setEstado(''); setSoloFav(false); setKit('')
            }}
          >
            Limpiar
          </button>
        )}
      </div>

      {PROMPTS.length === 0 ? (
        <EstadoVacio titulo="Todavía no hay prompts" texto="Crea el primero y el equipo lo verá al momento.">
          <button className="btn btn-principal" onClick={irA.nuevo}>Crear el primero</button>
        </EstadoVacio>
      ) : filtrados.length === 0 ? (
        <EstadoVacio titulo="Nada coincide" texto="Prueba con otra búsqueda o quita algunos filtros." />
      ) : (
        <ul className={`grilla ${ex.vista === 'lista' ? 'grilla-lista' : ''}`} onPointerMove={seguirCursor}>
          {filtrados.map((p, i) => (
            <TarjetaRecurso
              key={p.id}
              tipo="prompt"
              href={`#/p/${p.id}`}
              onAbrir={() => irA.detalle(p.id)}
              titulo={p.titulo}
              descripcion={p.descripcion}
              claseColor={categorias.clase(p.categoria)}
              categoria={categorias.nombre(p.categoria)}
              estado={{ clase: `estado-${p.estado}`, etiqueta: ETIQUETA_ESTADO[p.estado] }}
              plataformas={p.herramientas}
              version={p.version}
              actualizadoEn={p.actualizadoEn}
              portada={p.portada}
              extra={[p.partes.length > 1 ? `${p.partes.length} pasos` : '', p.requiere.length ? `necesita ${p.requiere.length} extra` : '']}
              style={escalon(i)}
              accesorio={
                <button
                  className={`fav ${favs.includes(p.id) ? 'on' : ''}`}
                  onClick={() => alternarFav(p.id)}
                  aria-label={favs.includes(p.id) ? `Quitar "${p.titulo}" de favoritos` : `Agregar "${p.titulo}" a favoritos`}
                  aria-pressed={favs.includes(p.id)}
                >
                  ★
                </button>
              }
            />
          ))}
        </ul>
      )}
    </main>
  )
}
