import { Recursos } from '../recursos/Recursos.tsx'
import { useEffect, useState } from 'react'
import { ESTADOS, ORIGENES_KIT, PLATAFORMAS_SUGERIDAS, TAGS_KIT_SUGERIDOS, type TipoKit } from '../../../schema/constantes.ts'
import { SelectorChips } from '../../components/SelectorChips.tsx'
import { KitDatosSchema, type Kit, type KitDatos } from '../../../schema/prompt.schema.ts'
import { ETIQUETA_ESTADO, ETIQUETA_ORIGEN, ETIQUETA_TIPO_KIT, unicos } from '../../lib/datos.ts'
import { ConflictoVersion, crearKit, guardarKit } from '../../lib/repo.ts'
import { useMiembro } from '../../lib/sesion.tsx'
import { irA } from '../../lib/useRuta.ts'
import { GuiaInstalacion } from '../../components/guia-instalacion/GuiaInstalacion.tsx'
import { MarkdownDiferido as Markdown } from '../../components/MarkdownDiferido.tsx'
import { Icono } from '../../components/Icono.tsx'
import { analizarRiesgos, parsearInstalacion, PLANTILLAS_INSTALACION, PLATAFORMAS_CLAUDE } from '../../lib/instalacion.ts'

type Borrador = KitDatos

const PLANTILLA_SKILL = `---
name: nombre-de-la-skill
description: Cuándo usar esta skill, en una oración. Es lo que la IA lee para decidir activarla.
---

# Nombre de la skill

## Cuándo usarla
- ...

## Pasos
1. ...

## Reglas
- ...
`

const AYUDA: Record<TipoKit, { paraQue: string; comoFunciona: string; comoSeUsa: string; instalacion: string }> = {
  skill: {
    paraQue: 'Qué problema resuelve y en qué tareas conviene activarla. Ej.: "Genera propuestas comerciales con el formato de CTRLHACK".',
    comoFunciona: 'Qué hace por dentro: qué lee, qué pasos sigue, qué archivos o scripts trae.',
    comoSeUsa: 'Cómo se invoca: comando (/nombre), frase que la activa, qué datos hay que darle y qué devuelve.',
    instalacion: 'Ej.: copiar la carpeta a ~/.claude/skills/ o subir el .zip en Configuración → Capacidades → Skills.',
  },
  plugin: {
    paraQue: 'Qué agrega a la herramienta y para qué tareas lo usan ustedes.',
    comoFunciona: 'Qué conecta o expone: comandos, conectores, servidores MCP, permisos que pide.',
    comoSeUsa: 'Cómo se usa una vez instalado: comandos, menús, ejemplos de pedidos.',
    instalacion: 'Ej.: /plugin install nombre@marketplace, o npx …, o desde la tienda de la herramienta.',
  },
}

function desdeKit(tipo: TipoKit, k?: Kit): Borrador {
  if (!k) {
    return {
      tipo,
      origen: 'propio',
      nombre: '',
      descripcion: '',
      plataformas: ['claude'],
      tags: [],
      estado: 'borrador',
      paraQue: '',
      comoFunciona: '',
      comoSeUsa: '',
      instalacion: '',
      enlace: '',
      contenido: tipo === 'skill' ? PLANTILLA_SKILL : '',
      vistaHtml: '',
    }
  }
  const { id: _i, version: _v, portada: _p, creadoPor: _c, actualizadoPor: _a, creadoEn: _ce, actualizadoEn: _ae, ...datos } = k
  return { ...datos, plataformas: [...k.plataformas], tags: [...k.tags] }
}

