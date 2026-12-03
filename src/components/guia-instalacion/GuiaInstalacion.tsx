import { useEffect, useId, useState, type CSSProperties } from 'react'
import { BotonCopiar } from '../BotonCopiar.tsx'
import type { IconoOpcion, IconoPaso, OpcionPlataforma, PasoInstalacion } from '../../lib/instalacion.ts'
import './GuiaInstalacion.css'

/** Pictogramas en línea (sin dependencias). */
function Icono({ nombre }: { nombre: IconoOpcion | IconoPaso | 'check' | 'aviso' }) {
  const base = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  switch (nombre) {
    case 'web':
      return <svg {...base}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" /></svg>
    case 'escritorio':
      return <svg {...base}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>
    case 'terminal':
      return <svg {...base}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m7 9 3 3-3 3M13 15h4" /></svg>
    case 'descarga':
      return <svg {...base}><path d="M12 3v12M7 10l5 5 5-5M4 19h16" /></svg>
    case 'comando':
      return <svg {...base}><path d="m5 8 4 4-4 4M12 17h7" /></svg>
    case 'configurar':
      return <svg {...base}><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
    case 'check':
      return <svg {...base}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
    case 'aviso':
      return <svg {...base}><path d="M12 4 2.5 20h19L12 4ZM12 10v4M12 17h.01" /></svg>
    default:
      return <svg {...base}><circle cx="12" cy="12" r="3" /></svg>
  }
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
}

export function GuiaInstalacion({ clave, pasos, opciones, avisos, textoCompleto }: GuiaInstalacionProps) {
  const [seleccion, setSeleccion] = useState(opciones[0]?.id ?? '')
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

  const visibles = pasos.filter((p) => p.plataformas === null || p.plataformas.includes(seleccion))
  const hechos = visibles.filter((p) => marcados.includes(p.id)).length
  const porcentaje = visibles.length ? Math.round((hechos / visibles.length) * 100) : 0

  return (
    <div className="guia">
      <div className="guia-selector" role="tablist" aria-label="Plataforma">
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
      </div>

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

      <div key={seleccion} className="guia-panel" role="tabpanel" id={`${idPanel}-panel`} aria-labelledby={`${idPanel}-tab-${seleccion}`}>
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
          <p className="sutil pequeno">No hay pasos específicos para esta plataforma. Revisa el texto original.</p>
        ) : (
          <ol className="guia-pasos">
            {visibles.map((p, i) => {
              const hecho = marcados.includes(p.id)
              const largo = p.descripcion.length > DESCRIPCION_LARGA
              return (
                <li key={p.id} className={hecho ? 'guia-paso hecho' : 'guia-paso'} style={{ '--i': i } as CSSProperties}>
                  <div className="guia-nodo" aria-hidden="true">{hecho ? <Icono nombre="check" /> : i + 1}</div>
                  <div className="guia-tarjeta">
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

                    {p.comandos.map((c, k) => (
                      <div className="guia-comando" key={k}>
                        <pre>{c}</pre>
                        <BotonCopiar texto={c} etiqueta="Copiar comando" />
                      </div>
                    ))}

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
