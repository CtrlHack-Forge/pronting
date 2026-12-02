import { Recursos } from '../recursos/Recursos.tsx'
import { useEffect, useMemo, useState } from 'react'
import { ESTADOS, HERRAMIENTAS_SUGERIDAS, TAGS_SUGERIDOS, VISTAS } from '../../../schema/constantes.ts'
import { SelectorChips } from '../../components/SelectorChips.tsx'
import { PromptDatosSchema, VAR_RE, type Kit, type Prompt, type PromptDatos, type Variable } from '../../../schema/prompt.schema.ts'
import { ETIQUETA_ESTADO, ETIQUETA_TIPO_KIT_PLURAL, ETIQUETA_VISTA, unicos, useCategorias } from '../../lib/datos.ts'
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
  tags: string[]
  herramientas: string[]
  variables: FilaVariable[]
  partes: { uid: number; titulo: string; cuerpo: string }[]
  notas: string
  requiere: string[]
  vista: PromptDatos['vista']
  vistaHtml: string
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
      tags: [],
      herramientas: ['chatgpt', 'claude'],
      variables: [],
      partes: [{ uid: nuevoUid(), titulo: 'Prompt', cuerpo: '' }],
      notas: '',
      requiere: [],
      vista: 'texto',
      vistaHtml: '',
    }
  }
  return {
    titulo: p.titulo,
    descripcion: p.descripcion,
    categoria: p.categoria,
    estado: p.estado,
    tags: [...p.tags],
    herramientas: [...p.herramientas],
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
    requiere: [...p.requiere],
    vista: p.vista,
    vistaHtml: p.vistaHtml,
  }
}