export function KitEditor({ tipo, kit, kits = [] }: { tipo: TipoKit; kit?: Kit; kits?: Kit[] }) {
  const platUsadas = unicos(kits, (k) => k.plataformas)
  const tagsUsados = unicos(kits, (k) => k.tags)
  const { autor } = useMiembro()
  const [b, setB] = useState<Borrador>(() => desdeKit(tipo, kit))
  const [inicial] = useState(() => JSON.stringify(desdeKit(tipo, kit)))
  const [versionAbierta, setVersionAbierta] = useState(kit?.version ?? 0)
  const [previa, setPrevia] = useState(false)
  const [errores, setErrores] = useState<string[]>([])
  const [guardando, setGuardando] = useState(false)
  const sucio = JSON.stringify(b) !== inicial
  const ayuda = AYUDA[b.tipo]

  useEffect(() => {
    if (!sucio) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [sucio])

  const set = <K extends keyof Borrador>(k: K, v: Borrador[K]) => setB((x) => ({ ...x, [k]: v }))

  async function guardar() {
    const contenido = b.contenido === PLANTILLA_SKILL ? '' : b.contenido
    const res = KitDatosSchema.safeParse({ ...b, contenido })
    if (!res.success) {
      setErrores(res.error.issues.map((i) => `${i.path.length ? i.path.join(' › ') + ': ' : ''}${i.message}`))
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setErrores([])
    setGuardando(true)
    try {
      if (kit) {
        await guardarKit(kit.id, versionAbierta, res.data, autor)
        irA.kit(kit.id)
      } else {
        irA.editarKit(await crearKit(res.data, autor))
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
    if (kit) irA.kit(kit.id)
    else irA.kits(tipo)
  }

  const etiqueta = ETIQUETA_TIPO_KIT[b.tipo]

  return (
    <main className="contenedor editor">
      <div className="barra-detalle">
        <h1>{kit ? `Editar: ${kit.nombre}` : `Nuevo ${etiqueta.toLowerCase()}`}</h1>
        <div className="acciones">
          <button className="btn" onClick={cancelar}>Cancelar</button>
          <button className="btn btn-principal" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>

      {kit && kit.version !== versionAbierta && (
        <p className="aviso" role="status">{kit.actualizadoPor.nombre} guardó una versión nueva mientras editabas. Si guardas ahora se va a rechazar para no pisar sus cambios.</p>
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
            <label htmlFor="k-nombre">Nombre <span className="req">*</span></label>
            <input id="k-nombre" value={b.nombre} onChange={(e) => set('nombre', e.target.value)} placeholder={b.tipo === 'skill' ? 'Ej.: Propuestas comerciales CTRLHACK' : 'Ej.: Figma MCP'} />
          </div>
          <div className="campo span-2">
            <label htmlFor="k-desc">Descripción corta <span className="req">*</span> <span className="sutil pequeno">({b.descripcion.length}/200)</span></label>
            <input id="k-desc" maxLength={200} value={b.descripcion} onChange={(e) => set('descripcion', e.target.value)} placeholder="Qué es, en una línea" />
          </div>
          <div className="campo">
            <label htmlFor="k-origen">Origen</label>
            <select id="k-origen" value={b.origen} onChange={(e) => set('origen', e.target.value as Borrador['origen'])}>
              {ORIGENES_KIT.map((o) => <option key={o} value={o}>{ETIQUETA_ORIGEN[o]}</option>)}
            </select>
            <small className="sutil">Propio: lo hicieron ustedes (guarda el contenido). De terceros: ficha + enlace oficial.</small>
          </div>
          <div className="campo">
            <label htmlFor="k-estado">Estado</label>
            <select id="k-estado" value={b.estado} onChange={(e) => set('estado', e.target.value as Borrador['estado'])}>
              {ESTADOS.map((s) => <option key={s} value={s}>{ETIQUETA_ESTADO[s]}</option>)}
            </select>
          </div>
          <div className="campo span-2">
            <SelectorChips
              etiqueta="Plataformas donde funciona"
              requerido
              valor={b.plataformas}
              onChange={(v) => set('plataformas', v)}
              sugeridas={PLATAFORMAS_SUGERIDAS}
              usadas={platUsadas}
              max={10}
            />
          </div>
          <div className="campo span-2">
            <SelectorChips etiqueta="Tags" valor={b.tags} onChange={(v) => set('tags', v)} sugeridas={TAGS_KIT_SUGERIDOS} usadas={tagsUsados} max={15} />
          </div>
          <div className="campo span-2">
            <label htmlFor="k-enlace">Enlace {b.origen === 'tercero' ? '(página oficial o repositorio)' : '(opcional: repo, doc)'}</label>
            <input id="k-enlace" type="url" value={b.enlace} onChange={(e) => set('enlace', e.target.value)} placeholder="https://…" />
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>Explicación</h2>
        <div className="form">
          <div className="campo">
            <label htmlFor="k-para">Para qué sirve <span className="req">*</span></label>
            <textarea id="k-para" rows={3} value={b.paraQue} onChange={(e) => set('paraQue', e.target.value)} placeholder={ayuda.paraQue} />
          </div>
          <div className="campo">
            <label htmlFor="k-como">Cómo funciona</label>
            <textarea id="k-como" rows={4} value={b.comoFunciona} onChange={(e) => set('comoFunciona', e.target.value)} placeholder={ayuda.comoFunciona} />
          </div>
          <div className="campo">
            <label htmlFor="k-uso">Cómo se usa <span className="req">*</span></label>
            <textarea id="k-uso" rows={4} value={b.comoSeUsa} onChange={(e) => set('comoSeUsa', e.target.value)} placeholder={ayuda.comoSeUsa} />
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>Instalación</h2>
        <div className="campo">
          <label htmlFor="k-inst">Pasos o comando</label>
          <div className="plantillas" role="group" aria-label="Insertar plantilla de instalación">
            <span className="pequeno sutil">Empezar con una plantilla:</span>
            {PLANTILLAS_INSTALACION.filter((t) => t.para === 'ambos' || t.para === b.tipo).map((t) => (
              <button
                key={t.id}
                type="button"
                className="chip chip-sm"
                onClick={() => set('instalacion', b.instalacion.trim() ? `${b.instalacion.trimEnd()}\n\n${t.texto}` : t.texto)}
                title={b.instalacion.trim() ? 'Se agrega al final de lo que ya escribiste' : undefined}
              >
                + {t.etiqueta}
              </button>
            ))}
          </div>
          <textarea id="k-inst" className="mono" rows={6} value={b.instalacion} onChange={(e) => set('instalacion', e.target.value)} placeholder={ayuda.instalacion} aria-describedby="k-inst-ayuda" />
          <details className="ayuda-formato" id="k-inst-ayuda">
            <summary>Cómo escribir los pasos</summary>
            <ul className="pequeno">
              <li>Separa cada paso con una línea en blanco o numéralos (1., 2., …).</li>
              <li>Para pasos de una sola plataforma, escribe antes una línea <code>Claude Web:</code>, <code>Claude Desktop:</code> o <code>Claude Code:</code>. <code>General:</code> vuelve a valer para todas. Si no marcas ninguna, la ficha no muestra selector de plataforma.</li>
              <li>Las líneas que empiezan con <code>$</code>, <code>/</code>, <code>npx</code> o <code>~/</code>, y los bloques <code>```</code>, se muestran como comandos copiables.</li>
              <li>Rutas con <code>~/.claude/</code> se marcan como instalación global; <code>.claude/</code> como "solo este proyecto".</li>
              <li>Las plantillas son una base: reemplaza lo que está entre <code>&lt; &gt;</code> y revisa que los menús sigan igual en la app.</li>
            </ul>
          </details>
        </div>
        {b.instalacion.trim() && (
          <details className="vista-previa" open>
            <summary>Vista previa en la ficha</summary>
            <GuiaInstalacion
              clave="vista-previa-editor"
              pasos={parsearInstalacion(b.instalacion)}
              opciones={PLATAFORMAS_CLAUDE}
              avisos={analizarRiesgos(b.instalacion, b.contenido)}
              textoCompleto={b.instalacion}
              plataformas={b.plataformas}
            />
          </details>
        )}
      </section>

      <section className="panel">
        <h2>{b.tipo === 'skill' ? 'Contenido (SKILL.md)' : 'Contenido / configuración'}</h2>
        <p className="sutil pequeno">
          {b.origen === 'propio'
            ? 'Pega aquí el texto principal para copiarlo o descargarlo desde la ficha. Si son varios archivos, súbelos como .zip en la ficha después de guardar.'
            : 'Opcional en los de terceros: una config de ejemplo o los comandos que ustedes usan.'}
        </p>
        <div className="pestanas" role="group" aria-label="Modo del contenido">
          <button type="button" className="pestana" aria-pressed={!previa} onClick={() => setPrevia(false)}><Icono nombre="codigo" tamano={16} /> Editar</button>
          <button type="button" className="pestana" aria-pressed={previa} onClick={() => setPrevia(true)} disabled={!b.contenido.trim()}><Icono nombre="documento" tamano={16} /> Vista previa</button>
        </div>
        {previa && b.contenido.trim() ? (
          <Markdown texto={b.contenido} indice={false} />
        ) : (
          <textarea className="mono" rows={16} value={b.contenido} onChange={(e) => set('contenido', e.target.value)} aria-label="Contenido" />
        )}
      </section>

      <p className="sutil pequeno">Los archivos descargables y las capturas se agregan aquí después de guardar.</p>

      <section className="panel"><h2>Referencias y ejemplos</h2><p className="sutil pequeno">Pega un ejemplo HTML del resultado. Se mostrará junto a las imágenes, videos y enlaces de referencia.</p><label htmlFor="ejemplo-html">Ejemplo visual en HTML</label><textarea id="ejemplo-html" className="mono" rows={10} value={b.vistaHtml} onChange={(e) => set('vistaHtml', e.target.value)} /></section>
      {kit ? <Recursos col="kits" dueno={{ ...kit, version: versionAbierta }} editable conAdjuntos alCambiarVersion={setVersionAbierta} /> : <p className="sutil pequeno">Guarda primero para agregar imágenes, videos, enlaces y archivos.</p>}

      <div className="barra-final">
        <button className="btn" onClick={cancelar}>Cancelar</button>
        <button className="btn btn-principal" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : kit ? 'Guardar cambios' : `Crear ${etiqueta.toLowerCase()}`}</button>
      </div>
    </main>
  )
}
