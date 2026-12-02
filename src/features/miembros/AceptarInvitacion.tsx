import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import type { Invitacion } from '../../../schema/prompt.schema.ts'
import { fechaCorta } from '../../lib/datos.ts'
import { aceptarInvitacion, leerInvitacion } from '../../lib/repo.ts'
import { salir } from '../../lib/sesion.tsx'

/**
 * Pantalla para canjear un link de invitación. Se muestra a quien ya entró con Google
 * pero todavía no es miembro. Al aceptar, la sesión detecta la nueva fila y entra sola.
 */
export function AceptarInvitacion({ token, usuario }: { token: string; usuario: User }) {
  const [inv, setInv] = useState<Invitacion | null | 'cargando'>('cargando')
  const [error, setError] = useState<string | null>(null)
  const [aceptando, setAceptando] = useState(false)
  const [nombre, setNombre] = useState(usuario.displayName ?? '')

  useEffect(() => {
    leerInvitacion(token)
      .then(setInv)
      .catch((e) => {
        setInv(null)
        setError((e as Error).message)
      })
  }, [token])

  async function aceptar() {
    if (!inv || inv === 'cargando') return
    setAceptando(true)
    setError(null)
    try {
      await aceptarInvitacion(inv, usuario.email ?? '', nombre || (usuario.email ?? ''))
      location.hash = '#/'
    } catch (e) {
      setError(`No se pudo aceptar: ${(e as Error).message}. Puede que el link ya se haya usado o vencido.`)
      setAceptando(false)
    }
  }

  let cuerpo
  if (inv === 'cargando') cuerpo = <p className="sutil">Revisando el link…</p>
  else if (!inv) cuerpo = <p>Este link no existe o fue anulado. Pide uno nuevo a un admin.</p>
  else if (inv.usada) cuerpo = <p>Este link ya se usó. Los links de invitación sirven una sola vez: pide uno nuevo.</p>
  else if (inv.expira.getTime() < Date.now()) cuerpo = <p>Este link venció el {fechaCorta(inv.expira)}. Pide uno nuevo a un admin.</p>
  else
    cuerpo = (
      <>
        <p>
          <strong>{inv.creadoPor.nombre}</strong> te invitó a Pronting como <strong>{inv.rol === 'admin' ? 'admin' : 'miembro'}</strong>.
        </p>
        <p className="sutil pequeno">Vas a entrar con <strong>{usuario.email}</strong>. El link se anula al usarlo.</p>
        <div className="campo" style={{ width: '100%', textAlign: 'left' }}>
          <label htmlFor="inv-tu-nombre">¿Cómo te llamamos?</label>
          <input id="inv-tu-nombre" value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <button className="btn btn-principal" onClick={aceptar} disabled={aceptando}>{aceptando ? 'Entrando…' : 'Aceptar y entrar'}</button>
      </>
    )

  return (
    <main className="pantalla">
      <div className="panel pantalla-caja">
        <h1>Invitación</h1>
        {cuerpo}
        {error && <p className="aviso" role="alert">{error}</p>}
        <button className="btn-link" onClick={salir}>Usar otra cuenta</button>
      </div>
    </main>
  )
}
