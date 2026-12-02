import { useEffect, useMemo, useRef, useState } from 'react'
import Fuse from 'fuse.js'
import { CATEGORIAS, ESTADOS, type Categoria } from '../../../schema/constantes.ts'
import type { Prompt } from '../../../schema/prompt.schema.ts'
import { ETIQUETA_CATEGORIA, ETIQUETA_ESTADO, unicos } from '../../lib/datos.ts'
import { almacen } from '../../lib/almacen.ts'
import { irA } from '../../lib/useRuta.ts'

export function Catalogo({ prompts: PROMPTS }: { prompts: Prompt[] }) {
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
  const [cat, setCat] = useState<Categoria | null>(null)
  const [herr, setHerr] = useState<string | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const [estado, setEstado] = useState<string>('')
  const [soloFav, setSoloFav] = useState(false)
  const [favs, setFavs] = useState<string[]>(() => almacen.favoritos())
  const buscador = useRef<HTMLInputElement>(null)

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

  const filtrados = base.filter(
    (p) =>
      (!cat || p.categoria === cat) &&
      (!herr || p.herramientas.includes(herr)) &&
      (!tag || p.tags.includes(tag)) &&
      (!estado || p.estado === estado) &&
      (!soloFav || favs.includes(p.id)),
  )

  const conteo = (c: Categoria) => base.filter((p) => p.categoria === c).length

  function alternarFav(id: string) {
    const nuevos = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id]
    setFavs(nuevos)
    almacen.guardarFavoritos(nuevos)
  }

  const hayFiltros = cat || herr || tag || estado || soloFav || q

  return (
    <main className="contenedor">
      <header className="cabecera">
        <div>
          <h1>Prompts</h1>
          <p className="sutil">{PROMPTS.length} prompts listos para rellenar y copiar</p>
        </div>
        <input
          ref={buscador}
          className="buscador"
          type="search"
          placeholder="Buscar…  ( / )"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Buscar prompts"
        />
      </header>

      <nav className="chips" aria-label="Categorías">
        <button className={`chip ${!cat ? 'activo' : ''}`} onClick={() => setCat(null)}>
          Todas <span className="conteo">{base.length}</span>
        </button>
        {CATEGORIAS.map((c) => (
          <button key={c} className={`chip chip-${c} ${cat === c ? 'activo' : ''}`} onClick={() => setCat(cat === c ? null : c)}>
            {ETIQUETA_CATEGORIA[c]} <span className="conteo">{conteo(c)}</span>
          </button>
        ))}
      </nav>

      <div className="filtros">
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
        <label className="check">
          <input type="checkbox" checked={soloFav} onChange={(e) => setSoloFav(e.target.checked)} /> Solo favoritos
        </label>
        {hayFiltros && (
          <button
            className="btn-link"
            onClick={() => {
              setQ(''); setCat(null); setHerr(null); setTag(null); setEstado(''); setSoloFav(false)
            }}
          >
            Limpiar
          </button>
        )}
      </div>

      {PROMPTS.length === 0 ? (
        <div className="vacio">
          <p>Todavía no hay prompts.</p>
          <button className="btn btn-principal" onClick={irA.nuevo}>Crear el primero</button>
        </div>
      ) : filtrados.length === 0 ? (
        <p className="vacio">Nada coincide. Prueba con menos filtros.</p>
      ) : (
        <ul className="grilla">
          {filtrados.map((p) => (
            <li key={p.id} className="tarjeta">
              <a href={`#/p/${p.id}`} className="tarjeta-link" onClick={(e) => { e.preventDefault(); irA.detalle(p.id) }}>
                {p.portada ? (
                  <img className="miniatura" src={p.portada} alt="" loading="lazy" />
                ) : (
                  <div className={`miniatura miniatura-vacia chip-${p.categoria}`}>{ETIQUETA_CATEGORIA[p.categoria]}</div>
                )}
                <div className="tarjeta-cuerpo">
                  <div className="meta">
                    <span className={`etiqueta chip-${p.categoria}`}>{ETIQUETA_CATEGORIA[p.categoria]}</span>
                    <span className={`estado estado-${p.estado}`}>{ETIQUETA_ESTADO[p.estado]}</span>
                    {p.partes.length > 1 && <span className="sutil">{p.partes.length} pasos</span>}
                  </div>
                  <h2>{p.titulo}</h2>
                  <p>{p.descripcion}</p>
                  <p className="sutil pequeno">{p.herramientas.join(' · ')}</p>
                </div>
              </a>
              <button
                className={`fav ${favs.includes(p.id) ? 'on' : ''}`}
                onClick={() => alternarFav(p.id)}
                aria-label={favs.includes(p.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                aria-pressed={favs.includes(p.id)}
              >
                ★
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
