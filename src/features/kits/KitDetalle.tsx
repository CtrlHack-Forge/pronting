import { useState } from 'react'
import { Markdown } from '../../components/Markdown.tsx'
import type { Kit, Prompt } from '../../../schema/prompt.schema.ts'
import { BotonCopiar } from '../../components/BotonCopiar.tsx'
import { GuiaInstalacion } from '../../components/guia-instalacion/GuiaInstalacion.tsx'
import { analizarRiesgos, parsearInstalacion, PLATAFORMAS_CLAUDE } from '../../lib/instalacion.ts'
import { useCategorias, ETIQUETA_ESTADO, ETIQUETA_ORIGEN, ETIQUETA_TIPO_KIT, ETIQUETA_TIPO_KIT_PLURAL, fechaCorta } from '../../lib/datos.ts'
import { eliminarKit } from '../../lib/repo.ts'
import { useMiembro } from '../../lib/sesion.tsx'
import { irA } from '../../lib/useRuta.ts'
import { Recursos } from '../recursos/Recursos.tsx'

/** Descarga el contenido como archivo (.md para skills, .json/.txt si parece config). */
function descargarContenido(kit: Kit) {
  const esJson = /^\s*[{[]/.test(kit.contenido)
  const nombre = kit.tipo === 'skill' ? 'SKILL.md' : `${kit.id}.${esJson ? 'json' : 'md'}`
  const url = URL.createObjectURL(new Blob([kit.contenido], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Seccion({ titulo, texto }: { titulo: string; texto: string }) {
  if (!texto.trim()) return null
  return (
    <section className="panel">
      <h2>{titulo}</h2>
      <p className="texto-largo">{texto}</p>
    </section>
  )
}

export function KitDetalle({ kit, prompts }: { kit: Kit; prompts: Prompt[] }) {
  const { esAdmin } = useMiembro()
  const [formato, setFormato] = useState(true)
  const categorias = useCategorias()
  const usadoEn = prompts.filter((p) => p.requiere.includes(kit.id))

  async function eliminar() {
    const aviso = usadoEn.length ? ` Lo usan ${usadoEn.length} prompt(s); quedarán sin este enlace.` : ''
    if (!confirm(`¿Eliminar "${kit.nombre}"?${aviso} Los archivos subidos quedan en R2 hasta que los borres.`)) return
    try {
      await eliminarKit(kit.id)
      irA.kits(kit.tipo)
    } catch (e) {
      alert(`No se pudo eliminar: ${(e as Error).message}`)
    }
  }

  return (
    <main className="contenedor detalle">
      <div className="barra-detalle">
        <button className="btn-link volver" onClick={() => irA.kits(kit.tipo)}>← {ETIQUETA_TIPO_KIT_PLURAL[kit.tipo]}</button>
        <div className="acciones">
          <button className="btn" onClick={() => irA.editarKit(kit.id)}>Editar</button>
          {esAdmin && <button className="btn btn-peligro" onClick={eliminar}>Eliminar</button>}
        </div>
      </div>

      <header className="detalle-cabecera">
        <div className="meta">
          <span className={`etiqueta kit-${kit.tipo}`}>{ETIQUETA_TIPO_KIT[kit.tipo]}</span>
          <span className="estado">{ETIQUETA_ORIGEN[kit.origen]}</span>
          <span className={`estado estado-${kit.estado}`}>{ETIQUETA_ESTADO[kit.estado]}</span>
          <span className="sutil">v{kit.version} · {fechaCorta(kit.actualizadoEn)} · {kit.actualizadoPor.nombre}</span>
        </div>
        <h1>{kit.nombre}</h1>
        <p>{kit.descripcion}</p>
        <p className="sutil pequeno">
          Funciona en: {kit.plataformas.join(' · ')} {kit.tags.length > 0 && <>· #{kit.tags.join(' #')}</>}
        </p>
        {kit.enlace && (
          <p>
            <a href={kit.enlace} target="_blank" rel="noreferrer noopener">{kit.origen === 'tercero' ? 'Página oficial / repositorio ↗' : 'Enlace ↗'}</a>
          </p>
        )}
      </header>

      <Seccion titulo="Para qué sirve" texto={kit.paraQue} />
      <Seccion titulo="Cómo funciona" texto={kit.comoFunciona} />
      <Seccion titulo="Cómo se usa" texto={kit.comoSeUsa} />

      {kit.instalacion.trim() && (
        <section className="panel">
          <div className="panel-cabecera">
            <h2>Instalación</h2>
            <BotonCopiar texto={kit.instalacion} />
          </div>
          <GuiaInstalacion
            clave={kit.id}
            pasos={parsearInstalacion(kit.instalacion)}
            opciones={PLATAFORMAS_CLAUDE}
            avisos={analizarRiesgos(kit.instalacion, kit.contenido)}
            textoCompleto={kit.instalacion}
          />
        </section>
      )}

      {kit.contenido.trim() && (
        <section className="panel">
          <div className="panel-cabecera">
            <h2>{kit.tipo === 'skill' ? 'Contenido (SKILL.md)' : 'Contenido / configuración'}</h2>
            <div className="acciones">
              <button className="btn" onClick={() => descargarContenido(kit)}>Descargar</button>
              <BotonCopiar texto={kit.contenido} principal />
            </div>
          </div>
          <div className="markdown-opciones" aria-label="Vista del contenido">
            <button type="button" className={formato ? 'btn btn-principal' : 'btn'} aria-pressed={formato} onClick={() => setFormato(true)}>Documento</button>
            <button type="button" className={!formato ? 'btn btn-principal' : 'btn'} aria-pressed={!formato} onClick={() => setFormato(false)}>Código</button>
          </div>
          {formato ? <Markdown texto={kit.contenido} /> : <pre className="preview">{kit.contenido}</pre>}
        </section>
      )}

      <section className="panel">
        <h2>Prompts que lo usan <span className="sutil">({usadoEn.length})</span></h2>
        {usadoEn.length === 0 ? (
          <p className="sutil pequeno">Ningún prompt lo marca todavía. En el editor de un prompt, sección "Necesita", puedes enlazarlo.</p>
        ) : (
          <ul className="lista-enlaces">
            {usadoEn.map((p) => (
              <li key={p.id}>
                <a href={`#/p/${p.id}`}>{p.titulo}</a>
                <span className="sutil pequeno"> · {categorias.nombre(p.categoria)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Recursos col="kits" dueno={kit} html={kit.vistaHtml} conAdjuntos />
    </main>
  )
}
