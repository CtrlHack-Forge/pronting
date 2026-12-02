import { useEffect, useState } from 'react'
import { DIAS_INVITACION, ROLES } from '../../../schema/constantes.ts'
import type { Invitacion, Rol } from '../../../schema/prompt.schema.ts'
import { BotonCopiar } from '../../components/BotonCopiar.tsx'
import { fechaCorta } from '../../lib/datos.ts'
import { crearInvitacion, escucharInvitaciones, revocarInvitacion } from '../../lib/repo.ts'
import { useMiembro } from '../../lib/sesion.tsx'

const linkDe = (token: string) => `${location.origin}${location.pathname}#/invitacion/${token}`

function estadoDe(i: Invitacion): { texto: string; clase: string } {
  if (i.usada) return { texto: `Usada por ${i.usadaPor}`, clase: 'estado-listo' }
  if (i.expira.getTime() < Date.now()) return { texto: 'Vencida', clase: 'estado-borrador' }
  return { texto: `Pendiente · vence ${fechaCorta(i.expira)}`, clase: '' }
}

/** Links de invitación de un solo uso (solo admins). */
export function LinksInvitacion() {
  const { autor } = useMiembro()
  const [rol, setRol] = useState<Rol>('miembro')
  const [dias, setDias] = useState<number>(7)
  const [nota, setNota] = useState('')
  const [nuevo, setNuevo] = useState<string | null>(null)
  const [lista, setLista] = useState<Invitacion[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [creando, setCreando] = useState(false)

  useEffect(() => escucharInvitaciones(setLista, (e) => setError(e.message)), [])

  async function crear() {
    setError(null)
    setCreando(true)
    try {
      const token = await crearInvitacion(rol, dias, nota, autor)
      setNuevo(linkDe(token))
      setNota('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setCreando(false)
    }
  }

  async function revocar(i: Invitacion) {
    if (!confirm('¿Anular este link? Quien lo tenga ya no podrá usarlo.')) return
    try {
      await revocarInvitacion(i.token)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <section className="panel">
      <h2>Links de invitación</h2>
      <p className="sutil pequeno">
        Crea un link de <strong>un solo uso</strong>: la primera persona que lo abra y entre con Google queda dentro con el rol elegido, y el link se anula. Útil cuando no sabes su correo exacto.
      </p>
      {error && <p className="aviso" role="alert">{error}</p>}
      <div className="form grid-4">
        <div className="campo">
          <label htmlFor="inv-rol">Rol</label>
          <select id="inv-rol" value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
            {ROLES.map((r) => <option key={r} value={r}>{r === 'admin' ? 'Admin' : 'Miembro'}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="inv-dias">Vence en</label>
          <select id="inv-dias" value={dias} onChange={(e) => setDias(Number(e.target.value))}>
            {DIAS_INVITACION.map((d) => <option key={d} value={d}>{d === 1 ? '1 día' : `${d} días`}</option>)}
          </select>
        </div>
        <div className="campo span-2">
          <label htmlFor="inv-nota">Para quién (opcional, solo referencia)</label>
          <input id="inv-nota" maxLength={120} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: Roger, editor de video" />
        </div>
        <div className="span-4">
          <button className="btn btn-principal" onClick={crear} disabled={creando}>{creando ? 'Creando…' : 'Crear link'}</button>
        </div>
      </div>

      {nuevo && (
        <div className="ok link-nuevo" role="status">
          <p><strong>Link listo.</strong> Cópialo y mándaselo por un canal privado: cualquiera que lo abra primero entra con rol {rol === 'admin' ? 'admin' : 'miembro'}.</p>
          <div className="fila-link">
            <input readOnly value={nuevo} aria-label="Link de invitación" onFocus={(e) => e.target.select()} />
            <BotonCopiar texto={nuevo} principal />
          </div>
        </div>
      )}

      {lista && lista.length > 0 && (
        <ul className="lista-miembros">
          {lista.map((i) => {
            const e = estadoDe(i)
            const vigente = !i.usada && i.expira.getTime() > Date.now()
            return (
              <li key={i.token}>
                <div>
                  <strong>{i.rol === 'admin' ? 'Admin' : 'Miembro'}</strong>
                  {i.nota && <span> · {i.nota}</span>}
                  <span className="sutil pequeno"> · creado por {i.creadoPor.nombre} el {fechaCorta(i.creadoEn)}</span>
                </div>
                <div className="acciones">
                  <span className={`estado ${e.clase}`}>{e.texto}</span>
                  {vigente && <BotonCopiar texto={linkDe(i.token)} etiqueta="Copiar link" />}
                  {!i.usada && <button className="btn-link peligro" onClick={() => revocar(i)}>{vigente ? 'Anular' : 'Borrar'}</button>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