function aDatos(b: Borrador): unknown {
  return {
    titulo: b.titulo,
    descripcion: b.descripcion,
    categoria: b.categoria,
    estado: b.estado,
    tags: b.tags,
    herramientas: b.herramientas,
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
    requiere: b.requiere,
    vista: b.vista,
    vistaHtml: b.vistaHtml,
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

export function Editor({ prompt, kits = [], prompts = [] }: { prompt?: Prompt; kits?: Kit[]; prompts?: Prompt[] }) {
  const categorias = useCategorias()
  const herramientasUsadas = useMemo(() => unicos(prompts, (p) => p.herramientas), [prompts])
  const tagsUsados = useMemo(() => unicos(prompts, (p) => p.tags), [prompts])
  const { autor } = useMiembro()
  const [b, setB] = useState<Borrador>(() => desdePrompt(prompt))
  const [inicial] = useState(() => JSON.stringify(desdePrompt(prompt), (k, v) => (k === 'uid' ? undefined : v)))
  const [versionAbierta, setVersionAbierta] = useState(prompt?.version ?? 0)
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
        irA.editar(id)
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
            <select id="e-cat" value={b.categoria} onChange={(e) => set('categoria', e.target.value)}>
              {!categorias.lista.some((c) => c.id === b.categoria) && <option value={b.categoria}>{b.categoria} (ya no existe)</option>}
              {categorias.lista.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
            <small className="sutil">¿Falta una? Un admin puede crearla en Ajustes → Categorías.</small>
          </div>
          <div className="campo">
            <label htmlFor="e-estado">Estado</label>
            <select id="e-estado" value={b.estado} onChange={(e) => set('estado', e.target.value as Borrador['estado'])}>
              {ESTADOS.map((s) => <option key={s} value={s}>{ETIQUETA_ESTADO[s]}</option>)}
            </select>
            <small className="sutil">Probado = funcionó 3+ veces. Listo = probado y con ejemplos subidos.</small>
          </div>
          <div className="campo">
            <label htmlFor="e-vista">Formato del contenido</label>
            <select id="e-vista" value={b.vista} onChange={(e) => set('vista', e.target.value as Borrador['vista'])}>
              {VISTAS.map((v) => <option key={v} value={v}>{ETIQUETA_VISTA[v]}</option>)}
            </select>
            <small className="sutil">Código: para prompts técnicos o en Markdown (Claude Code, Cursor…). Se ve como editor con números de línea.</small>
          </div>
          <div className="campo span-2">
            <SelectorChips
              etiqueta="Herramientas donde funciona"
              requerido
              valor={b.herramientas}
              onChange={(v) => set('herramientas', v)}
              sugeridas={HERRAMIENTAS_SUGERIDAS}
              usadas={herramientasUsadas}
              max={10}
              ayuda="Marca dónde se pega este prompt. Si falta alguna, escríbela abajo."
            />
          </div>
          <div className="campo span-2">
            <SelectorChips
              etiqueta="Tags"
              valor={b.tags}
              onChange={(v) => set('tags', v)}
              sugeridas={TAGS_SUGERIDOS}
              usadas={tagsUsados}
              max={15}
              ayuda="Sirven para filtrar el catálogo. Elige los que apliquen o agrega uno nuevo."
            />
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
        <details className="explica" open={b.variables.length === 0}>
          <summary>¿Qué es una variable? (ejemplo)</summary>
          <div className="explica-pasos">
            <p>Una variable es un <strong>hueco</strong> en el prompt que cambia cada vez que lo usas. En vez de escribir un prompt para cada cliente, escribes uno solo con huecos, y al usarlo la app te muestra un formulario para llenarlos.</p>
            <ol>
              <li>
                En el texto del paso pones el hueco entre llaves dobles:
                <pre className="preview">Crea un logo minimalista para {'{{negocio}}'}, una {'{{rubro}}'} de La Paz, con colores {'{{colores}}'}.</pre>
              </li>
              <li>
                Aquí abajo declaras cada hueco (o tocas <strong>Agregar detectadas</strong> y se crean solas):
                <div className="tabla-scroll">
                  <table>
                    <thead><tr><th>Key (lo que va entre llaves)</th><th>Etiqueta (lo que ve quien lo usa)</th><th>Tipo</th><th>Ejemplo / por defecto</th></tr></thead>
                    <tbody>
                      <tr><td><code>negocio</code></td><td>Nombre del negocio</td><td>Texto corto</td><td>Ejemplo: Café Illimani</td></tr>
                      <tr><td><code>rubro</code></td><td>Tipo de negocio</td><td>Texto corto</td><td>Ejemplo: cafetería</td></tr>
                      <tr><td><code>colores</code></td><td>Colores</td><td>Lista de opciones: cálidos, fríos, neutros</td><td>Por defecto: neutros</td></tr>
                    </tbody>
                  </table>
                </div>
              </li>
              <li>
                Al usar el prompt, la persona llena "Nombre del negocio = Panadería Sopocachi", "Tipo de negocio = panadería", y copia:
                <pre className="preview">Crea un logo minimalista para Panadería Sopocachi, una panadería de La Paz, con colores neutros.</pre>
              </li>
            </ol>
            <p className="sutil pequeno"><strong>Por defecto</strong> se usa si la persona deja el campo vacío. <strong>Ejemplo</strong> solo se muestra como pista gris dentro del campo. <strong>Obligatoria</strong> avisa si falta antes de copiar.</p>
          </div>
        </details>
        {sinDeclarar.length > 0 && <p className="aviso">Usadas en el texto pero sin declarar: {sinDeclarar.map((k) => `{{${k}}}`).join(', ')}</p>}
        {sinUsar.length > 0 && <p className="sutil pequeno">Declaradas pero no usadas en ningún paso: {sinUsar.join(', ')}</p>}
        {b.variables.length === 0 && <p className="sutil">Sin variables: el prompt se copia tal cual.</p>}
        {b.variables.map((v, i) => (
          <div key={v.uid} className="bloque variable">
            <div className="form grid-4">
              <div className="campo">
                <label htmlFor={`v-label-${v.uid}`}>Etiqueta <span className="sutil pequeno">(lo que ve quien lo usa)</span></label>
                <input
                  id={`v-label-${v.uid}`}
                  value={v.label}
                  onChange={(e) => setVar(v.uid, { label: e.target.value, ...(v.key === '' || v.key === aKey(v.label) ? { key: aKey(e.target.value) } : {}) })}
                  placeholder="Nombre del negocio"
                />
              </div>
              <div className="campo">
                <label htmlFor={`v-key-${v.uid}`}>En el texto <span className="sutil pequeno">{`{{${v.key || '…'}}}`}</span></label>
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
                <label htmlFor={`v-def-${v.uid}`}>Por defecto <span className="sutil pequeno">(si lo dejan vacío)</span></label>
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
        <h2>Necesita</h2>
        <p className="sutil pequeno">Skills o plugins que hay que tener activos para que este prompt rinda (máx. 10).</p>
        {kits.length === 0 ? (
          <p className="sutil">Todavía no hay skills ni plugins registrados. Agrégalos en las secciones <a href="#/skills">Skills</a> y <a href="#/plugins">Plugins</a>.</p>
        ) : (
          <div className="grupos-kits">
            {(['skill', 'plugin'] as const).map((t) => {
              const delTipo = kits.filter((k) => k.tipo === t)
              if (delTipo.length === 0) return null
              return (
                <fieldset key={t} className="grupo-kits">
                  <legend>{ETIQUETA_TIPO_KIT_PLURAL[t]}</legend>
                  {delTipo.map((k) => (
                    <label key={k.id} className="check">
                      <input
                        type="checkbox"
                        checked={b.requiere.includes(k.id)}
                        disabled={!b.requiere.includes(k.id) && b.requiere.length >= 10}
                        onChange={(e) => set('requiere', e.target.checked ? [...b.requiere, k.id] : b.requiere.filter((x) => x !== k.id))}
                      />
                      {k.nombre} <span className="sutil pequeno">· {k.plataformas.join(', ')}</span>
                    </label>
                  ))}
                </fieldset>
              )
            })}
          </div>
        )}
      </section>

      <section className="panel"><h2>Referencias y ejemplos</h2><p className="sutil pequeno">Pega un ejemplo HTML del resultado. Se mostrará junto a las imágenes, videos y enlaces de referencia.</p><label htmlFor="ejemplo-html">Ejemplo visual en HTML</label><textarea id="ejemplo-html" className="mono" rows={10} value={b.vistaHtml} onChange={(e) => set('vistaHtml', e.target.value)} /></section>
      {prompt ? <Recursos col="prompts" dueno={{ ...prompt, version: versionAbierta }} editable alCambiarVersion={setVersionAbierta} /> : <p className="sutil pequeno">Guarda primero para agregar imágenes, videos y enlaces.</p>}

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
