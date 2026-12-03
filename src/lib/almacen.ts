/**
 * Persistencia local (solo comodidad de cada persona): últimos valores por prompt y favoritos.
 * Todo envuelto en try/catch: si localStorage no está disponible la app sigue funcionando.
 */
const PREFIJO = 'pronting:'

function leer<T>(clave: string, porDefecto: T): T {
  try {
    const raw = localStorage.getItem(PREFIJO + clave)
    return raw ? (JSON.parse(raw) as T) : porDefecto
  } catch {
    return porDefecto
  }
}

function escribir(clave: string, valor: unknown) {
  try {
    localStorage.setItem(PREFIJO + clave, JSON.stringify(valor))
  } catch {
    /* sin almacenamiento: ignorar */
  }
}

export const almacen = {
  valores: (id: string) => leer<Record<string, string>>(`valores:${id}`, {}),
  guardarValores: (id: string, v: Record<string, string>) => escribir(`valores:${id}`, v),
  favoritos: () => leer<string[]>('favoritos', []),
  guardarFavoritos: (ids: string[]) => escribir('favoritos', ids),
  /** Preferencias de exploración (cuadrícula/lista, orden) por catálogo. */
  preferencia: <T extends string>(clave: string, porDefecto: T) => leer<T>(`pref:${clave}`, porDefecto),
  guardarPreferencia: (clave: string, valor: string) => escribir(`pref:${clave}`, valor),
}
