import { useState } from 'react'
import { analizarZip, EXT_LEGIBLE, leerEntradaZip, leerIndiceZip, MAX_LECTURA, type EntradaZip, type Hallazgo } from '../lib/zip.ts'
import { Icono } from './Icono.tsx'
import { VisorCodigo } from './VisorCodigo.tsx'

/** Adjuntos que son .zip por dentro. */
export const esZip = (nombre: string) => /\.(zip|skill|plugin)$/i.test(nombre)

const MAX_LISTA = 300

function tamano(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

type Estado =
  | { tipo: 'cerrado' }
  | { tipo: 'cargando' }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'listo'; entradas: EntradaZip[]; hallazgos: Hallazgo[] }

/**
 * Muestra qué trae un .zip antes de descargarlo: lista de archivos, avisos (scripts, binarios,
 * ejecutables, enlaces, rutas peligrosas) y lectura de archivos de texto. Nunca ejecuta nada.
 */
export function InspectorZip({ url, nombre, tamanoTotal }: { url: string; nombre: string; tamanoTotal: number | null }) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'cerrado' })
  const [abierto, setAbierto] = useState<{ nombre: string; texto: string } | { nombre: string; error: string } | null>(null)
  const [leyendo, setLeyendo] = useState('')

  async function abrir() {
    if (estado.tipo === 'listo' || estado.tipo === 'cargando') return setEstado({ tipo: 'cerrado' })
    setEstado({ tipo: 'cargando' })
    try {
      const entradas = await leerIndiceZip(url, tamanoTotal)
      setEstado({ tipo: 'listo', entradas, hallazgos: analizarZip(entradas) })
    } catch (e) {
      setEstado({ tipo: 'error', mensaje: (e as Error).message })
    }
  }

  async function ver(e: EntradaZip) {
    setLeyendo(e.nombre)
    try {
      setAbierto({ nombre: e.nombre, texto: await leerEntradaZip(url, e) })
    } catch (err) {
      setAbierto({ nombre: e.nombre, error: (err as Error).message })
    }
    setLeyendo('')
  }

  const abiertoPanel = estado.tipo !== 'cerrado'
  const archivos = estado.tipo === 'listo' ? estado.entradas.filter((e) => !e.carpeta) : []
  const marcados = new Map<string, Hallazgo['nivel']>()
  if (estado.tipo === 'listo') for (const h of estado.hallazgos) for (const a of h.archivos ?? []) if (!marcados.has(a) || h.nivel === 'peligro') marcados.set(a, h.nivel)

  return (
    <div className="inspector-zip">
      <button type="button" className="btn btn-inspeccionar" aria-expanded={abiertoPanel} onClick={abrir}>
        <Icono nombre="buscar" tamano={16} /> {abiertoPanel ? 'Ocultar contenido' : 'Ver qué trae'}
      </button>
      {abiertoPanel && (
        <div className="inspector-panel" role="region" aria-label={`Contenido de ${nombre}`} aria-busy={estado.tipo === 'cargando'}>
          {estado.tipo === 'cargando' && <p className="pequeno sutil" role="status">Leyendo el índice del archivo…</p>}
          {estado.tipo === 'error' && <p className="aviso" role="alert">{estado.mensaje}</p>}
          {estado.tipo === 'listo' && (
            <>
              <p className="pequeno sutil">
                {archivos.length} archivo{archivos.length === 1 ? '' : 's'} · {tamano(archivos.reduce((s, e) => s + e.tamano, 0))} descomprimido.
                Solo se leyó el índice: nada se ejecutó ni se descargó entero.
              </p>
              {estado.hallazgos.length === 0 ? (
                <p className="inspector-ok pequeno"><Icono nombre="check" tamano={16} /> No se encontraron scripts, binarios, enlaces ni rutas peligrosas. Aun así, revisa lo que vas a instalar.</p>
              ) : (
                <ul className="inspector-hallazgos">
                  {estado.hallazgos.map((h) => (
                    <li key={h.texto} className={`hallazgo-${h.nivel}`}>
                      <Icono nombre={h.nivel === 'info' ? 'documento' : 'aviso'} tamano={16} />
                      <div>
                        <strong>{h.nivel === 'peligro' ? 'Peligro: ' : h.nivel === 'aviso' ? 'Revisar: ' : ''}</strong>{h.texto}
                        {h.archivos && <span className="pequeno"> {h.archivos.slice(0, 4).join(', ')}{h.archivos.length > 4 ? ` y ${h.archivos.length - 4} más` : ''}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <ul className="inspector-archivos">
                {archivos.slice(0, MAX_LISTA).map((e) => {
                  const nivel = marcados.get(e.nombre)
                  const legible = EXT_LEGIBLE.test(e.nombre) && e.tamano <= MAX_LECTURA
                  return (
                    <li key={e.nombre} className={nivel ? `marcado-${nivel}` : undefined}>
                      <Icono nombre={/\.(md|txt)$/i.test(e.nombre) ? 'documento' : EXT_LEGIBLE.test(e.nombre) ? 'codigo' : 'carpeta'} tamano={16} />
                      <span className="inspector-nombre" title={e.nombre}>{e.nombre}</span>
                      {nivel && <span className={`inspector-marca marca-${nivel}`}>{nivel === 'peligro' ? 'peligro' : nivel === 'aviso' ? 'revisar' : 'info'}</span>}
                      <span className="pequeno sutil">{tamano(e.tamano)}</span>
                      {legible && (
                        <button type="button" className="btn-link pequeno" onClick={() => ver(e)} disabled={leyendo === e.nombre}>
                          {leyendo === e.nombre ? 'Leyendo…' : 'Leer'}
                        </button>
                      )}
                    </li>
                  )
                })}
                {archivos.length > MAX_LISTA && <li className="pequeno sutil">… y {archivos.length - MAX_LISTA} archivos más.</li>}
              </ul>
              {abierto && (
                <div className="inspector-lectura">
                  <div className="panel-cabecera">
                    <strong className="pequeno">{abierto.nombre}</strong>
                    <button type="button" className="btn-link pequeno" onClick={() => setAbierto(null)}>Cerrar</button>
                  </div>
                  {'error' in abierto ? <p className="aviso">{abierto.error}</p> : <VisorCodigo texto={abierto.texto} nombre={abierto.nombre.split('/').pop()} />}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
