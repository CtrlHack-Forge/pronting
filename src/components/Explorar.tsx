import { useState, type ReactNode } from 'react'
import { almacen } from '../lib/almacen.ts'
import { Icono } from './Icono.tsx'

export type Orden = 'recientes' | 'nombre' | 'antiguos'
export type Vista = 'cuadricula' | 'lista'

const ORDENES: { id: Orden; etiqueta: string }[] = [
  { id: 'recientes', etiqueta: 'Recientes' },
  { id: 'nombre', etiqueta: 'A–Z' },
  { id: 'antiguos', etiqueta: 'Antiguos' },
]

/** Orden y vista recordados por catálogo en este navegador. */
export function useExplorar(clave: string) {
  const [orden, setOrden] = useState<Orden>(() => almacen.preferencia<Orden>(`${clave}:orden`, 'recientes'))
  const [vista, setVista] = useState<Vista>(() => almacen.preferencia<Vista>(`${clave}:vista`, 'cuadricula'))
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false)
  return {
    orden,
    vista,
    filtrosAbiertos,
    alternarFiltros: () => setFiltrosAbiertos((x) => !x),
    cambiarOrden: (o: Orden) => {
      setOrden(o)
      almacen.guardarPreferencia(`${clave}:orden`, o)
    },
    cambiarVista: (v: Vista) => {
      setVista(v)
      almacen.guardarPreferencia(`${clave}:vista`, v)
    },
  }
}

/** Ordena una copia. Con búsqueda activa se respeta la relevancia (no se llama). */
export function ordenar<T extends { actualizadoEn: Date }>(lista: T[], orden: Orden, nombre: (x: T) => string): T[] {
  const copia = [...lista]
  if (orden === 'nombre') return copia.sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'))
  if (orden === 'antiguos') return copia.sort((a, b) => a.actualizadoEn.getTime() - b.actualizadoEn.getTime())
  return copia.sort((a, b) => b.actualizadoEn.getTime() - a.actualizadoEn.getTime())
}

interface BarraExplorarProps {
  ex: ReturnType<typeof useExplorar>
  total: number
  mostrados: number
  /** Cantidad de filtros activos (para el botón de filtros en celular). */
  activos: number
  buscando: boolean
  idFiltros: string
}

/** Resultado + orden + cuadrícula/lista. En celular, también el botón que pliega los filtros. */
export function BarraExplorar({ ex, total, mostrados, activos, buscando, idFiltros }: BarraExplorarProps) {
  return (
    <div className="barra-explorar">
      <p className="pequeno sutil" role="status" aria-live="polite">
        {mostrados === total ? `${total} en total` : `${mostrados} de ${total}`}
      </p>
      <div className="barra-explorar-controles">
        <button
          type="button"
          className="btn btn-filtros"
          aria-expanded={ex.filtrosAbiertos}
          aria-controls={idFiltros}
          onClick={ex.alternarFiltros}
        >
          <Icono nombre="filtros" tamano={18} /> Filtros{activos > 0 && <span className="insignia">{activos}</span>}
        </button>
        <label className="orden">
          <span className="visually-hidden">Ordenar por</span>
          <select value={buscando ? '' : ex.orden} onChange={(e) => ex.cambiarOrden(e.target.value as Orden)} disabled={buscando} title={buscando ? 'Con búsqueda se ordena por relevancia' : undefined}>
            {buscando && <option value="">Relevancia</option>}
            {ORDENES.map((o) => <option key={o.id} value={o.id}>{o.etiqueta}</option>)}
          </select>
        </label>
        <div className="vista-toggle" role="group" aria-label="Vista">
          <button type="button" aria-pressed={ex.vista === 'cuadricula'} onClick={() => ex.cambiarVista('cuadricula')} title="Cuadrícula">
            <Icono nombre="cuadricula" tamano={18} /><span className="visually-hidden">Cuadrícula</span>
          </button>
          <button type="button" aria-pressed={ex.vista === 'lista'} onClick={() => ex.cambiarVista('lista')} title="Lista">
            <Icono nombre="lista" tamano={18} /><span className="visually-hidden">Lista</span>
          </button>
        </div>
      </div>
    </div>
  )
}

/** Estado vacío con ilustración ligera (SVG en línea) y acción opcional. */
export function EstadoVacio({ titulo, texto, children }: { titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="estado-vacio">
      <svg className="estado-vacio-ilustracion" viewBox="0 0 120 80" aria-hidden="true" focusable="false">
        <rect x="14" y="16" width="62" height="48" rx="8" className="ev-hoja" />
        <rect x="30" y="8" width="62" height="48" rx="8" className="ev-hoja ev-frente" />
        <path d="M42 24h36M42 32h28M42 40h20" className="ev-linea" />
        <circle cx="90" cy="56" r="12" className="ev-lupa" />
        <path d="m99 65 9 9" className="ev-linea ev-mango" />
      </svg>
      <p className="estado-vacio-titulo">{titulo}</p>
      {texto && <p className="sutil">{texto}</p>}
      {children}
    </div>
  )
}

/** Fila de chips de una sola elección (plataforma). Solo lista valores presentes en los datos. */
export function ChipsPlataforma({ opciones, valor, onChange, conteo }: { opciones: string[]; valor: string; onChange: (v: string) => void; conteo: (p: string) => number }) {
  if (opciones.length === 0) return null
  return (
    <div className="chips chips-plataforma" role="group" aria-label="Plataforma">
      <span className="chips-etiqueta">Plataforma</span>
      <button type="button" className={`chip chip-sm ${!valor ? 'activo' : ''}`} aria-pressed={!valor} onClick={() => onChange('')}>Todas</button>
      {opciones.map((p) => (
        <button key={p} type="button" className={`chip chip-sm ${valor === p ? 'activo' : ''}`} aria-pressed={valor === p} onClick={() => onChange(valor === p ? '' : p)}>
          {p} <span className="conteo">{conteo(p)}</span>
        </button>
      ))}
    </div>
  )
}
