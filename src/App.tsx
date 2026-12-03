import { lazy, Suspense, type ReactNode } from 'react'
import { Catalogo } from './features/catalog/Catalogo.tsx'
import { Detalle } from './features/detail/Detalle.tsx'
import { configurado } from './lib/firebase.ts'
import { ProveedorCategorias, unirCategorias, useCategoriasCreadas, useKits, usePrompts } from './lib/datos.ts'
import { AceptarInvitacion } from './features/miembros/AceptarInvitacion.tsx'
import { KitsCatalogo } from './features/kits/KitsCatalogo.tsx'
import { KitDetalle } from './features/kits/KitDetalle.tsx'
import { Novedades } from './components/Novedades.tsx'
import { Icono, type NombreIcono } from './components/Icono.tsx'
import { useDesplegable } from './lib/useDesplegable.ts'
import type { TipoKit } from '../schema/constantes.ts'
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
      <BarraSuperior ruta={ruta} tipoKit={kit?.tipo} prompts={prompts} kits={kits} listo={carga.estado === 'ok' && cargaKits.estado === 'ok'} />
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

type Seccion = 'prompts' | 'skill' | 'plugin' | 'miembros'

const SECCIONES: { id: Seccion; href: string; etiqueta: string; icono: NombreIcono }[] = [
  { id: 'prompts', href: '#/', etiqueta: 'Prompts', icono: 'prompt' },
  { id: 'skill', href: '#/skills', etiqueta: 'Skills', icono: 'skill' },
  { id: 'plugin', href: '#/plugins', etiqueta: 'Plugins', icono: 'plugin' },
  { id: 'miembros', href: '#/miembros', etiqueta: 'Ajustes', icono: 'ajustes' },
]

function seccionDe(ruta: Ruta, tipoKit?: TipoKit): Seccion {
  if (ruta.vista === 'kits' || ruta.vista === 'nuevo-kit') return ruta.tipo
  if (ruta.vista === 'kit' || ruta.vista === 'editar-kit') return tipoKit ?? 'skill'
  if (ruta.vista === 'miembros') return 'miembros'
  return 'prompts'
}

function BarraSuperior({ ruta, tipoKit, prompts, kits, listo }: { ruta: Ruta; tipoKit?: TipoKit; prompts: Prompt[]; kits: Kit[]; listo: boolean }) {
  const { nombre, usuario, esAdmin } = useMiembro()
  const seccion = seccionDe(ruta, tipoKit)
  const etiqueta = (s: (typeof SECCIONES)[number]) => (s.id === 'miembros' && !esAdmin ? 'Equipo' : s.etiqueta)
  const icono = (s: (typeof SECCIONES)[number]) => (s.id === 'miembros' && !esAdmin ? 'equipo' : s.icono)
  const nuevo = useDesplegable()
  const perfil = useDesplegable()

  const enlaces = (clase: string) => (
    <nav className={clase} aria-label="Principal">
      {SECCIONES.map((s) => (
        <a key={s.id} href={s.href} title={etiqueta(s)} aria-current={seccion === s.id ? 'page' : undefined}>
          <Icono nombre={icono(s)} tamano={18} />
          <span>{etiqueta(s)}</span>
        </a>
      ))}
    </nav>
  )

  return (
    <>
      <header className="barra">
        <a className="marca" href="#/" aria-label="Pronting, ir al inicio">
          <span className="marca-tecla" aria-hidden="true">P</span>
          <span className="marca-texto">Pronting<small>by CTRLHACK</small></span>
        </a>
        {enlaces('barra-nav')}
        <div className="barra-acciones">
          <details className="menu-nuevo" ref={nuevo.ref}>
            <summary className="btn btn-principal" aria-label="Crear nuevo: prompt, skill o plugin">
              <Icono nombre="mas" tamano={18} /> <span>Nuevo</span>
            </summary>
            <div className="menu-nuevo-lista" onClick={nuevo.cerrar}>
              <a href="#/nuevo"><Icono nombre="prompt" tamano={18} /> Prompt</a>
              <a href="#/nuevo/skill"><Icono nombre="skill" tamano={18} /> Skill</a>
              <a href="#/nuevo/plugin"><Icono nombre="plugin" tamano={18} /> Plugin</a>
            </div>
          </details>
          <Novedades prompts={prompts} kits={kits} listo={listo} uid={usuario.uid} />
          <details className="menu-perfil" ref={perfil.ref}>
            <summary aria-label={`Cuenta de ${nombre}`} title={nombre}>
              {usuario.photoURL ? <img src={usuario.photoURL} alt="" referrerPolicy="no-referrer" /> : <span className="avatar-inicial" aria-hidden="true">{nombre.slice(0, 1).toUpperCase()}</span>}
              <span className="menu-perfil-nombre">{nombre}</span>
              <Icono nombre="chevron" tamano={16} className="menu-perfil-flecha" />
            </summary>
            <div className="menu-perfil-panel">
              <div className="menu-perfil-quien">
                <strong>{nombre}</strong>
                <span className="pequeno sutil">{usuario.email}</span>
                <span className="pequeno sutil">{esAdmin ? 'Admin' : 'Miembro'}</span>
              </div>
              <a href="#/miembros" onClick={perfil.cerrar}><Icono nombre={esAdmin ? 'ajustes' : 'equipo'} tamano={18} /> {esAdmin ? 'Ajustes y equipo' : 'Equipo'}</a>
              <button type="button" onClick={salir}><Icono nombre="salir" tamano={18} /> Cerrar sesión</button>
            </div>
          </details>
        </div>
      </header>
      {/* Celular: navegación abajo, al alcance del pulgar. Fuera del <header> porque su backdrop-filter rompería position: fixed. */}
      {enlaces('nav-movil')}
    </>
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
