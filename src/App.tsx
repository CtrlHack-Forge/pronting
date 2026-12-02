import { lazy, Suspense, type ReactNode } from 'react'
import { Catalogo } from './features/catalog/Catalogo.tsx'
import { Detalle } from './features/detail/Detalle.tsx'
import { configurado } from './lib/firebase.ts'
import { usePrompts } from './lib/datos.ts'
import { entrarConGoogle, salir, useMiembro, useSesion } from './lib/sesion.tsx'
import { irA, useRuta } from './lib/useRuta.ts'

// Se cargan solo al usarse: el editor trae zod y la vista de miembros casi no se abre.
const Editor = lazy(() => import('./features/editor/Editor.tsx').then((m) => ({ default: m.Editor })))
const Miembros = lazy(() => import('./features/miembros/Miembros.tsx').then((m) => ({ default: m.Miembros })))

export function App() {
  const sesion = useSesion()

  if (!configurado) {
    return (
      <Pantalla titulo="Falta configurar Firebase">
        <p>Copia <code>.env.example</code> a <code>.env</code> y completa los datos del proyecto de Firebase (ver README, sección "Puesta en marcha").</p>
      </Pantalla>
    )
  }
  if (sesion.tipo === 'cargando') return <Pantalla titulo="Pronting"><p className="sutil">Cargando…</p></Pantalla>
  if (sesion.tipo === 'fuera') return <Login />
  if (sesion.tipo === 'sin-acceso') {
    return (
      <Pantalla titulo="Sin acceso">
        <p>
          <strong>{sesion.usuario.email}</strong> no está en la lista de miembros de Pronting.
        </p>
        <p className="sutil">Pídele a un admin que te invite con este correo y vuelve a entrar.</p>
        <button className="btn" onClick={salir}>Usar otra cuenta</button>
      </Pantalla>
    )
  }
  return <AppMiembro />
}

function AppMiembro() {
  const ruta = useRuta()
  const carga = usePrompts()
  const prompts = carga.estado === 'ok' ? carga.datos : []
  const prompt = 'id' in ruta ? prompts.find((p) => p.id === ruta.id) : undefined

  let vista: ReactNode
  if (carga.estado === 'error') {
    vista = <main className="contenedor"><p className="aviso">No se pudo cargar el catálogo: {carga.mensaje}</p></main>
  } else if (carga.estado === 'cargando') {
    vista = <main className="contenedor"><p className="vacio">Cargando prompts…</p></main>
  } else if (ruta.vista === 'nuevo') {
    vista = <Editor />
  } else if (ruta.vista === 'miembros') {
    vista = <Miembros />
  } else if (ruta.vista === 'detalle' || ruta.vista === 'editar') {
    vista = !prompt ? (
      <main className="contenedor">
        <p className="vacio">
          No existe el prompt “{ruta.id}”. <button className="btn-link" onClick={irA.catalogo}>Volver</button>
        </p>
      </main>
    ) : ruta.vista === 'editar' ? (
      <Editor key={prompt.id} prompt={prompt} />
    ) : (
      <Detalle key={prompt.id} prompt={prompt} />
    )
  }

  return (
    <>
      <BarraSuperior />
      {/* El catálogo queda montado (oculto) para no perder filtros al volver del detalle */}
      <div hidden={ruta.vista !== 'catalogo' || carga.estado !== 'ok'}>
        <Catalogo prompts={prompts} />
      </div>
      <Suspense fallback={<main className="contenedor"><p className="vacio">Cargando…</p></main>}>{vista}</Suspense>
    </>
  )
}

function BarraSuperior() {
  const { nombre, usuario, esAdmin } = useMiembro()
  return (
    <header className="barra">
      <a className="marca" href="#/">Pronting</a>
      <nav className="barra-nav" aria-label="Principal">
        <a href="#/">Catálogo</a>
        <a href="#/nuevo">+ Nuevo</a>
        <a href="#/miembros">{esAdmin ? 'Miembros' : 'Equipo'}</a>
      </nav>
      <div className="barra-usuario">
        {usuario.photoURL && <img src={usuario.photoURL} alt="" referrerPolicy="no-referrer" />}
        <span className="pequeno">{nombre}</span>
        <button className="btn-link" onClick={salir}>Salir</button>
      </div>
    </header>
  )
}

function Login() {
  return (
    <Pantalla titulo="Pronting">
      <p className="sutil">Biblioteca de prompts del equipo VEXORA. Solo para miembros invitados.</p>
      <button
        className="btn btn-principal"
        onClick={() => entrarConGoogle().catch((e) => e.code !== 'auth/popup-closed-by-user' && alert(e.message))}
      >
        Entrar con Google
      </button>
    </Pantalla>
  )
}

function Pantalla({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="pantalla">
      <div className="panel pantalla-caja">
        <h1>{titulo}</h1>
        {children}
      </div>
    </main>
  )
}
