import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react'
import { Catalogo } from './features/catalog/Catalogo.tsx'
import { Detalle } from './features/detail/Detalle.tsx'
import { configurado } from './lib/firebase.ts'
import { ProveedorCategorias, unirCategorias, useCategoriasCreadas, useKits, usePrompts } from './lib/datos.ts'
import { AceptarInvitacion } from './features/miembros/AceptarInvitacion.tsx'
import { KitsCatalogo } from './features/kits/KitsCatalogo.tsx'
import { KitDetalle } from './features/kits/KitDetalle.tsx'
import { Novedades } from './components/Novedades.tsx'
import { entrarConGoogle, salir, useMiembro, useSesion } from './lib/sesion.tsx'
import { irA, useRuta, type Ruta } from './lib/useRuta.ts'
import type { Kit, Prompt } from '../schema/prompt.schema.ts'

// Se cargan solo al usarse: el editor trae zod y la vista de miembros casi no se abre.
const Editor = lazy(() => import('./features/editor/Editor.tsx').then((m) => ({ default: m.Editor })))
const KitEditor = lazy(() => import('./features/kits/KitEditor.tsx').then((m) => ({ default: m.KitEditor })))
const Miembros = lazy(() => import('./features/miembros/Miembros.tsx').then((m) => ({ default: m.Miembros })))

export function App() {
  const sesion = useSesion()
  const ruta = useRuta()
  const invitacion = ruta.vista === 'invitacion' ? ruta.token : null

  if (!configurado) {
    return (
      <Pantalla titulo="Falta configurar Firebase">
        <p>Copia <code>.env.example</code> a <code>.env</code> y completa los datos del proyecto de Firebase (ver README, sección "Puesta en marcha").</p>
      </Pantalla>
    )
  }
  if (sesion.tipo === 'cargando') return <Pantalla titulo="Pronting"><p className="sutil">Cargando…</p></Pantalla>
  if (sesion.tipo === 'fuera') return <Login invitacion={Boolean(invitacion)} />
  if (sesion.tipo === 'sin-acceso' && invitacion) return <AceptarInvitacion token={invitacion} usuario={sesion.usuario} />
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
  return <AppMiembro ruta={ruta} />
}

function AppMiembro({ ruta }: { ruta: Ruta }) {
  const carga = usePrompts()
  const cargaCats = useCategoriasCreadas()
  const categorias = unirCategorias(cargaCats.estado === 'ok' ? cargaCats.datos : [])
  const cargaKits = useKits()
  const prompts = carga.estado === 'ok' ? carga.datos : []
  const kits = cargaKits.estado === 'ok' ? cargaKits.datos : []
  const prompt = 'id' in ruta ? prompts.find((p) => p.id === ruta.id) : undefined
  const kit = 'id' in ruta ? kits.find((k) => k.id === ruta.id) : undefined
  const noExiste = (que: string, id: string, volver: () => void) => (
    <main className="contenedor">
      <p className="vacio">
        No existe {que} “{id}”. <button className="btn-link" onClick={volver}>Volver</button>
      </p>
    </main>
  )

  let vista: ReactNode
  if (carga.estado === 'error') {
    vista = <main className="contenedor"><p className="aviso">No se pudo cargar el catálogo: {carga.mensaje}</p></main>
  } else if (carga.estado === 'cargando' || cargaKits.estado === 'cargando') {
    vista = <CargandoGrilla />
  } else if (ruta.vista === 'nuevo') {
    vista = <Editor kits={kits} prompts={prompts} />
  } else if (ruta.vista === 'kits') {
    vista = <KitsCatalogo key={ruta.tipo} tipo={ruta.tipo} kits={kits} prompts={prompts} />
  } else if (ruta.vista === 'nuevo-kit') {
    vista = <KitEditor key={ruta.tipo} tipo={ruta.tipo} kits={kits} />
  } else if (ruta.vista === 'kit' || ruta.vista === 'editar-kit') {
    vista = !kit ? (
      noExiste('la skill o plugin', ruta.id, () => irA.kits('skill'))
    ) : ruta.vista === 'editar-kit' ? (
      <KitEditor key={kit.id} tipo={kit.tipo} kit={kit} kits={kits} />
    ) : (
      <KitDetalle key={kit.id} kit={kit} prompts={prompts} />
    )
  } else if (ruta.vista === 'miembros') {
    vista = <Miembros prompts={prompts} />
  } else if (ruta.vista === 'invitacion') {
    vista = (
      <main className="contenedor">
        <p className="vacio">Ya eres miembro de Pronting. <a href="#/">Ir al catálogo</a></p>
      </main>
    )
  } else if (ruta.vista === 'detalle' || ruta.vista === 'editar') {
    vista = !prompt ? (
      noExiste('el prompt', ruta.id, irA.catalogo)
    ) : ruta.vista === 'editar' ? (
      <Editor key={prompt.id} prompt={prompt} kits={kits} prompts={prompts} />
    ) : (
      <Detalle key={prompt.id} prompt={prompt} kits={kits} />
    )
  }

  return (
    <ProveedorCategorias value={categorias}>
      <BarraSuperior ruta={ruta} prompts={prompts} kits={kits} listo={carga.estado === 'ok' && cargaKits.estado === 'ok'} />
      {(cargaKits.estado === 'error' || cargaCats.estado === 'error') && (
        <p className="aviso aviso-global" role="alert">
          No se pudieron cargar {cargaKits.estado === 'error' ? 'skills y plugins' : 'las categorías creadas'}. Si acaban de actualizar Pronting, falta publicar las reglas nuevas: <code>npm run deploy:rules</code>.
        </p>
      )}
      {/* El catálogo queda montado (oculto) para no perder filtros al volver del detalle */}
      <div hidden={ruta.vista !== 'catalogo' || carga.estado !== 'ok' || cargaKits.estado === 'cargando'}>
        <Catalogo prompts={prompts} kits={kits} />
      </div>
      <Suspense fallback={<main className="contenedor"><p className="vacio">Cargando…</p></main>}>{vista}</Suspense>
    </ProveedorCategorias>
  )
}

