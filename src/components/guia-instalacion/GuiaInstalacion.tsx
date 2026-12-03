import { useEffect, useId, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { BotonCopiar } from '../BotonCopiar.tsx'
import { Icono } from '../Icono.tsx'
import { alcanceComando, opcionesConPasos, type IconoPaso, type OpcionPlataforma, type PasoInstalacion } from '../../lib/instalacion.ts'
import './GuiaInstalacion.css'

/** Pequeña ilustración de la acción del paso (SVG con tokens; decorativa). */
function Escena({ tipo }: { tipo: IconoPaso }) {
  const comun = { viewBox: '0 0 120 64', className: `guia-escena escena-${tipo}`, 'aria-hidden': true, focusable: false } as const
  switch (tipo) {
    case 'comando':
      return (
        <svg {...comun}>
          <rect x="4" y="6" width="112" height="52" rx="6" className="e-ventana-oscura" />
          <circle cx="13" cy="14" r="2" className="e-punto" /><circle cx="20" cy="14" r="2" className="e-punto" /><circle cx="27" cy="14" r="2" className="e-punto" />
          <path d="m14 30 6 5-6 5" className="e-acento" /><path d="M26 40h34" className="e-texto-claro" />
          <rect x="64" y="37" width="6" height="7" className="e-cursor" />
        </svg>
      )
    case 'descarga':
      return (
        <svg {...comun}>
          <path d="M12 18a4 4 0 0 1 4-4h20l6 6h50a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V18Z" className="e-carpeta" />
          <rect x="68" y="26" width="22" height="26" rx="3" className="e-zip" />
          <path d="M79 26v4M79 33v4M79 40v4" className="e-zip-cierre" />
          <path d="M40 30v14M34 39l6 6 6-6" className="e-acento" />
        </svg>
      )
    case 'configurar':
      return (
        <svg {...comun}>
          <rect x="4" y="6" width="112" height="52" rx="6" className="e-ventana" />
          <path d="M4 18h112" className="e-linea" />
          <path d="M16 30h40M16 44h30" className="e-texto" />
          <rect x="80" y="25" width="22" height="11" rx="5.5" className="e-switch" /><circle cx="96" cy="30.5" r="4" className="e-switch-bola" />
          <rect x="80" y="39" width="22" height="11" rx="5.5" className="e-switch-off" /><circle cx="86" cy="44.5" r="4" className="e-switch-bola-off" />
        </svg>
      )
    default:
      return (
        <svg {...comun}>
          <rect x="4" y="6" width="112" height="52" rx="6" className="e-ventana" />
          <path d="M16 22h60M16 32h80M16 42h44" className="e-texto" />
          <circle cx="98" cy="42" r="7" className="e-acento-relleno" />
        </svg>
      )
  }
}

const ALCANCE = {
  global: { etiqueta: 'Global', ayuda: 'Queda disponible en todos tus proyectos', icono: 'global' as const },
  proyecto: { etiqueta: 'Solo este proyecto', ayuda: 'Se instala dentro de la carpeta del proyecto', icono: 'proyecto' as const },
}

/** Lee y guarda los pasos marcados por el usuario en su navegador. Es solo una ayuda local: no verifica nada. */
function claveProgreso(clave: string, plataforma: string) {
  return `pronting.instalacion.${clave}.${plataforma}`
}
function leerMarcados(clave: string, plataforma: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(claveProgreso(clave, plataforma)) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}
function guardarMarcados(clave: string, plataforma: string, ids: string[]) {
  try {
    localStorage.setItem(claveProgreso(clave, plataforma), JSON.stringify(ids))
  } catch {
    /* almacenamiento bloqueado: la guía funciona igual, sin recordar el progreso */
  }
}

const DESCRIPCION_LARGA = 140

export interface GuiaInstalacionProps {
  /** Identifica el recurso para recordar el progreso (p. ej. el id del kit). */
  clave: string
  pasos: PasoInstalacion[]
  opciones: OpcionPlataforma[]
  avisos: string[]
  /** Texto original, siempre accesible para no perder información. */
  textoCompleto: string
  /** Plataformas que declara el recurso (kit.plataformas): activan sus pestañas aunque el texto no las marque. */
  plataformas?: string[]
}

export function GuiaInstalacion({ clave, pasos, opciones: todas, avisos, textoCompleto, plataformas = [] }: GuiaInstalacionProps) {
  // Plataformas declaradas en la ficha + las que el texto nombra. Sin ninguna de Claude, no hay selector.
  const opciones = opcionesConPasos(pasos, todas, plataformas)
  const [seleccion, setSeleccion] = useState(opciones[0]?.id ?? 'todas')
  const [marcados, setMarcados] = useState<string[]>(() => leerMarcados(clave, seleccion))
  const idPanel = useId()

  useEffect(() => {
    guardarMarcados(clave, seleccion, marcados)
  }, [clave, seleccion, marcados])

  function elegir(id: string) {
    setSeleccion(id)
    setMarcados(leerMarcados(clave, id))
  }

  function alternar(id: string) {
    setMarcados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function teclas(e: KeyboardEvent<HTMLDivElement>) {
    const i = opciones.findIndex((o) => o.id === seleccion)
    const salto = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!salto || i < 0) return
    e.preventDefault()
    const otra = opciones[(i + salto + opciones.length) % opciones.length]
    elegir(otra.id)
    document.getElementById(`${idPanel}-tab-${otra.id}`)?.focus()
  }

  const visibles = pasos.filter((p) => p.plataformas === null || p.plataformas.includes(seleccion))
  const hechos = visibles.filter((p) => marcados.includes(p.id)).length
  const porcentaje = visibles.length ? Math.round((hechos / visibles.length) * 100) : 0

  return (
    <div className="guia">
      {opciones.length > 0 && <div className="guia-selector" role="tablist" aria-label="Plataforma" onKeyDown={teclas} style={{ '--n': opciones.length } as CSSProperties}>
        {opciones.map((o) => {
          const activa = o.id === seleccion
          return (
            <button
              key={o.id}
              type="button"
              role="tab"
              id={`${idPanel}-tab-${o.id}`}
              aria-selected={activa}
              aria-controls={`${idPanel}-panel`}
              tabIndex={activa ? 0 : -1}
              className={activa ? 'guia-opcion activa' : 'guia-opcion'}
              onClick={() => elegir(o.id)}
            >
              <span className="guia-opcion-icono"><Icono nombre={o.icono} /></span>
              <span className="guia-opcion-texto">
                <strong>{o.etiqueta}</strong>
                <small>{o.descripcion}</small>
              </span>
            </button>
          )
        })}
      </div>}

      {avisos.length > 0 && (
        <div className="guia-aviso" role="note">
          <span className="guia-aviso-icono"><Icono nombre="aviso" /></span>
          <div>
            <strong>Revisa antes de instalar</strong>
            <ul>
              {avisos.map((a) => <li key={a}>{a}</li>)}
            </ul>
            <span className="pequeno">Mira el contenido de abajo antes de continuar.</span>
          </div>
        </div>
      )}

      <div key={seleccion} className="guia-panel" {...(opciones.length > 0 ? { role: 'tabpanel', 'aria-labelledby': `${idPanel}-tab-${seleccion}` } : {})} id={`${idPanel}-panel`}>
        {visibles.length > 0 && (
          <div className="guia-progreso">
            <div className="guia-progreso-texto pequeno">
              <span>{hechos} de {visibles.length} pasos marcados</span>
              <span className="sutil">Marcas tú cada paso; Pronting no comprueba la instalación.</span>
            </div>
            <div className="guia-progreso-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={porcentaje}>
              <span style={{ '--p': `${porcentaje}%` } as CSSProperties} />
            </div>
          </div>
        )}

        {visibles.length === 0 ? (
          <p className="sutil pequeno">No se reconocieron pasos en el texto. Revisa el texto original abajo.</p>
        ) : (
          <ol className="guia-pasos">
            {visibles.map((p, i) => {
              const hecho = marcados.includes(p.id)
              const largo = p.descripcion.length > DESCRIPCION_LARGA
              return (
                <li key={p.id} className={hecho ? 'guia-paso hecho' : 'guia-paso'} style={{ '--i': i } as CSSProperties}>
                  <div className="guia-nodo" aria-hidden="true">{hecho ? <Icono nombre="check" /> : i + 1}</div>
                  <div className="guia-tarjeta">
                    <Escena tipo={p.icono} />
                    <header className="guia-tarjeta-cabecera">
                      <span className="guia-icono"><Icono nombre={p.icono} /></span>
                      <h3>
                        <span className="sr-only">Paso {i + 1}: </span>
                        {p.titulo}
                      </h3>
                    </header>

                    {p.descripcion && (largo ? (
                      <details className="guia-detalle">
                        <summary>Ver detalles</summary>
                        <p>{p.descripcion}</p>
                      </details>
                    ) : (
                      <p>{p.descripcion}</p>
                    ))}

                    {p.comandos.map((c, k) => {
                      const alcance = alcanceComando(c)
                      return (
                      <div className="guia-comando" key={k}>
                        {alcance && (
                          <span className={`guia-alcance alcance-${alcance}`} title={ALCANCE[alcance].ayuda}>
                            <Icono nombre={ALCANCE[alcance].icono} tamano={14} /> {ALCANCE[alcance].etiqueta}
                            <span className="sr-only">: {ALCANCE[alcance].ayuda}</span>
                          </span>
                        )}
                        <pre>{c}</pre>
                        <BotonCopiar texto={c} etiqueta="Copiar comando" />
                      </div>
                      )
                    })}

                    <button
                      type="button"
                      className="guia-marcar"
                      aria-pressed={hecho}
                      onClick={() => alternar(p.id)}
                    >
                      {hecho ? 'Hecho' : 'Marcar como hecho'}
                    </button>
                  </div>
                  {i < visibles.length - 1 && <span className="guia-conector" aria-hidden="true" />}
                </li>
              )
            })}
          </ol>
        )}
      </div>

      <details className="guia-original">
        <summary>Ver texto original</summary>
        <pre className="preview">{textoCompleto}</pre>
      </details>
    </div>
  )
}
