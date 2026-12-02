import { useState, type FormEvent } from 'react'
import { COLORES_CATEGORIA } from '../../../schema/constantes.ts'
import type { Prompt } from '../../../schema/prompt.schema.ts'
import { useCategorias, type Cat } from '../../lib/datos.ts'
import { crearCategoria, editarCategoria, eliminarCategoria } from '../../lib/repo.ts'

function Paleta({ valor, onChange }: { valor: number; onChange: (c: number) => void }) {
  return (
    <div className="paleta" role="group" aria-label="Color">
      {Array.from({ length: COLORES_CATEGORIA }, (_, c) => (
        <button key={c} type="button" className={`muestra-color cat-c${c}`} aria-pressed={valor === c} aria-label={`Color ${c + 1}`} onClick={() => onChange(c)} />
      ))}
    </div>
  )
}

/** Categorías: las 4 fijas + las que cree el equipo (solo admins). */
export function Categorias({ prompts }: { prompts: Prompt[] }) {
  const { lista } = useCategorias()
  const [nombre, setNombre] = useState('')
  const [color, setColor] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [editando, setEditando] = useState<string | null>(null)
  const [nombreEdit, setNombreEdit] = useState('')
  const usos = (id: string) => prompts.filter((p) => p.categoria === id).length
  const creadas = lista.filter((c) => !c.fija)

  async function crear(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (nombre.trim().length < 2) return setError('El nombre necesita al menos 2 letras')
    try {
      await crearCategoria(nombre, color, creadas.length)
      setNombre('')
      setColor((color + 1) % COLORES_CATEGORIA)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function accion(f: () => Promise<void>) {
    setError(null)
    try {
      await f()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  function borrar(c: Cat) {
    const n = usos(c.id)
    if (n > 0) return setError(`"${c.nombre}" la usan ${n} prompt(s). Cámbialos de categoría antes de borrarla.`)
    if (confirm(`¿Borrar la categoría "${c.nombre}"?`)) void accion(() => eliminarCategoria(c.id))
  }

  return (
    <section className="panel">
      <h2>Categorías</h2>
      <p className="sutil pequeno">Las 4 primeras son fijas. Agrega las que necesiten (ej.: Audio, Presentaciones, Código); aparecen en el catálogo y en el editor.</p>
      {error && <p className="aviso" role="alert">{error}</p>}

      <ul className="lista-miembros">
        {lista.map((c) => (
          <li key={c.id}>
            <div className="acciones">
              <span className={`etiqueta ${c.clase}`}>●</span>
              {editando === c.id ? (
                <input aria-label="Nuevo nombre" value={nombreEdit} onChange={(e) => setNombreEdit(e.target.value)} maxLength={40} />
              ) : (
                <strong>{c.nombre}</strong>
              )}
              <span className="sutil pequeno">{usos(c.id)} prompt(s){c.fija ? ' · fija' : ''}</span>
            </div>
            {!c.fija && (
              <div className="acciones">
                {editando === c.id ? (
                  <>
                    <Paleta valor={c.color} onChange={(col) => accion(() => editarCategoria(c.id, { color: col }))} />
                    <button className="btn" onClick={() => accion(async () => { await editarCategoria(c.id, { nombre: nombreEdit.trim() }); setEditando(null) })} disabled={nombreEdit.trim().length < 2}>Guardar</button>
                    <button className="btn-link" onClick={() => setEditando(null)}>Cancelar</button>
                  </>
                ) : (
                  <>
                    <button className="btn-link" onClick={() => { setEditando(c.id); setNombreEdit(c.nombre) }}>Editar</button>
                    <button className="btn-link peligro" onClick={() => borrar(c)}>Borrar</button>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      <form className="form grid-4" onSubmit={crear}>
        <div className="campo span-2">
          <label htmlFor="cat-nombre">Nueva categoría</label>
          <input id="cat-nombre" maxLength={40} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Audio" />
        </div>
        <div className="campo span-2">
          <span className="etiqueta-campo">Color</span>
          <Paleta valor={color} onChange={setColor} />
        </div>
        <div className="span-4">
          <button className="btn btn-principal" type="submit">Agregar categoría</button>
        </div>
      </form>
    </section>
  )
}