function BarraSuperior({ ruta, prompts, kits, listo }: { ruta: Ruta; prompts: Prompt[]; kits: Kit[]; listo: boolean }) {
  const { nombre, usuario, esAdmin } = useMiembro()
  const seccion =
    ruta.vista === 'kits' || ruta.vista === 'nuevo-kit'
      ? ruta.tipo
      : ruta.vista === 'miembros'
        ? 'miembros'
        : ruta.vista === 'kit' || ruta.vista === 'editar-kit'
          ? 'kit'
          : 'prompts'
  const actual = (s: string) => (seccion === s ? 'page' : undefined)
  // El menú "+ Nuevo" se cierra al cambiar de página o al tocar fuera de él.
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (menu.current) menu.current.open = false
  }, [ruta])
  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (menu.current?.open && !menu.current.contains(e.target as Node)) menu.current.open = false
    }
    document.addEventListener('click', fuera)
    return () => document.removeEventListener('click', fuera)
  }, [])
  return (
    <header className="barra">
      <a className="marca" href="#/"><span className="marca-tecla" aria-hidden="true">P</span>Pronting</a>
      <nav className="barra-nav" aria-label="Principal">
        <a href="#/" aria-current={actual('prompts')}>Prompts</a>
        <a href="#/skills" aria-current={actual('skill')}>Skills</a>
        <a href="#/plugins" aria-current={actual('plugin')}>Plugins</a>
        <a href="#/miembros" aria-current={actual('miembros')}>{esAdmin ? 'Ajustes' : 'Equipo'}</a>
      </nav>
      {/* Fuera del <nav>: en celular el nav se desplaza de lado y recortaría el menú desplegable */}
      <details className="menu-nuevo" ref={menu}>
        <summary>+ Nuevo</summary>
        <div className="menu-nuevo-lista" onClick={() => menu.current && (menu.current.open = false)}>
          <a href="#/nuevo">Prompt</a>
          <a href="#/nuevo/skill">Skill</a>
          <a href="#/nuevo/plugin">Plugin</a>
        </div>
      </details>
      <Novedades prompts={prompts} kits={kits} listo={listo} uid={usuario.uid} />
      <div className="barra-usuario">
        {usuario.photoURL && <img src={usuario.photoURL} alt="" referrerPolicy="no-referrer" />}
        <span className="pequeno">{nombre}</span>
        <button className="btn-link" onClick={salir}>Salir</button>
      </div>
    </header>
  )
}

function Login({ invitacion = false }: { invitacion?: boolean }) {
  return (
    <Pantalla titulo="Pronting">
      {invitacion ? (
        <p>Te invitaron a Pronting. Entra con tu cuenta de Google para aceptar la invitación.</p>
      ) : (
        <p className="sutil">Biblioteca de prompts del equipo CTRLHACK. Solo para miembros invitados.</p>
      )}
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
        <span className="marca-tecla" aria-hidden="true">P</span>
        <h1>{titulo}</h1>
        {children}
      </div>
    </main>
  )
}

/** Esqueleto con la forma de la grilla: la página no "salta" cuando llegan los datos. */
function CargandoGrilla() {
  return (
    <main className="contenedor" aria-busy="true">
      <p className="visually-hidden" role="status">Cargando…</p>
      <ul className="grilla" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="esqueleto">
            <i className="e-img" />
            <div className="e-cuerpo"><i className="e-l1" /><i className="e-l2" /><i className="e-l3" /><i className="e-l4" /></div>
          </li>
        ))}
      </ul>
    </main>
  )
}
