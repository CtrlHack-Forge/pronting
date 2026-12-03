import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { esZip, InspectorZip } from '../../components/InspectorZip.tsx'
import type { Recurso } from '../../../schema/prompt.schema.ts'
import { borrarArchivo, EXT_ACEPTADAS, subirArchivo, TIPOS_ACEPTADOS, vistaPrevia, type Vista } from '../../lib/api.ts'
import { crearRecurso, eliminarRecurso, escucharRecursos, guardar, type Coleccion } from '../../lib/repo.ts'
import { VistaHtml } from '../../components/VistaHtml.tsx'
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

export function tamanoLegible(b: number | null): string {
  if (!b) return ''
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}

interface Dueno {
  id: string
  version: number
  portada: string | null
}

/**
 * Referencias (imágenes, videos, links) y, si conAdjuntos, archivos descargables
 * de un prompt o de una skill/plugin.
 */
export function Recursos({ col, dueno, conAdjuntos = false, editable = false, html = '', alCambiarVersion }: { col: Coleccion; dueno: Dueno; conAdjuntos?: boolean; editable?: boolean; html?: string; alCambiarVersion?: (version: number) => void }) {
  const promptId = dueno.id
  const prompt = dueno
  const { autor, esAdmin } = useMiembro()
  const [recursos, setRecursos] = useState<Recurso[] | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [subidas, setSubidas] = useState<Subida[]>([])
  const [arrastrando, setArrastrando] = useState(false)
  const [visor, setVisor] = useState<Recurso | null>(null)
  const inputArchivo = useRef<HTMLInputElement>(null)
  const inputAdjunto = useRef<HTMLInputElement>(null)

  useEffect(() => escucharRecursos(col, promptId, setRecursos, (e) => setErrorCarga(e.message)), [col, promptId])

  async function ponerPortada(url: string | null) {
    try {
      await guardar(col, promptId, prompt.version, { portada: url }, autor)
      alCambiarVersion?.(prompt.version + 1)
    } catch (e) {
      alert((e as Error).message)
    }
  }

  async function subir(archivos: FileList | File[], modo: 'medio' | 'adjunto' = 'medio') {
    const lista = [...archivos]
    if (lista.length === 0) return
    setSubidas((s) => [...s, ...lista.map((f) => ({ nombre: f.name, pct: 0 }))])
    let portadaPuesta = Boolean(prompt.portada)
    for (const f of lista) {
      const actualizar = (cambio: Partial<Subida>) =>
        setSubidas((s) => s.map((x) => (x.nombre === f.name ? { ...x, ...cambio } : x)))
      try {
        const r = await subirArchivo(col, promptId, f, modo, (pct) => actualizar({ pct }))
        await crearRecurso(
          col,
          promptId,
          { tipo: r.tipo, url: r.url, key: r.key, thumb: r.tipo === 'imagen' ? r.url : null, titulo: r.nombre ?? f.name, autor: null, proveedor: 'archivo', embed: null, nota: '', tamano: r.tamano },
          autor,
        )
        if (!portadaPuesta && r.tipo === 'imagen') {
          portadaPuesta = true
          await guardar(col, promptId, prompt.version, { portada: r.url }, autor).then(() => alCambiarVersion?.(prompt.version + 1)).catch(() => {})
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
      await eliminarRecurso(col, promptId, r.id)
      const imagen = r.thumb ?? r.url
      if (prompt.portada && prompt.portada === imagen) await ponerPortada(null)
    } catch (e) {
      alert(`No se pudo eliminar: ${(e as Error).message}`)
    }
  }

  function soltar(e: DragEvent) {
    e.preventDefault()
    setArrastrando(false)
    if (!e.dataTransfer.files.length) return
    // Lo que no es imagen/video va como adjunto (si esta sección los admite).
    const medios = [...e.dataTransfer.files].filter((f) => TIPOS_ACEPTADOS.includes(f.type) && f.type !== '')
    const otros = [...e.dataTransfer.files].filter((f) => !medios.includes(f))
    if (medios.length) void subir(medios)
    if (otros.length && conAdjuntos) void subir(otros, 'adjunto')
  }

  const adjuntos = recursos?.filter((r) => r.tipo === 'archivo') ?? []
  const referencias = recursos?.filter((r) => r.tipo !== 'archivo') ?? null

  return (
    <section className="panel recursos" id="archivos" aria-labelledby="t-recursos">
      <div className="panel-cabecera">
        <h2 id="t-recursos">{conAdjuntos ? 'Archivos y referencias' : 'Referencias y ejemplos'}</h2>
        {editable && <div className="acciones">
          {conAdjuntos && (
            <>
              <button className="btn btn-principal" onClick={() => inputAdjunto.current?.click()}>Adjuntar archivo</button>
              <input
                ref={inputAdjunto}
                type="file"
                multiple
                accept={EXT_ACEPTADAS}
                hidden
                onChange={(e) => {
                  if (e.target.files) void subir(e.target.files, 'adjunto')
                  e.target.value = ''
                }}
              />
            </>
          )}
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
        </div>}
      </div>

      <VistaHtml html={html} />

      {conAdjuntos && (
        <div className="adjuntos">
          <h3>Para descargar</h3>
          {adjuntos.length === 0 ? (
            <p className="sutil pequeno">
              {editable ? 'Sin archivos todavía. Adjunta el paquete de la skill o del plugin, hasta 95 MB.' : 'Sin archivos descargables.'}
            </p>
          ) : (
            <ul className="lista-adjuntos">
              {adjuntos.map((a) => (
                <li key={a.id}>
                  <span className="adjunto-icono" aria-hidden="true">⬇</span>
                  <div className="adjunto-info">
                    <a href={a.url} download={a.titulo} className="adjunto-nombre">{a.titulo}</a>
                    <span className="sutil pequeno">{tamanoLegible(a.tamano)} · subido por {a.creadoPor?.nombre}</span>
                  </div>
                  <a className="btn" href={a.url} download={a.titulo}>Descargar</a>
                  {editable && (esAdmin || a.creadoPor?.uid === autor.uid) && (
                    <button className="btn-icono peligro" onClick={() => eliminar(a)} aria-label={`Eliminar ${a.titulo}`}>✕</button>
                  )}
                  {esZip(a.titulo || a.url) && <InspectorZip url={a.url} nombre={a.titulo} tamanoTotal={a.tamano} />}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {editable && <><p className="sutil pequeno">Las referencias y archivos se guardan al agregarlos o eliminarlos.</p><AgregarLink col={col} promptId={promptId} /></>}

      <div
        className={`zona-drop ${arrastrando ? 'activa' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          if (editable) setArrastrando(true)
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={editable ? soltar : (e) => e.preventDefault()}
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
        {referencias === null && !errorCarga && <p className="sutil">Cargando…</p>}
        {referencias?.length === 0 && !html.trim() && (
          <p className="sutil vacio-recursos">
            {conAdjuntos
              ? (editable ? 'Arrastra aquí capturas o videos de la skill/plugin funcionando, o pega un link de un tutorial.' : 'Todavía no hay referencias.')
              : (editable ? 'Arrastra aquí imágenes o videos de resultados, o pega un link de TikTok, YouTube o Instagram como referencia.' : 'Todavía no hay referencias ni ejemplos.')}
          </p>
        )}

        {referencias && referencias.length > 0 && (
          <ul className="galeria-recursos">
            {referencias.map((r) => {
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
                      {editable && imagen && imagen !== prompt.portada && (
                        <button className="btn-link" onClick={() => ponerPortada(imagen)}>Usar de portada</button>
                      )}
                      {imagen && imagen === prompt.portada && <span className="sutil pequeno">Portada</span>}
                      {editable && puedeBorrar && <button className="btn-link peligro" onClick={() => eliminar(r)}>Eliminar</button>}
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

function AgregarLink({ col, promptId }: { col: Coleccion; promptId: string }) {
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
        col,
        promptId,
        { tipo: 'link', url: vista.url, key: keyDeMedia(vista.thumb), thumb: vista.thumb, titulo: titulo.trim() || vista.titulo, autor: vista.autor, proveedor: vista.proveedor, embed: vista.embed, nota: nota.trim(), tamano: null },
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
