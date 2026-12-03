import { useState } from 'react'
import type { Kit, Prompt, Variable } from '../../../schema/prompt.schema.ts'
import { ETIQUETA_ESTADO, ETIQUETA_TIPO_KIT, fechaCorta, haceCuanto, useCategorias } from '../../lib/datos.ts'
import { Icono } from '../../components/Icono.tsx'
import { eliminarPrompt } from '../../lib/repo.ts'
import { useMiembro } from '../../lib/sesion.tsx'
import { Recursos } from '../recursos/Recursos.tsx'
import { almacen } from '../../lib/almacen.ts'
import { faltantes, rellenar, segmentar, variablesDe, type Segmento, type Valores } from '../../lib/plantilla.ts'
import { irA } from '../../lib/useRuta.ts'
import { MarkdownDiferido as Markdown } from '../../components/MarkdownDiferido.tsx'
import { BotonCopiar } from '../../components/BotonCopiar.tsx'

export function Detalle({ prompt, kits = [] }: { prompt: Prompt; kits?: Kit[] }) {
  const necesita = prompt.requiere.map((id) => kits.find((k) => k.id === id)).filter((k): k is Kit => Boolean(k))
  const { esAdmin } = useMiembro()
  const categorias = useCategorias()
  const [valores, setValores] = useState<Valores>(() => almacen.valores(prompt.id))
  const [parteActiva, setParteActiva] = useState(0)
  // Los prompts en modo código abren en el editor con números de línea; "Ver con formato" muestra el documento.
  const [formato, setFormato] = useState(false)

  // App monta un Detalle nuevo por prompt (key={id}), así el estado nunca se cruza entre prompts.
  function cambiar(key: string, valor: string) {
    const nuevos = { ...valores, [key]: valor }
    setValores(nuevos)
    almacen.guardarValores(prompt.id, nuevos)
  }

  async function eliminar() {
    if (!confirm(`¿Eliminar "${prompt.titulo}"? Los archivos subidos quedan en R2 hasta que los borres.`)) return
    try {
      await eliminarPrompt(prompt.id)
      irA.catalogo()
    } catch (e) {
      alert(`No se pudo eliminar: ${(e as Error).message}`)
    }
  }

  function limpiar() {
    setValores({})
    almacen.guardarValores(prompt.id, {})
  }

  const parte = prompt.partes[Math.min(parteActiva, prompt.partes.length - 1)]
  const usadasEnParte = variablesDe(parte.cuerpo)
  const faltan = faltantes(parte.cuerpo, prompt, valores)
  const multiparte = prompt.partes.length > 1

  return (
    <main className="contenedor detalle">
      <div className="barra-detalle">
        <button className="btn-link volver" onClick={irA.catalogo}>
          <Icono nombre="flecha-izq" tamano={16} /> Prompts
        </button>
        <div className="acciones">
          <button className="btn" onClick={() => irA.editar(prompt.id)}>Editar</button>
          {esAdmin && <button className="btn btn-peligro" onClick={eliminar}>Eliminar</button>}
        </div>
      </div>

      <header className={`ficha-cabecera ${categorias.clase(prompt.categoria)}`}>
        <span className="ficha-icono" aria-hidden="true"><Icono nombre="prompt" tamano={28} /></span>
        <div className="ficha-identidad">
          <div className="meta">
            <span className="tipo-recurso"><Icono nombre="prompt" tamano={14} />Prompt</span>
            <span className="etiqueta">{categorias.nombre(prompt.categoria)}</span>
            <span className={`estado estado-${prompt.estado}`}>{ETIQUETA_ESTADO[prompt.estado]}</span>
          </div>
          <h1>{prompt.titulo}</h1>
          {prompt.descripcion && <p className="ficha-desc">{prompt.descripcion}</p>}
          <p className="pequeno sutil">
            v{prompt.version} · actualizado <time dateTime={prompt.actualizadoEn.toISOString()} title={fechaCorta(prompt.actualizadoEn)}>{haceCuanto(prompt.actualizadoEn)}</time> por {prompt.actualizadoPor.nombre || 'alguien'}
          </p>
          <ul className="plataformas plataformas-grandes" aria-label="Pegar en">
            {prompt.herramientas.map((x) => <li key={x}>{x}</li>)}
          </ul>
          {prompt.tags.length > 0 && <p className="pequeno sutil">#{prompt.tags.join(' #')}</p>}
          {necesita.length > 0 && (
            <div className="necesita">
              <span className="sutil pequeno">Necesita:</span>
              {necesita.map((k) => (
                <a key={k.id} href={`#/k/${k.id}`} className={`chip-kit kit-${k.tipo}`}>
                  <span className="chip-kit-tipo">{ETIQUETA_TIPO_KIT[k.tipo]}</span> {k.nombre}
                </a>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="detalle-grid">
        <section className="panel" aria-labelledby="t-vars">
          <div className="panel-cabecera">
            <h2 id="t-vars">Variables</h2>
            {Object.keys(valores).length > 0 && (
              <button className="btn-link" onClick={limpiar}>
                Limpiar
              </button>
            )}
          </div>
          {prompt.variables.length === 0 && <p className="sutil">Este prompt no tiene variables: cópialo tal cual.</p>}
          <form className="form" onSubmit={(e) => e.preventDefault()}>
            {prompt.variables.map((v) => (
              <Campo
                key={v.key}
                v={v}
                valor={valores[v.key] ?? ''}
                onChange={(x) => cambiar(v.key, x)}
                atenuado={multiparte && !usadasEnParte.has(v.key)}
              />
            ))}
          </form>
        </section>

        <section className="panel" aria-labelledby="t-prev">
          <div className="panel-cabecera">
            <h2 id="t-prev">Contenido del prompt</h2>
            <BotonCopiar texto={rellenar(parte.cuerpo, prompt, valores)} etiqueta={multiparte ? 'Copiar este paso' : 'Copiar prompt'} principal />
          </div>

          {multiparte && (
            <div className="pasos" role="tablist">
              {prompt.partes.map((p, i) => (
                <button
                  key={i}
                  role="tab"
                  aria-selected={i === parteActiva}
                  className={`paso ${i === parteActiva ? 'activo' : ''}`}
                  onClick={() => setParteActiva(i)}
                >
                  {p.titulo}
                </button>
              ))}
            </div>
          )}

          {faltan.length > 0 && (
            <p className="aviso" role="status">
              Falta: {faltan.map((v) => v.label).join(', ')}
            </p>
          )}

          <div className="pestanas" role="group" aria-label="Vista del prompt">
            <button type="button" className="pestana" aria-pressed={!formato} onClick={() => setFormato(false)}><Icono nombre="codigo" tamano={16} /> Texto</button>
            <button type="button" className="pestana" aria-pressed={formato} onClick={() => setFormato(true)}><Icono nombre="documento" tamano={16} /> Con formato</button>
          </div>
          {formato ? (
            <Markdown texto={rellenar(parte.cuerpo, prompt, valores)} />
          ) : prompt.vista === 'codigo' ? (
            <VistaCodigo segmentos={segmentar(parte.cuerpo, prompt, valores)} />
          ) : (
            <pre className="preview">
              {segmentar(parte.cuerpo, prompt, valores).map((s, i) =>
                s.tipo === 'texto' ? (
                  s.texto
                ) : (
                  <mark key={i} className={s.vacio ? 'var vacia' : 'var'} title={s.key}>
                    {s.valor}
                  </mark>
                ),
              )}
            </pre>
          )}
        </section>
      </div>

      {prompt.notas && (
        <section className="panel notas">
          <h2>Notas de uso</h2>
          <pre className="notas-texto">{prompt.notas}</pre>
        </section>
      )}

      <Recursos col="prompts" dueno={prompt} html={prompt.vistaHtml} />

      {/* Solo en celular: Copiar siempre a mano mientras se rellenan las variables */}
      <div className="barra-copiar-movil">
        <span className="pequeno sutil">{faltan.length > 0 ? faltan.length === 1 ? 'Falta 1 dato' : `Faltan ${faltan.length} datos` : multiparte ? parte.titulo : 'Listo para copiar'}</span>
        <BotonCopiar texto={rellenar(parte.cuerpo, prompt, valores)} etiqueta={multiparte ? 'Copiar paso' : 'Copiar'} principal />
      </div>
    </main>
  )
}

function Campo({ v, valor, onChange, atenuado }: { v: Variable; valor: string; onChange: (x: string) => void; atenuado: boolean }) {
  const id = `var-${v.key}`
  const placeholder = v.ejemplo ? `Ej.: ${v.ejemplo}` : v.default !== undefined ? String(v.default) : ''
  return (
    <div className={`campo ${atenuado ? 'atenuado' : ''}`}>
      <label htmlFor={id}>
        {v.label}
        {v.requerido && <span className="req" aria-label="requerido"> *</span>}
      </label>
      {v.tipo === 'textarea' ? (
        <textarea id={id} rows={4} value={valor} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : v.tipo === 'select' ? (
        <select id={id} value={valor || String(v.default ?? '')} onChange={(e) => onChange(e.target.value)}>
          {v.default === undefined && <option value="">— elegir —</option>}
          {v.opciones!.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <input id={id} type={v.tipo === 'numero' ? 'number' : 'text'} value={valor} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
      {v.ayuda && <small className="sutil">{v.ayuda}</small>}
    </div>
  )
}

type Trozo = { texto: string; var?: { key: string; vacio: boolean } }

/** Parte los segmentos en líneas (una variable puede traer saltos de línea). */
function enLineas(segmentos: Segmento[]): Trozo[][] {
  const lineas: Trozo[][] = [[]]
  for (const s of segmentos) {
    const texto = s.tipo === 'texto' ? s.texto : s.valor
    texto.split('\n').forEach((pedazo, i) => {
      if (i > 0) lineas.push([])
      if (pedazo) lineas[lineas.length - 1].push(s.tipo === 'texto' ? { texto: pedazo } : { texto: pedazo, var: { key: s.key, vacio: s.vacio } })
    })
  }
  return lineas
}

/** Clase de resaltado Markdown según cómo empieza la línea. */
function claseLinea(linea: Trozo[]): string {
  const inicio = linea[0] && !linea[0].var ? linea[0].texto : ''
  if (/^#{1,6}\s/.test(inicio)) return 'md-titulo'
  if (/^\s*([-*+]|\d+[.)])\s/.test(inicio)) return 'md-lista'
  if (/^\s*>/.test(inicio)) return 'md-cita'
  if (/^\s*(```|<!--)/.test(inicio)) return 'md-meta'
  return ''
}

/** Vista previa estilo editor: números de línea y resaltado ligero de Markdown. */
function VistaCodigo({ segmentos }: { segmentos: Segmento[] }) {
  const lineas = enLineas(segmentos)
  return (
    <div className="codigo" role="region" aria-label="Vista previa en código">
      <div className="codigo-barra" aria-hidden="true">
        <span className="codigo-puntos"><i /><i /><i /></span>
        <span>prompt.md · {lineas.length} líneas</span>
      </div>
      <pre className="codigo-cuerpo">
        <code>
          {lineas.map((l, i) => (
            <span key={i} className={`codigo-linea ${claseLinea(l)}`}>
              {l.map((t, j) =>
                t.var ? (
                  <mark key={j} className={t.var.vacio ? 'var vacia' : 'var'} title={t.var.key}>{t.texto}</mark>
                ) : (
                  t.texto
                ),
              )}
              {'\n'}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}
