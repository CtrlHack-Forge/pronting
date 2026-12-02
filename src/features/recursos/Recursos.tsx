import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import type { Prompt, Recurso } from '../../../schema/prompt.schema.ts'
import { borrarArchivo, subirArchivo, TIPOS_ACEPTADOS, vistaPrevia, type Vista } from '../../lib/api.ts'
import { crearRecurso, eliminarRecurso, escucharRecursos, guardarPrompt } from '../../lib/repo.ts'
import { useMiembro } from '../../lib/sesion.tsx'

const ETIQUETA_PROVEEDOR: Record<string, string> = {
  tiktok: 'TikTok',
  youtube: 'YouTube',
  instagram: 'Instagram',
  web: 'Web',
  archivo: 'Archivo',
}

/** /media/thumbs/<uuid>.jpg → thumbs/<uuid>.jpg (para poder borrarla de R2). */
const keyDeMedia = (url: string | null) => (url?.startsWith('/media/') ? url.slice('/media/'.length) : null)

interface Subida {
  nombre: string
  pct: number
  error?: string
}

export function Recursos({ promptId, prompt }: { promptId: string; prompt: Prompt }) {
  const { autor, esAdmin } = useMiembro()
  const [recursos, setRecursos] = useState<Recurso[] | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [subidas, setSubidas] = useState<Subida[]>([])
  const [arrastrando, setArrastrando] = useState(false)
  const [visor, setVisor] = useState<Recurso | null>(null)
  const inputArchivo = useRef<HTMLInputElement>(null)

  useEffect(() => escucharRecursos(promptId, setRecursos, (e) => setErrorCarga(e.message)), [promptId])

  async function ponerPortada(url: string | null) {
    try {
      await guardarPrompt(promptId, prompt.version, { portada: url }, autor)
    } catch (e) {
      alert((e as Error).message)
    }
  }

  async function subir(archivos: FileList | File[]) {
    const lista = [...archivos]
    if (lista.length === 0) return
    setSubidas((s) => [...s, ...lista.map((f) => ({ nombre: f.name, pct: 0 }))])
    let portadaPuesta = Boolean(prompt.portada)
    for (const f of lista) {
      const actualizar = (cambio: Partial<Subida>) =>
        setSubidas((s) => s.map((x) => (x.nombre === f.name ? { ...x, ...cambio } : x)))
      try {
        const r = await subirArchivo(promptId, f, (pct) => actualizar({ pct }))
        await crearRecurso(
          promptId,
          { tipo: r.tipo, url: r.url, key: r.key, thumb: r.tipo === 'imagen' ? r.url : null, titulo: f.name, autor: null, proveedor: 'archivo', embed: null, nota: '' },
          autor,
        )
        if (!portadaPuesta && r.tipo === 'imagen') {
          portadaPuesta = true
          await guardarPrompt(promptId, prompt.version, { portada: r.url }, autor).catch(() => {})
        }
        setSubidas((s) => s.filter((x) => x.nombre !== f.name))
      } catch (e) {
        actualizar({ error: (e as Error).message })
      }
    }
  }

  async function eliminar(r: Recurso) {
    if (!confirm(`¿Eliminar "${r.titulo}"?`)) return
    try {
      if (r.key) await borrarArchivo(r.key)
      await eliminarRecurso(promptId, r.id)
      const imagen = r.thumb ?? r.url
      if (prompt.portada && prompt.portada === imagen) await ponerPortada(null)
    } catch (e) {
      alert(`No se pudo eliminar: ${(e as Error).message}`)
    }
  }

  function soltar(e: DragEvent) {
    e.preventDefault()
    setArrastrando(false)
    if (e.dataTransfer.files.length) void subir(e.dataTransfer.files)
  }

  return (
    <section className="panel recursos" aria-labelledby="t-recursos">
      <div className="panel-cabecera">
        <h2 id="t-recursos">Referencias y ejemplos</h2>
        <div className="acciones">
          <button className="btn" onClick={() => inputArchivo.current?.click()}>Subir imagen o video</button>
          <input
            ref={inputArchivo}
            type="file"
            multiple
            accept={TIPOS_ACEPTADOS}
            hidden
            onChange={(e) => {
              if (e.target.files) void subir(e.target.files)
              e.target.value = ''
            }}
          />
        </div>
      </div>

      <AgregarLink promptId={promptId} />

      <div
        className={`zona-drop ${arrastrando ? 'activa' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setArrastrando(true)
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={soltar}
      >
        {subidas.length > 0 && (
          <ul className="subidas" aria-live="polite">
            {subidas.map((s) => (
              <li key={s.nombre} className={s.error ? 'error' : ''}>
                <span>{s.nombre}</span>
                {s.error ? (
                  <>
                    <span>{s.error}</span>
                    <button className="btn-link" onClick={() => setSubidas((x) => x.filter((y) => y.nombre !== s.nombre))}>Cerrar</button>
                  </>
                ) : (
                  <progress max={100} value={s.pct} aria-label={`Subiendo ${s.nombre}`} />
                )}
              </li>
            ))}
          </ul>
        )}

        {errorCarga && <p className="aviso">No se pudieron cargar los recursos: {errorCarga}</p>}
        {recursos === null && !errorCarga && <p className="sutil">Cargando…</p>}
        {recursos?.length === 0 && (
          <p className="sutil vacio-recursos">
            Arrastra aquí imágenes o videos de resultados, o pega un link de TikTok, YouTube o Instagram como referencia.
          </p>
        )}

        {recursos && recursos.length > 0 && (
          <ul className="galeria-recursos">
            {recursos.map((r) => {
              const imagen = r.tipo === 'imagen' ? r.url : r.thumb
              const puedeBorrar = esAdmin || r.creadoPor?.uid === autor.uid
              return (
                <li key={r.id} className={`recurso recurso-${r.tipo}`}>
                  {r.tipo === 'video' ? (
                    <video src={r.url} controls preload="metadata" playsInline />
                  ) : (
                    <button className="recurso-vista" onClick={() => setVisor(r)} aria-label={`Ver ${r.titulo}`}>
                      {imagen ? <img src={imagen} alt="" loading="lazy" /> : <span className="sin-miniatura">{ETIQUETA_PROVEEDOR[r.proveedor] ?? 'Link'}</span>}
                      {r.tipo === 'link' && r.embed && <span className="play" aria-hidden="true">▶</span>}
                    </button>
                  )}
                  <div className="recurso-info">
                    <span className={`proveedor proveedor-${r.proveedor}`}>{ETIQUETA_PROVEEDOR[r.proveedor] ?? r.proveedor}</span>
                    <p className="recurso-titulo" title={r.titulo}>{r.titulo}</p>
                    {r.autor && <p className="sutil pequeno">{r.autor}</p>}
                    {r.nota && <p className="pequeno">{r.nota}</p>}
                    <div className="recurso-acciones">
                      {r.tipo === 'link' && (
                        <a className="btn-link" href={r.url} target="_blank" rel="noreferrer noopener">Abrir</a>
                      )}
                      {imagen && imagen !== prompt.portada && (
                        <button className="btn-link" onClick={() => ponerPortada(imagen)}>Usar de portada</button>
                      )}
                      {imagen && imagen === prompt.portada && <span className="sutil pequeno">Portada</span>}
                      {puedeBorrar && <button className="btn-link peligro" onClick={() => eliminar(r)}>Eliminar</button>}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {visor && <Visor recurso={visor} onCerrar={() => setVisor(null)} />}
    </section>
  )
}

function AgregarLink({ promptId }: { promptId: string }) {
  const { autor } = useMiembro()
  const [url, setUrl] = useState('')
  const [vista, setVista] = useState<Vista | null>(null)
  const [titulo, setTitulo] = useState('')
  const [nota, setNota] = useState('')
  const [estado, setEstado] = useState<'idle' | 'cargando' | 'guardando'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function previsualizar(e: FormEvent) {
    e.preventDefault()
    if (!url.trim()) return
    setEstado('cargando')
    setError(null)
    try {
      const v = await vistaPrevia(url.trim())
      setVista(v)
      setTitulo(v.titulo)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setEstado('idle')
    }
  }

  async function guardar() {
    if (!vista) return
    setEstado('guardando')
    try {
      await crearRecurso(
        promptId,
        { tipo: 'link', url: vista.url, key: keyDeMedia(vista.thumb), thumb: vista.thumb, titulo: titulo.trim() || vista.titulo, autor: vista.autor, proveedor: vista.proveedor, embed: vista.embed, nota: nota.trim() },
        autor,
      )
      setUrl('')
      setVista(null)
      setNota('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setEstado('idle')
    }
  }

  function cancelar() {
    // La miniatura ya se copió a R2: si no se guarda el link, se borra para no dejar basura.
    const key = keyDeMedia(vista?.thumb ?? null)
    if (key) void borrarArchivo(key).catch(() => {})
    setVista(null)
  }

  return (
    <div className="agregar-link">
      <form onSubmit={previsualizar} className="fila-link">
        <label htmlFor="nuevo-link" className="visually-hidden">Link de referencia</label>
        <input
          id="nuevo-link"
          type="url"
          inputMode="url"
          placeholder="Pega un link de TikTok, YouTube, Instagram o cualquier web…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={estado !== 'idle' || Boolean(vista)}
        />
        <button className="btn" type="submit" disabled={estado !== 'idle' || !url.trim() || Boolean(vista)}>
          {estado === 'cargando' ? 'Buscando…' : 'Previsualizar'}
        </button>
      </form>
      {error && <p className="aviso" role="alert">{error}</p>}

      {vista && (
        <div className="tarjeta-link-preview">
          {vista.thumb ? <img src={vista.thumb} alt="" /> : <div className="sin-miniatura">{ETIQUETA_PROVEEDOR[vista.proveedor] ?? 'Link'}</div>}
          <div className="form">
            <span className={`proveedor proveedor-${vista.proveedor}`}>{ETIQUETA_PROVEEDOR[vista.proveedor] ?? vista.proveedor}</span>
            {vista.autor && <span className="sutil pequeno">{vista.autor}</span>}
            <div className="campo">
              <label htmlFor="link-titulo">Título</label>
              <input id="link-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="link-nota">¿Por qué es referencia? (opcional)</label>
              <input id="link-nota" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: el ritmo del gancho, la paleta, la transición del segundo 4" />
            </div>
            {!vista.embed && vista.proveedor !== 'web' && <p className="sutil pequeno">Este link no se puede reproducir dentro de Pronting; se abrirá en una pestaña nueva.</p>}
            <div className="acciones">
              <button className="btn btn-principal" onClick={guardar} disabled={estado === 'guardando'}>
                {estado === 'guardando' ? 'Guardando…' : 'Guardar referencia'}
              </button>
              <button className="btn" onClick={cancelar}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Visor({ recurso, onCerrar }: { recurso: Recurso; onCerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const vertical = recurso.proveedor === 'tiktok' || recurso.proveedor === 'instagram' || /\/shorts\//.test(recurso.url)

  return (
    <dialog ref={ref} className="visor" onClose={onCerrar} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <div className="visor-cabecera">
        <p className="recurso-titulo">{recurso.titulo}</p>
        <button className="btn" onClick={() => ref.current?.close()} autoFocus>Cerrar</button>
      </div>
      {recurso.tipo === 'imagen' ? (
        <img className="visor-imagen" src={recurso.url} alt={recurso.titulo} />
      ) : recurso.embed ? (
        <iframe
          className={vertical ? 'visor-embed vertical' : 'visor-embed'}
          src={recurso.embed}
          title={recurso.titulo}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
        />
      ) : (
        <div className="visor-sin-embed">
          {recurso.thumb && <img className="visor-imagen" src={recurso.thumb} alt="" />}
          <a className="btn btn-principal" href={recurso.url} target="_blank" rel="noreferrer noopener">Abrir en {ETIQUETA_PROVEEDOR[recurso.proveedor] ?? 'el sitio'}</a>
        </div>
      )}
    </dialog>
  )
}
