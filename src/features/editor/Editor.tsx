import { useEffect, useMemo, useState } from 'react'
import { CATEGORIAS, ESTADOS } from '../../../schema/constantes.ts'
import { PromptDatosSchema, VAR_RE, type Prompt, type PromptDatos, type Variable } from '../../../schema/prompt.schema.ts'
import { ETIQUETA_CATEGORIA, ETIQUETA_ESTADO } from '../../lib/datos.ts'
import { ConflictoVersion, crearPrompt, guardarPrompt } from '../../lib/repo.ts'
import { useMiembro } from '../../lib/sesion.tsx'
import { irA } from '../../lib/useRuta.ts'

/** Variable tal como se edita en el formulario (todo texto). */
interface FilaVariable {
  uid: number
  key: string
  label: string
  tipo: Variable['tipo']
  requerido: boolean
  default: string
  ejemplo: string
  opciones: string
  ayuda: string
}

interface Borrador {
  titulo: string
  descripcion: string
  categoria: PromptDatos['categoria']
  estado: PromptDatos['estado']
  tags: string
  herramientas: string
  variables: FilaVariable[]
  partes: { uid: number; titulo: string; cuerpo: string }[]
  notas: string
}

let contador = 0
const nuevoUid = () => ++contador

const lista = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

function desdePrompt(p?: Prompt): Borrador {
  if (!p) {
    return {
      titulo: '',
      descripcion: '',
      categoria: 'imagen',
      estado: 'borrador',
      tags: '',
      herramientas: 'chatgpt, claude',
      variables: [],
      partes: [{ uid: nuevoUid(), titulo: 'Prompt', cuerpo: '' }],
      notas: '',
    }
  }
  return {
    titulo: p.titulo,
    descripcion: p.descripcion,
    categoria: p.categoria,
    estado: p.estado,
    tags: p.tags.join(', '),
    herramientas: p.herramientas.join(', '),
    variables: p.variables.map((v) => ({
      uid: nuevoUid(),
      key: v.key,
      label: v.label,
      tipo: v.tipo,
      requerido: v.requerido,
      default: v.default === undefined ? '' : String(v.default),
      ejemplo: v.ejemplo ?? '',
      opciones: (v.opciones ?? []).join(', '),
      ayuda: v.ayuda ?? '',
    })),
    partes: p.partes.map((x) => ({ uid: nuevoUid(), ...x })),
    notas: p.notas,
  }
}

function aDatos(b: Borrador): unknown {
  return {
    titulo: b.titulo,
    descripcion: b.descripcion,
    categoria: b.categoria,
    estado: b.estado,
    tags: lista(b.tags.toLowerCase()),
    herramientas: lista(b.herramientas.toLowerCase()),
    variables: b.variables.map((v) => {
      const def = v.default.trim()
      return {
        key: v.key.trim(),
        label: v.label.trim(),
        tipo: v.tipo,
        requerido: v.requerido,
        default: def === '' ? undefined : v.tipo === 'numero' && !Number.isNaN(Number(def)) ? Number(def) : def,
        ejemplo: v.ejemplo.trim() || undefined,
        opciones: v.tipo === 'select' ? lista(v.opciones) : undefined,
        ayuda: v.ayuda.trim() || undefined,
      }
    }),
    partes: b.partes.map(({ titulo, cuerpo }) => ({ titulo, cuerpo })),
    notas: b.notas.trim(),
  }
}

function aKey(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/^(\d)/, 'v_$1') || 'variable'
  )
}

