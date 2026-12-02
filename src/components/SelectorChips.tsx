import { useId, useState, type KeyboardEvent } from 'react'

/**
 * Checklist en forma de chips: opciones sugeridas + las ya usadas en el catálogo,
 * y un campo para agregar otras. Todo se guarda en minúsculas y sin repetidos.
 */
export function SelectorChips({
  etiqueta,
  valor,
  onChange,
  sugeridas,
  usadas = [],
  max,
  requerido = false,
  ayuda,
}: {
  etiqueta: string
  valor: string[]
  onChange: (v: string[]) => void
  sugeridas: readonly string[]
  usadas?: string[]
  max: number
  requerido?: boolean
  ayuda?: string
}) {
  const id = useId()
  const [nueva, setNueva] = useState('')
  const opciones = [...new Set([...sugeridas, ...usadas, ...valor])]
  const lleno = valor.length >= max

  const alternar = (x: string) => onChange(valor.includes(x) ? valor.filter((y) => y !== x) : lleno ? valor : [...valor, x])

  function agregar() {
    const items = nueva
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean)
    const sumar = items.filter((x) => !valor.includes(x)).slice(0, Math.max(0, max - valor.length))
    if (sumar.length) onChange([...valor, ...sumar])
    setNueva('')
  }

  function alPresionar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      agregar()
    }
  }

  return (
    <fieldset className="selector-chips">
      <legend>
        {etiqueta} {requerido && <span className="req">*</span>}{' '}
        <span className="sutil pequeno">
          ({valor.length}/{max})
        </span>
      </legend>
      <div className="chips-opciones">
        {opciones.map((o) => (
          <button
            key={o}
            type="button"
            className={`chip-opcion ${valor.includes(o) ? 'activo' : ''}`}
            aria-pressed={valor.includes(o)}
            disabled={!valor.includes(o) && lleno}
            onClick={() => alternar(o)}
          >
            {valor.includes(o) ? '✓ ' : ''}
            {o}
          </button>
        ))}
      </div>
      <div className="chips-agregar">
        <label htmlFor={id} className="visually-hidden">Agregar otra opción a {etiqueta}</label>
        <input id={id} value={nueva} onChange={(e) => setNueva(e.target.value)} onKeyDown={alPresionar} placeholder="Otra… (Enter para agregar)" disabled={lleno} />
        <button type="button" className="btn" onClick={agregar} disabled={!nueva.trim() || lleno}>Agregar</button>
      </div>
      {ayuda && <small className="sutil">{ayuda}</small>}
    </fieldset>
  )
}
