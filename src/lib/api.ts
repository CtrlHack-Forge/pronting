/** Llamadas a las funciones de Cloudflare (/api/*) con el token de Firebase del usuario. */
import { EXT_ARCHIVO } from '../../schema/constantes.ts'
import { auth } from './firebase.ts'
import type { Coleccion } from './repo.ts'

export class ErrorApi extends Error {}

async function token(): Promise<string> {
  const u = auth.currentUser
  if (!u) throw new ErrorApi('Tu sesión expiró. Vuelve a entrar.')
  return u.getIdToken()
}

async function leerError(r: Response): Promise<never> {
  let msg = `Error ${r.status}`
  try {
    msg = ((await r.json()) as { error?: string }).error ?? msg
  } catch {
    /* respuesta sin JSON */
  }
  throw new ErrorApi(msg)
}

export const TAMANO_MAX = 95 * 1024 * 1024
export const TIPOS_ACEPTADOS = 'image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime'

export const EXT_ACEPTADAS = EXT_ARCHIVO.map((e) => '.' + e).join(',')

export interface Subido {
  key: string
  url: string
  tipo: 'imagen' | 'video' | 'archivo'
  tamano: number
  nombre?: string
}

/**
 * Sube un archivo a R2 con barra de progreso (XHR: fetch no informa progreso de subida).
 * modo 'medio' = imagen/video que se ve en la página; 'adjunto' = archivo descargable (zip, .skill, .md…).
 */
export async function subirArchivo(
  col: Coleccion,
  id: string,
  archivo: File,
  modo: 'medio' | 'adjunto',
  alProgreso?: (pct: number) => void,
): Promise<Subido> {
  if (archivo.size > TAMANO_MAX) throw new ErrorApi(`"${archivo.name}" pasa de 95 MB`)
  if (archivo.size === 0) throw new ErrorApi(`"${archivo.name}" está vacío`)
  const t = await token()
  const destino = `${col === 'prompts' ? 'prompt' : 'kit'}=${encodeURIComponent(id)}`
  const extra = modo === 'adjunto' ? `&archivo=${encodeURIComponent(archivo.name)}` : ''
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `/api/upload?${destino}${extra}`)
    xhr.setRequestHeader('authorization', `Bearer ${t}`)
    xhr.setRequestHeader('content-type', modo === 'adjunto' ? 'application/octet-stream' : archivo.type || 'application/octet-stream')
    xhr.upload.onprogress = (e) => e.lengthComputable && alProgreso?.(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => {
      let cuerpo: { error?: string } & Partial<Subido> = {}
      try {
        cuerpo = JSON.parse(xhr.responseText)
      } catch {
        /* ignorar */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(cuerpo as Subido)
      else reject(new ErrorApi(cuerpo.error ?? `Error ${xhr.status} al subir`))
    }
    xhr.onerror = () => reject(new ErrorApi('Se cortó la conexión al subir'))
    xhr.send(archivo)
  })
}

export async function borrarArchivo(key: string): Promise<void> {
  const r = await fetch(`/api/upload?key=${encodeURIComponent(key)}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${await token()}` },
  })
  if (!r.ok) await leerError(r)
}

export interface Vista {
  proveedor: string
  url: string
  titulo: string
  autor: string | null
  thumb: string | null
  embed: string | null
}

export async function vistaPrevia(url: string): Promise<Vista> {
  const r = await fetch('/api/preview', {
    method: 'POST',
    headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  if (!r.ok) await leerError(r)
  return r.json()
}
