import { useId, useState, type KeyboardEvent } from 'react'
import { MarkdownDiferido as Markdown } from '../../components/MarkdownDiferido.tsx'
import type { Kit, Prompt } from '../../../schema/prompt.schema.ts'
import { BotonCopiar } from '../../components/BotonCopiar.tsx'
import { Icono } from '../../components/Icono.tsx'
import { VisorCodigo } from '../../components/VisorCodigo.tsx'
import { GuiaInstalacion } from '../../components/guia-instalacion/GuiaInstalacion.tsx'
import { analizarRiesgos, parsearInstalacion, PLATAFORMAS_CLAUDE } from '../../lib/instalacion.ts'
import { useCategorias, ETIQUETA_ESTADO, ETIQUETA_ORIGEN, ETIQUETA_TIPO_KIT, ETIQUETA_TIPO_KIT_PLURAL, fechaCorta, haceCuanto } from '../../lib/datos.ts'
import { eliminarKit } from '../../lib/repo.ts'
import { useMiembro } from '../../lib/sesion.tsx'
import { irA } from '../../lib/useRuta.ts'
import { Recursos } from '../recursos/Recursos.tsx'

function nombreArchivo(kit: Kit): string {
  const esJson = /^\s*[{[]/.test(kit.contenido)
  return kit.tipo === 'skill' ? 'SKILL.md' : `${kit.id}.${esJson ? 'json' : 'md'}`
}

/** Descarga el contenido como archivo (.md para skills, .json/.md según parezca para plugins). */
function descargarContenido(kit: Kit) {
  const url = URL.createObjectURL(new Blob([kit.contenido], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombreArchivo(kit)
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Bloque({ titulo, texto }: { titulo: string; texto: string }) {
  if (!texto.trim()) return null
  return (
    <div className="ficha-bloque">
      <h3>{titulo}</h3>
      <p className="texto-largo">{texto}</p>
    </div>
  )
}

/** Pestañas Documento / Código del contenido, con flechas de teclado. */
function VisorContenido({ kit }: { kit: Kit }) {
  const [vista, setVista] = useState<'documento' | 'codigo'>(() => (/^\s*[{[]/.test(kit.contenido) ? 'codigo' : 'documento'))
  const id = useId()
  const pestanas = [
    { id: 'documento' as const, etiqueta: 'Documento', icono: 'documento' as const },
    { id: 'codigo' as const, etiqueta: 'Código', icono: 'codigo' as const },
  ]
  function teclas(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const otra = vista === 'documento' ? 'codigo' : 'documento'
    setVista(otra)
    document.getElementById(`${id}-${otra}`)?.focus()
  }
  return (
    <>
      <div className="pestanas" role="tablist" aria-label="Vista del contenido" onKeyDown={teclas}>
        {pestanas.map((p) => (
          <button
            key={p.id}
            id={`${id}-${p.id}`}
            type="button"
            role="tab"
            aria-selected={vista === p.id}
            aria-controls={`${id}-panel`}
            tabIndex={vista === p.id ? 0 : -1}
            className="pestana"
            onClick={() => setVista(p.id)}
          >
            <Icono nombre={p.icono} tamano={16} /> {p.etiqueta}
          </button>
        ))}
      </div>
      <div key={vista} className="pestana-panel" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${vista}`}>
        {vista === 'documento' ? <Markdown texto={kit.contenido} /> : <VisorCodigo texto={kit.contenido} nombre={nombreArchivo(kit)} />}
      </div>
    </>
  )
}

export function KitDetalle({ kit, prompts }: { kit: Kit; prompts: Prompt[] }) {
  const { esAdmin } = useMiembro()
  const categorias = useCategorias()
  const usadoEn = prompts.filter((p) => p.requiere.includes(kit.id))
  const riesgos = analizarRiesgos(kit.instalacion, kit.contenido)
  const tieneDescripcion = Boolean(kit.paraQue.trim() || kit.comoFunciona.trim())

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

  const secciones = [
    tieneDescripcion && { id: 'utilidad', etiqueta: 'Para qué sirve' },
    kit.comoSeUsa.trim() && { id: 'uso', etiqueta: 'Cómo se usa' },
    kit.instalacion.trim() && { id: 'instalacion', etiqueta: 'Instalación' },
    kit.contenido.trim() && { id: 'contenido', etiqueta: 'Contenido' },
    { id: 'origen', etiqueta: 'Origen y confianza' },
    { id: 'prompts', etiqueta: `Prompts que lo usan (${usadoEn.length})` },
    { id: 'archivos', etiqueta: 'Archivos y referencias' },
  ].filter((x): x is { id: string; etiqueta: string } => Boolean(x))

  return (
    <main className={`contenedor detalle ficha kit-${kit.tipo}`}>
      <div className="barra-detalle">
        <button className="btn-link volver" onClick={() => irA.kits(kit.tipo)}>
          <Icono nombre="flecha-izq" tamano={16} /> {ETIQUETA_TIPO_KIT_PLURAL[kit.tipo]}
        </button>
        <div className="acciones">
          <button className="btn" onClick={() => irA.editarKit(kit.id)}>Editar</button>
          {esAdmin && <button className="btn btn-peligro" onClick={eliminar}>Eliminar</button>}
        </div>
      </div>

      {/* 1. Identidad */}
      <header className="ficha-cabecera">
        <span className="ficha-icono" aria-hidden="true"><Icono nombre={kit.tipo} tamano={28} /></span>
        <div className="ficha-identidad">
          <div className="meta">
            <span className="tipo-recurso"><Icono nombre={kit.tipo} tamano={14} />{ETIQUETA_TIPO_KIT[kit.tipo]}</span>
            <span className={`estado origen-${kit.origen}`}>{ETIQUETA_ORIGEN[kit.origen]}</span>
            <span className={`estado estado-${kit.estado}`}>{ETIQUETA_ESTADO[kit.estado]}</span>
          </div>
          <h1>{kit.nombre}</h1>
          {kit.descripcion && <p className="ficha-desc">{kit.descripcion}</p>}
          <p className="pequeno sutil">
            v{kit.version} · actualizado <time dateTime={kit.actualizadoEn.toISOString()} title={fechaCorta(kit.actualizadoEn)}>{haceCuanto(kit.actualizadoEn)}</time> por {kit.actualizadoPor.nombre || 'alguien'}
          </p>
          {/* 3. Compatibilidad: solo lo que dice el recurso */}
          <ul className="plataformas plataformas-grandes" aria-label="Plataformas compatibles">
            {kit.plataformas.map((x) => <li key={x}>{x}</li>)}
          </ul>
          {kit.tags.length > 0 && <p className="pequeno sutil">#{kit.tags.join(' #')}</p>}
          {kit.contenido.trim() && (
            <div className="ficha-acciones">
              <button className="btn btn-principal" onClick={() => descargarContenido(kit)}>
                <Icono nombre="descarga" tamano={18} /> Descargar {nombreArchivo(kit)}
              </button>
              <BotonCopiar texto={kit.contenido} etiqueta="Copiar contenido" />
              <a className="btn" href="#contenido" onClick={(e) => { e.preventDefault(); document.getElementById('contenido')?.scrollIntoView() }}>
                <Icono nombre="codigo" tamano={18} /> Inspeccionar
              </a>
            </div>
          )}
        </div>
      </header>

      <nav className="ficha-indice" aria-label="Secciones de la ficha">
        <p className="ficha-indice-titulo">En esta ficha</p>
        <ol>
          {secciones.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView() }}>{s.etiqueta}</a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="ficha-cuerpo">
        {/* 2. Descripción y utilidad */}
        {tieneDescripcion && (
          <section className="panel" id="utilidad" aria-labelledby="t-utilidad">
            <h2 id="t-utilidad">Para qué sirve</h2>
            <Bloque titulo="Qué resuelve" texto={kit.paraQue} />
            <Bloque titulo="Cómo funciona" texto={kit.comoFunciona} />
          </section>
        )}

        {/* 4. Ejemplos de uso */}
        {kit.comoSeUsa.trim() && (
          <section className="panel" id="uso" aria-labelledby="t-uso">
            <h2 id="t-uso">Cómo se usa</h2>
            <p className="texto-largo">{kit.comoSeUsa}</p>
          </section>
        )}

        {/* 5. Instalación */}
        {kit.instalacion.trim() && (
          <section className="panel" id="instalacion" aria-labelledby="t-instalacion">
            <div className="panel-cabecera">
              <h2 id="t-instalacion">Instalación</h2>
              <BotonCopiar texto={kit.instalacion} etiqueta="Copiar instrucciones" />
            </div>
            <GuiaInstalacion
              clave={kit.id}
              pasos={parsearInstalacion(kit.instalacion)}
              opciones={PLATAFORMAS_CLAUDE}
              avisos={riesgos}
              textoCompleto={kit.instalacion}
              plataformas={kit.plataformas}
            />
          </section>
        )}

        {/* 6. Contenido del recurso */}
        {kit.contenido.trim() && (
          <section className="panel" id="contenido" aria-labelledby="t-contenido">
            <div className="panel-cabecera">
              <h2 id="t-contenido">{kit.tipo === 'skill' ? 'Contenido (SKILL.md)' : 'Contenido / configuración'}</h2>
              <button className="btn" onClick={() => descargarContenido(kit)}><Icono nombre="descarga" tamano={18} /> Descargar</button>
            </div>
            <VisorContenido kit={kit} />
          </section>
        )}

        {/* 7. Información técnica y confianza */}
        <section className="panel" id="origen" aria-labelledby="t-origen">
          <h2 id="t-origen">Origen y confianza</h2>
          <dl className="ficha-datos">
            <div><dt>Origen</dt><dd>{kit.origen === 'propio' ? 'Hecho por el equipo' : 'De terceros'}</dd></div>
            {kit.enlace && (
              <div>
                <dt>{kit.origen === 'tercero' ? 'Fuente oficial' : 'Enlace'}</dt>
                <dd><a href={kit.enlace} target="_blank" rel="noreferrer noopener">{kit.enlace.replace(/^https?:\/\//, '')} <Icono nombre="externo" tamano={14} /></a></dd>
              </div>
            )}
            <div><dt>Registrado por</dt><dd>{kit.creadoPor.nombre || '—'} · {fechaCorta(kit.creadoEn)}</dd></div>
            <div><dt>Versión</dt><dd>v{kit.version} · {fechaCorta(kit.actualizadoEn)}</dd></div>
            <div><dt>Identificador</dt><dd><code>{kit.id}</code></dd></div>
          </dl>
          {riesgos.length > 0 ? (
            <div className="aviso-confianza" role="note">
              <Icono nombre="aviso" tamano={18} />
              <div>
                <strong>Contiene elementos para revisar</strong>
                <ul>{riesgos.map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
            </div>
          ) : null}
          <p className="pequeno sutil">
            <Icono nombre="escudo" tamano={14} /> Pronting no audita ni ejecuta el contenido. La detección de scripts y permisos es automática y orientativa:
            revisa el contenido antes de instalarlo.
          </p>
        </section>

        <section className="panel" id="prompts" aria-labelledby="t-prompts">
          <h2 id="t-prompts">Prompts que lo usan <span className="sutil">({usadoEn.length})</span></h2>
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
      </div>
    </main>
  )
}
