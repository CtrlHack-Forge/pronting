import { useEffect, useState, type FormEvent } from 'react'
import { ROLES } from '../../../schema/constantes.ts'
import type { Miembro, Prompt, Rol } from '../../../schema/prompt.schema.ts'
import { cambiarRol, escucharMiembros, invitarMiembro, quitarMiembro } from '../../lib/repo.ts'
import { useMiembro } from '../../lib/sesion.tsx'
import { Categorias } from './Categorias.tsx'
import { LinksInvitacion } from './LinksInvitacion.tsx'

export function Miembros({ prompts = [] }: { prompts?: Prompt[] }) {
  const { esAdmin, usuario, nombre: miNombre } = useMiembro()
  const yo = (usuario.email ?? '').toLowerCase()
  const [miembros, setMiembros] = useState<Miembro[] | null>(null)
  const [email, setEmail] = useState('')
  const [nombre, setNombre] = useState('')
  const [rol, setRol] = useState<Rol>('miembro')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  useEffect(() => escucharMiembros(setMiembros, (e) => setError(e.message)), [])

  async function invitar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setOk(null)
    try {
      await invitarMiembro(email, nombre, rol, miNombre)
      setOk(`${email} ya puede entrar con su cuenta de Google. Pásale el link de Pronting.`)
      setEmail('')
      setNombre('')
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

  return (
    <main className="contenedor">
      <header className="cabecera">
        <div>
          <h1>{esAdmin ? 'Equipo y ajustes' : 'Equipo'}</h1>
          <p className="sutil">Solo las personas de esta lista pueden ver y editar Pronting. Entran con su cuenta de Google.</p>
        </div>
      </header>

      {error && <p className="aviso" role="alert">{error}</p>}
      {ok && <p className="ok" role="status">{ok}</p>}

      {esAdmin && (
        <section className="panel">
          <h2>Invitar por correo</h2>
          <form className="form grid-4" onSubmit={invitar}>
            <div className="campo span-2">
              <label htmlFor="m-email">Correo de Google</label>
              <input id="m-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nombre@gmail.com" />
            </div>
            <div className="campo">
              <label htmlFor="m-nombre">Nombre</label>
              <input id="m-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="m-rol">Rol</label>
              <select id="m-rol" value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
                {ROLES.map((r) => <option key={r} value={r}>{r === 'admin' ? 'Admin' : 'Miembro'}</option>)}
              </select>
            </div>
            <div className="span-4">
              <button className="btn btn-principal" type="submit">Invitar</button>
            </div>
          </form>
          <p className="sutil pequeno">Miembro: ve, crea y edita prompts y sube referencias. Admin: además elimina prompts, borra cualquier archivo y maneja esta lista.</p>
        </section>
      )}

      {esAdmin && <LinksInvitacion />}

      <section className="panel">
        <h2>Equipo {miembros && <span className="sutil">({miembros.length})</span>}</h2>
        {miembros === null ? (
          <p className="sutil">Cargando…</p>
        ) : (
          <ul className="lista-miembros">
            {miembros.map((m) => (
              <li key={m.email}>
                <div>
                  <strong>{m.nombre || m.email}</strong>
                  <span className="sutil pequeno"> {m.email}{m.email === yo ? ' (tú)' : ''}</span>
                </div>
                {esAdmin && m.email !== yo ? (
                  <div className="acciones">
                    <select aria-label={`Rol de ${m.email}`} value={m.rol} onChange={(e) => accion(() => cambiarRol(m.email, e.target.value as Rol))}>
                      <option value="miembro">Miembro</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button className="btn-link peligro" onClick={() => confirm(`¿Quitar a ${m.email}?`) && accion(() => quitarMiembro(m.email))}>Quitar</button>
                  </div>
                ) : (
                  <span className={`estado ${m.rol === 'admin' ? 'estado-listo' : ''}`}>{m.rol === 'admin' ? 'Admin' : 'Miembro'}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {esAdmin && <Categorias prompts={prompts} />}
    </main>
  )
}
