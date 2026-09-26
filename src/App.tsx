import { Catalogo } from './features/catalog/Catalogo.tsx'
import { Detalle } from './features/detail/Detalle.tsx'
import { PROMPTS } from './lib/datos.ts'
import { irA, useRuta } from './lib/useRuta.ts'

export function App() {
  const ruta = useRuta()
  const prompt = ruta.vista === 'detalle' ? PROMPTS.find((p) => p.id === ruta.id) : undefined

  return (
    <>
      {/* El catálogo queda montado (oculto) para no perder filtros al volver del detalle */}
      <div hidden={ruta.vista !== 'catalogo'}>
        <Catalogo />
      </div>
      {ruta.vista === 'detalle' &&
        (prompt ? (
          <Detalle key={prompt.id} prompt={prompt} />
        ) : (
          <main className="contenedor">
            <p className="vacio">
              No existe el prompt “{ruta.id}”. <button className="btn-link" onClick={irA.catalogo}>Volver</button>
            </p>
          </main>
        ))}
    </>
  )
}