export function Editor({ prompt }: { prompt?: Prompt }) {
  const { autor } = useMiembro()
  const [b, setB] = useState<Borrador>(() => desdePrompt(prompt))
  const [inicial] = useState(() => JSON.stringify(desdePrompt(prompt), (k, v) => (k === 'uid' ? undefined : v)))
  const [versionAbierta] = useState(prompt?.version ?? 0)
  const [errores, setErrores] = useState<string[]>([])
  const [guardando, setGuardando] = useState(false)

  const sucio = JSON.stringify(b, (k, v) => (k === 'uid' ? undefined : v)) !== inicial
  const cambiadoPorOtro = Boolean(prompt && prompt.version !== versionAbierta)

  // Aviso del navegador si cierras la pestaña con cambios sin guardar.
  useEffect(() => {
    if (!sucio) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [sucio])

  const usadas = useMemo(() => {
    const s = new Set<string>()
    for (const p of b.partes) for (const m of p.cuerpo.matchAll(VAR_RE)) s.add(m[1])
    return s
  }, [b.partes])
  const declaradas = new Set(b.variables.map((v) => v.key.trim()))
  const sinDeclarar = [...usadas].filter((k) => !declaradas.has(k))
  const sinUsar = b.variables.filter((v) => v.key && !usadas.has(v.key.trim())).map((v) => v.key)

  const set = <K extends keyof Borrador>(k: K, v: Borrador[K]) => setB((x) => ({ ...x, [k]: v }))
  const setVar = (uid: number, cambio: Partial<FilaVariable>) =>
    setB((x) => ({ ...x, variables: x.variables.map((v) => (v.uid === uid ? { ...v, ...cambio } : v)) }))
  const setParte = (uid: number, cambio: Partial<{ titulo: string; cuerpo: string }>) =>
    setB((x) => ({ ...x, partes: x.partes.map((p) => (p.uid === uid ? { ...p, ...cambio } : p)) }))
  const mover = <T,>(arr: T[], i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= arr.length) return arr
    const c = [...arr]
    ;[c[i], c[j]] = [c[j], c[i]]
    return c
  }

  function agregarDetectadas() {
    setB((x) => ({
      ...x,
      variables: [
        ...x.variables,
        ...sinDeclarar.map((k) => ({ uid: nuevoUid(), key: k, label: k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), tipo: 'texto' as const, requerido: false, default: '', ejemplo: '', opciones: '', ayuda: '' })),
      ],
    }))
  }

  async function guardar() {
    const res = PromptDatosSchema.safeParse(aDatos(b))
    if (!res.success) {
      setErrores(res.error.issues.map((i) => `${i.path.length ? i.path.join(' › ') + ': ' : ''}${i.message}`))
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setErrores([])
    setGuardando(true)
    try {
      if (prompt) {
        await guardarPrompt(prompt.id, versionAbierta, res.data, autor)
        irA.detalle(prompt.id)
      } else {
        const id = await crearPrompt(res.data, autor)
        irA.detalle(id)
      }
    } catch (e) {
      setErrores([e instanceof ConflictoVersion ? e.message : `No se pudo guardar: ${(e as Error).message}`])
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setGuardando(false)
    }
  }

  function cancelar() {
    if (sucio && !confirm('Tienes cambios sin guardar. ¿Descartarlos?')) return
    if (prompt) irA.detalle(prompt.id)
    else irA.catalogo()
  }

  return (
    <main className="contenedor editor">
      <div className="barra-detalle">
        <h1>{prompt ? `Editar: ${prompt.titulo}` : 'Nuevo prompt'}</h1>
        <div className="acciones">
          <button className="btn" onClick={cancelar}>Cancelar</button>
          <button className="btn btn-principal" onClick={guardar} disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>

      {cambiadoPorOtro && (
        <p className="aviso" role="status">
          {prompt!.actualizadoPor.nombre} guardó una versión nueva mientras editabas. Si guardas ahora, se va a rechazar para no pisar sus cambios: copia lo tuyo, recarga y vuelve a aplicarlo.
        </p>
      )}
      {errores.length > 0 && (
        <div className="aviso error-lista" role="alert">
          <strong>Revisa esto antes de guardar:</strong>
          <ul>{errores.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}

      <section className="panel">
        <h2>Datos</h2>
        <div className="form grid-2">
          <div className="campo span-2">
            <label htmlFor="e-titulo">Título <span className="req">*</span></label>
            <input id="e-titulo" value={b.titulo} onChange={(e) => set('titulo', e.target.value)} placeholder="Ej.: Foto de producto en estudio" />
          </div>
          <div className="campo span-2">
            <label htmlFor="e-desc">Descripción <span className="req">*</span> <span className="sutil pequeno">({b.descripcion.length}/200)</span></label>
            <input id="e-desc" value={b.descripcion} maxLength={200} onChange={(e) => set('descripcion', e.target.value)} placeholder="Qué produce, en una línea" />
          </div>
          <div className="campo">
            <label htmlFor="e-cat">Categoría</label>
            <select id="e-cat" value={b.categoria} onChange={(e) => set('categoria', e.target.value as Borrador['categoria'])}>
              {CATEGORIAS.map((c) => <option key={c} value={c}>{ETIQUETA_CATEGORIA[c]}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="e-estado">Estado</label>
            <select id="e-estado" value={b.estado} onChange={(e) => set('estado', e.target.value as Borrador['estado'])}>
              {ESTADOS.map((s) => <option key={s} value={s}>{ETIQUETA_ESTADO[s]}</option>)}
            </select>
            <small className="sutil">Probado = funcionó 3+ veces. Listo = probado y con ejemplos subidos.</small>
          </div>
          <div className="campo">
            <label htmlFor="e-herr">Herramientas <span className="req">*</span></label>
            <input id="e-herr" value={b.herramientas} onChange={(e) => set('herramientas', e.target.value)} placeholder="chatgpt, claude, midjourney" />
            <small className="sutil">Separadas por coma.</small>
          </div>
          <div className="campo">
            <label htmlFor="e-tags">Tags</label>
            <input id="e-tags" value={b.tags} onChange={(e) => set('tags', e.target.value)} placeholder="instagram, producto, seo" />
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-cabecera">
          <h2>Pasos del prompt</h2>
          <button className="btn" onClick={() => set('partes', [...b.partes, { uid: nuevoUid(), titulo: `Paso ${b.partes.length + 1}`, cuerpo: '' }])} disabled={b.partes.length >= 10}>
            + Agregar paso
          </button>
        </div>
        <p className="sutil pequeno">Usa <code>{'{{variable}}'}</code> donde va un dato que cambia. Un solo paso para prompts simples; varios para flujos (ej. carrusel: guion → estilo → slide).</p>
        {b.partes.map((p, i) => (
          <div key={p.uid} className="bloque">
            <div className="bloque-cabecera">
              <input aria-label={`Título del paso ${i + 1}`} value={p.titulo} onChange={(e) => setParte(p.uid, { titulo: e.target.value })} />
              <div className="acciones">
                <button className="btn-icono" onClick={() => set('partes', mover(b.partes, i, -1))} disabled={i === 0} aria-label="Subir paso">↑</button>
                <button className="btn-icono" onClick={() => set('partes', mover(b.partes, i, 1))} disabled={i === b.partes.length - 1} aria-label="Bajar paso">↓</button>
                <button className="btn-icono peligro" onClick={() => set('partes', b.partes.filter((x) => x.uid !== p.uid))} disabled={b.partes.length === 1} aria-label="Quitar paso">✕</button>
              </div>
            </div>
            <textarea className="mono" rows={Math.min(24, Math.max(8, p.cuerpo.split('\n').length + 2))} value={p.cuerpo} onChange={(e) => setParte(p.uid, { cuerpo: e.target.value })} aria-label={`Texto del paso ${i + 1}`} />
          </div>
        ))}
      </section>

      <section className="panel">
        <div className="panel-cabecera">
          <h2>Variables</h2>
          <div className="acciones">
            {sinDeclarar.length > 0 && (
              <button className="btn btn-principal" onClick={agregarDetectadas}>
                Agregar {sinDeclarar.length} detectada{sinDeclarar.length > 1 ? 's' : ''}
              </button>
            )}
            <button className="btn" onClick={() => set('variables', [...b.variables, { uid: nuevoUid(), key: '', label: '', tipo: 'texto', requerido: false, default: '', ejemplo: '', opciones: '', ayuda: '' }])}>
              + Variable
            </button>
          </div>
        </div>
        {sinDeclarar.length > 0 && <p className="aviso">Usadas en el texto pero sin declarar: {sinDeclarar.map((k) => `{{${k}}}`).join(', ')}</p>}
        {sinUsar.length > 0 && <p className="sutil pequeno">Declaradas pero no usadas en ningún paso: {sinUsar.join(', ')}</p>}
        {b.variables.length === 0 && <p className="sutil">Sin variables: el prompt se copia tal cual.</p>}
        {b.variables.map((v, i) => (
          <div key={v.uid} className="bloque variable">
            <div className="form grid-4">
              <div className="campo">
                <label htmlFor={`v-label-${v.uid}`}>Etiqueta</label>
                <input
                  id={`v-label-${v.uid}`}
                  value={v.label}
                  onChange={(e) => setVar(v.uid, { label: e.target.value, ...(v.key === '' || v.key === aKey(v.label) ? { key: aKey(e.target.value) } : {}) })}
                  placeholder="Nombre del negocio"
                />
              </div>
              <div className="campo">
                <label htmlFor={`v-key-${v.uid}`}>Key <span className="sutil pequeno">{`{{${v.key || '…'}}}`}</span></label>
                <input id={`v-key-${v.uid}`} className="mono" value={v.key} onChange={(e) => setVar(v.uid, { key: e.target.value.toLowerCase() })} />
              </div>
              <div className="campo">
                <label htmlFor={`v-tipo-${v.uid}`}>Tipo</label>
                <select id={`v-tipo-${v.uid}`} value={v.tipo} onChange={(e) => setVar(v.uid, { tipo: e.target.value as Variable['tipo'] })}>
                  <option value="texto">Texto corto</option>
                  <option value="textarea">Texto largo</option>
                  <option value="select">Lista de opciones</option>
                  <option value="numero">Número</option>
                </select>
              </div>
              <div className="campo">
                <label htmlFor={`v-def-${v.uid}`}>Valor por defecto</label>
                <input id={`v-def-${v.uid}`} value={v.default} onChange={(e) => setVar(v.uid, { default: e.target.value })} />
              </div>
              {v.tipo === 'select' && (
                <div className="campo span-4">
                  <label htmlFor={`v-opc-${v.uid}`}>Opciones (separadas por coma)</label>
                  <input id={`v-opc-${v.uid}`} value={v.opciones} onChange={(e) => setVar(v.uid, { opciones: e.target.value })} />
                </div>
              )}
              <div className="campo span-2">
                <label htmlFor={`v-ej-${v.uid}`}>Ejemplo (se ve como pista)</label>
                <input id={`v-ej-${v.uid}`} value={v.ejemplo} onChange={(e) => setVar(v.uid, { ejemplo: e.target.value })} />
              </div>
              <div className="campo span-2">
                <label htmlFor={`v-ay-${v.uid}`}>Ayuda</label>
                <input id={`v-ay-${v.uid}`} value={v.ayuda} onChange={(e) => setVar(v.uid, { ayuda: e.target.value })} />
              </div>
            </div>
            <div className="bloque-pie">
              <label className="check">
                <input type="checkbox" checked={v.requerido} onChange={(e) => setVar(v.uid, { requerido: e.target.checked })} /> Obligatoria
              </label>
              <div className="acciones">
                <button className="btn-icono" onClick={() => set('variables', mover(b.variables, i, -1))} disabled={i === 0} aria-label="Subir variable">↑</button>
                <button className="btn-icono" onClick={() => set('variables', mover(b.variables, i, 1))} disabled={i === b.variables.length - 1} aria-label="Bajar variable">↓</button>
                <button className="btn-icono peligro" onClick={() => set('variables', b.variables.filter((x) => x.uid !== v.uid))} aria-label="Quitar variable">✕</button>
              </div>
            </div>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>Notas de uso</h2>
        <p className="sutil pequeno">Internas, no se copian: en qué herramienta rinde mejor, qué falla, trucos.</p>
        <textarea rows={5} value={b.notas} onChange={(e) => set('notas', e.target.value)} aria-label="Notas de uso" />
      </section>

      <div className="barra-final">
        <button className="btn" onClick={cancelar}>Cancelar</button>
        <button className="btn btn-principal" onClick={guardar} disabled={guardando}>
          {guardando ? 'Guardando…' : prompt ? 'Guardar cambios' : 'Crear prompt'}
        </button>
      </div>
    </main>
  )
}
