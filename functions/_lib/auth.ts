/**
 * Verifica que la petición venga de un miembro de Pronting.
 *
 * 1. Valida el ID token de Firebase (firma de Google, emisor, audiencia, expiración).
 * 2. Pregunta a Firestore por miembros/{email} USANDO EL TOKEN DEL PROPIO USUARIO.
 *    Las reglas solo dejan leer ese documento a su dueño, así que si existe, es miembro.
 *    Así el servidor no necesita una cuenta de servicio ni claves privadas de Firebase.
 */
import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTPayload } from 'jose'
import { error, type Env } from './env.ts'

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
)

export interface Usuario {
  uid: string
  email: string
  nombre: string
  rol: 'admin' | 'miembro'
}

// Caché por instancia (vive segundos/minutos): evita consultar Firestore en cada subida.
const cache = new Map<string, { usuario: Usuario; hasta: number }>()
const TTL_MS = 60_000

export async function exigirMiembro(request: Request, env: Env): Promise<Usuario | Response> {
  const auth = request.headers.get('authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!token) return error(401, 'Falta iniciar sesión')

  let payload: JWTPayload
  try {
    if (env.EMULADOR === '1') {
      // Los tokens del emulador de Auth no van firmados.
      payload = decodeJwt(token)
    } else {
      const pid = env.FIREBASE_PROJECT_ID
      ;({ payload } = await jwtVerify(token, JWKS, {
        issuer: `https://securetoken.google.com/${pid}`,
        audience: pid,
      }))
    }
  } catch {
    return error(401, 'Sesión inválida o vencida')
  }

  const uid = String(payload.sub ?? '')
  const email = String(payload.email ?? '').toLowerCase()
  if (!uid || !email || payload.email_verified !== true) return error(403, 'Correo no verificado')

  const enCache = cache.get(uid)
  if (enCache && enCache.hasta > Date.now()) return enCache.usuario

  const base =
    env.EMULADOR === '1' && env.FIRESTORE_EMULATOR_HOST
      ? `http://${env.FIRESTORE_EMULATOR_HOST}/v1`
      : 'https://firestore.googleapis.com/v1'
  const url = `${base}/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/miembros/${encodeURIComponent(email)}`

  let res: Response
  try {
    res = await fetch(url, { headers: { authorization: `Bearer ${token}` } })
  } catch {
    return error(502, 'No se pudo verificar la membresía')
  }
  if (res.status === 404 || res.status === 403) return error(403, 'No eres miembro de Pronting')
  if (!res.ok) return error(502, 'No se pudo verificar la membresía')

  const doc = (await res.json()) as { fields?: { rol?: { stringValue?: string }; nombre?: { stringValue?: string } } }
  const usuario: Usuario = {
    uid,
    email,
    nombre: doc.fields?.nombre?.stringValue || String(payload.name ?? email),
    rol: doc.fields?.rol?.stringValue === 'admin' ? 'admin' : 'miembro',
  }
  cache.set(uid, { usuario, hasta: Date.now() + TTL_MS })
  return usuario
}
