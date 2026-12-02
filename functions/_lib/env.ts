/** Bindings y variables de Cloudflare Pages (ver wrangler.toml y .dev.vars.example). */
export interface Env {
  /** Bucket R2 con imágenes, videos y miniaturas. */
  MEDIA: R2Bucket
  /** Id del proyecto de Firebase (el mismo que VITE_FIREBASE_PROJECT_ID). */
  FIREBASE_PROJECT_ID: string
  /** "1" solo en desarrollo con emuladores de Firebase. NUNCA en producción. */
  EMULADOR?: string
  /** host:puerto del emulador de Firestore, ej. 127.0.0.1:8080 (solo con EMULADOR=1). */
  FIRESTORE_EMULATOR_HOST?: string
}

export type Ctx<P extends string = string> = EventContext<Env, P, Record<string, unknown>>

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export function error(status: number, mensaje: string): Response {
  return json({ error: mensaje }, status)
}
