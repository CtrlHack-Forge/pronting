import { useRef } from 'react'
import type { Kit, Prompt } from '../../schema/prompt.schema.ts'
import { useNovedades } from '../lib/novedades.ts'
import { useDesplegable } from '../lib/useDesplegable.ts'
import { Icono } from './Icono.tsx'

const hace = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
function tiempo(d: Date): string {
  const min = Math.round((d.getTime() - Date.now()) / 60000)
  if (min > -60) return hace.format(min, 'minute')
  const h = Math.round(min / 60)
  if (h > -24) return hace.format(h, 'hour')
  return hace.format(Math.round(h / 24), 'day')
}

/** Campana de la barra: lo que otros subieron o actualizaron desde tu última visita. */
export function Novedades({ prompts, kits, listo, uid }: { prompts: Prompt[]; kits: Kit[]; listo: boolean; uid: string }) {
  const n = useNovedades(prompts, kits, listo, uid)
  const { ref: panel } = useDesplegable()

  // Al abrir el panel se marca todo como visto (el resaltado de "sin ver" se mantiene mientras está abierto).
  const vistoAlAbrir = useRef(n.vistoHasta)
  const alAlternar = () => {
    if (panel.current?.open) {
      vistoAlAbrir.current = n.vistoHasta
      n.marcarVistas()
    }
  }

  const etiqueta = n.sinVer > 0 ? `Novedades: ${n.sinVer} sin ver` : 'Novedades'

  return (
    <details className="novedades" ref={panel} onToggle={alAlternar}>
      <summary aria-label={etiqueta} title={etiqueta}>
        <Icono nombre="campana" />
        {n.sinVer > 0 && <span className="novedades-cuenta" aria-hidden="true">{n.sinVer > 9 ? '9+' : n.sinVer}</span>}
      </summary>
      <div className="novedades-panel" role="region" aria-label="Novedades">
        <div className="novedades-cabeza">
          <strong>Novedades</strong>
          <span className="pequeno sutil">Últimos 30 días</span>
        </div>
        {n.lista.length === 0 ? (
          <p className="novedades-vacio sutil">Nada nuevo del equipo por ahora.</p>
        ) : (
          <ul className="novedades-lista">
            {n.lista.map((x) => (
              <li key={x.clave}>
                <a href={x.href} className={x.fecha.getTime() > vistoAlAbrir.current ? 'sin-ver' : undefined}>
                  <span className="novedades-que">
                    {x.que} · {x.tipo === 'nuevo' ? 'nuevo' : 'actualizado'}
                  </span>
                  <span className="novedades-titulo">{x.titulo}</span>
                  <span className="pequeno sutil">
                    {x.autor} · <time dateTime={x.fecha.toISOString()}>{tiempo(x.fecha)}</time>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {n.permiso !== 'no-soportado' && (
          <div className="novedades-pie">
            {n.permiso === 'denied' ? (
              <p className="pequeno sutil">Los avisos de escritorio están bloqueados en este navegador. Actívalos en los permisos del sitio.</p>
            ) : n.avisos ? (
              <button className="btn-link pequeno" onClick={n.desactivarAvisos}>Desactivar avisos de escritorio</button>
            ) : (
              <button className="btn-link pequeno" onClick={n.activarAvisos}>Avisarme en el escritorio</button>
            )}
          </div>
        )}
      </div>
    </details>
  )
}
