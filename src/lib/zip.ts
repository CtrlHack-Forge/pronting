/**
 * Inspección de archivos .zip SIN descargarlos enteros ni ejecutar nada.
 *
 * Un .zip guarda al final un índice (directorio central) con el nombre, tamaño y permisos de
 * cada archivo. Con peticiones Range (las admite /media) se baja solo ese índice; un archivo
 * concreto se lee aparte y se descomprime con DecompressionStream (nativo del navegador).
 * Formatos .skill y .plugin también son zip. ZIP64 (paquetes > 4 GB) no se admite.
 */

export interface EntradaZip {
  nombre: string
  carpeta: boolean
  tamano: number
  comprimido: number
  metodo: number
  offsetLocal: number
  /** Permisos Unix si el zip se creó en Linux/macOS. */
  modo: number | null
}

export type Hallazgo = { nivel: 'peligro' | 'aviso' | 'info'; texto: string; archivos?: string[] }

const FIRMA_FIN = 0x06054b50
const FIRMA_CENTRAL = 0x02014b50
const FIRMA_LOCAL = 0x04034b50
/** Fin del directorio central (22 bytes) + comentario máximo (65535). */
const COLA = 22 + 65535

export class ErrorZip extends Error {}

/** Busca el registro de fin de directorio y devuelve [offset, tamaño, cantidad] del índice. */
export function leerFin(cola: Uint8Array): { offset: number; tamano: number; total: number } {
  const v = new DataView(cola.buffer, cola.byteOffset, cola.byteLength)
  for (let i = cola.length - 22; i >= 0; i--) {
    if (v.getUint32(i, true) !== FIRMA_FIN) continue
    const total = v.getUint16(i + 10, true)
    const tamano = v.getUint32(i + 12, true)
    const offset = v.getUint32(i + 16, true)
    if (offset === 0xffffffff || tamano === 0xffffffff || total === 0xffff) throw new ErrorZip('Es un ZIP64 (muy grande): no se puede inspeccionar aquí.')
    return { offset, tamano, total }
  }
  throw new ErrorZip('No parece un archivo .zip válido.')
}

const utf8 = new TextDecoder('utf-8')

/** Lee las entradas del directorio central. */
export function leerDirectorio(bytes: Uint8Array, total: number): EntradaZip[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const entradas: EntradaZip[] = []
  let p = 0
  for (let n = 0; n < total; n++) {
    if (p + 46 > bytes.length || v.getUint32(p, true) !== FIRMA_CENTRAL) throw new ErrorZip('El índice del .zip está dañado.')
    const sistema = v.getUint8(p + 5)
    const metodo = v.getUint16(p + 10, true)
    const comprimido = v.getUint32(p + 20, true)
    const tamano = v.getUint32(p + 24, true)
    const largoNombre = v.getUint16(p + 28, true)
    const largoExtra = v.getUint16(p + 30, true)
    const largoComentario = v.getUint16(p + 32, true)
    const atributos = v.getUint32(p + 38, true)
    const offsetLocal = v.getUint32(p + 42, true)
    const nombre = utf8.decode(bytes.subarray(p + 46, p + 46 + largoNombre))
    entradas.push({
      nombre,
      carpeta: nombre.endsWith('/'),
      tamano,
      comprimido,
      metodo,
      offsetLocal,
      modo: sistema === 3 ? atributos >>> 16 : null,
    })
    p += 46 + largoNombre + largoExtra + largoComentario
  }
  return entradas
}

const EXT_EJECUTABLE = /\.(sh|bash|zsh|fish|py|pyw|js|mjs|cjs|ts|ps1|psm1|bat|cmd|vbs|applescript|rb|pl|php|jar)$/i
const EXT_BINARIO = /\.(exe|dll|so|dylib|bin|msi|app|deb|rpm|node)$/i
const EXT_COMPRIMIDO = /\.(zip|tgz|gz|tar|7z|rar|skill|plugin)$/i
export const EXT_LEGIBLE = /\.(md|markdown|txt|json|ya?ml|toml|sh|bash|zsh|py|js|mjs|cjs|ts|ps1|bat|cmd|html?|css|csv|xml|ini|cfg|env)$|(^|\/)(dockerfile|makefile|license|readme)$/i

const esEnlace = (e: EntradaZip) => e.modo !== null && (e.modo & 0o170000) === 0o120000
const esEjecutableUnix = (e: EntradaZip) => e.modo !== null && (e.modo & 0o170000) === 0o100000 && (e.modo & 0o111) !== 0

/** Revisión orientativa del contenido. No sustituye leer los archivos. */
export function analizarZip(entradas: EntradaZip[]): Hallazgo[] {
  const archivos = entradas.filter((e) => !e.carpeta)
  const h: Hallazgo[] = []
  const grupo = (nivel: Hallazgo['nivel'], texto: string, lista: EntradaZip[]) => {
    if (lista.length) h.push({ nivel, texto, archivos: lista.map((e) => e.nombre) })
  }
  grupo('peligro', 'Rutas que intentan salir de la carpeta al descomprimir (zip slip).', archivos.filter((e) => /(^|[\\/])\.\.([\\/]|$)/.test(e.nombre) || /^([\\/]|[a-z]:)/i.test(e.nombre)))
  grupo('peligro', 'Programas binarios ejecutables.', archivos.filter((e) => EXT_BINARIO.test(e.nombre)))
  grupo('aviso', 'Scripts que podrían ejecutarse en tu equipo.', archivos.filter((e) => EXT_EJECUTABLE.test(e.nombre)))
  grupo('aviso', 'Archivos marcados como ejecutables (permiso +x).', archivos.filter((e) => esEjecutableUnix(e) && !EXT_EJECUTABLE.test(e.nombre) && !EXT_BINARIO.test(e.nombre)))
  grupo('aviso', 'Enlaces simbólicos (pueden apuntar fuera de la carpeta).', archivos.filter(esEnlace))
  grupo('aviso', 'Archivos ocultos o de configuración sensible.', archivos.filter((e) => /(^|\/)\.(env|npmrc|netrc|ssh|aws|git-credentials)/i.test(e.nombre)))
  grupo('info', 'Otros comprimidos dentro (no se revisan por dentro).', archivos.filter((e) => EXT_COMPRIMIDO.test(e.nombre)))
  const total = archivos.reduce((s, e) => s + e.tamano, 0)
  if (total > 200 * 1024 * 1024) h.push({ nivel: 'aviso', texto: `Descomprimido ocupa ${Math.round(total / 1024 / 1024)} MB.` })
  if (!archivos.some((e) => /(^|\/)SKILL\.md$/i.test(e.nombre)) && archivos.some((e) => /\.md$/i.test(e.nombre))) {
    h.push({ nivel: 'info', texto: 'No trae un SKILL.md: si es una skill, revisa que la estructura sea la esperada.' })
  }
  return h
}

async function pedirRango(url: string, rango: string): Promise<Uint8Array<ArrayBuffer>> {
  const r = await fetch(url, { headers: { Range: rango }, credentials: 'same-origin' })
  if (!r.ok) throw new ErrorZip(`No se pudo leer el archivo (${r.status}).`)
  return new Uint8Array(await r.arrayBuffer())
}

/** Baja solo la cola del .zip y su índice. */
export async function leerIndiceZip(url: string, tamanoTotal: number | null): Promise<EntradaZip[]> {
  const cola = await pedirRango(url, `bytes=-${COLA}`)
  // Si el servidor ignoró el Range, llegó el archivo entero: el índice está igual dentro.
  const completo = tamanoTotal !== null && cola.length >= tamanoTotal
  const fin = leerFin(cola)
  const inicioCola = (tamanoTotal ?? fin.offset + fin.tamano + 22) - cola.length
  const dentro = completo ? fin.offset : fin.offset - inicioCola
  const dir = dentro >= 0 && dentro + fin.tamano <= cola.length
    ? cola.subarray(dentro, dentro + fin.tamano)
    : await pedirRango(url, `bytes=${fin.offset}-${fin.offset + fin.tamano - 1}`)
  return leerDirectorio(dir, fin.total)
}

/** Máximo que se descomprime para mostrar un archivo. */
export const MAX_LECTURA = 1024 * 1024

/** Lee y descomprime un archivo del .zip (solo texto pequeño). */
export async function leerEntradaZip(url: string, e: EntradaZip): Promise<string> {
  if (e.tamano > MAX_LECTURA) throw new ErrorZip('Es demasiado grande para verlo aquí (más de 1 MB).')
  if (e.metodo !== 0 && e.metodo !== 8) throw new ErrorZip('Usa un tipo de compresión que no se puede leer aquí.')
  const cabecera = await pedirRango(url, `bytes=${e.offsetLocal}-${e.offsetLocal + 29}`)
  const v = new DataView(cabecera.buffer, cabecera.byteOffset, cabecera.byteLength)
  if (v.getUint32(0, true) !== FIRMA_LOCAL) throw new ErrorZip('El .zip está dañado.')
  const inicio = e.offsetLocal + 30 + v.getUint16(26, true) + v.getUint16(28, true)
  const datos = e.comprimido ? await pedirRango(url, `bytes=${inicio}-${inicio + e.comprimido - 1}`) : new Uint8Array(new ArrayBuffer(0))
  if (e.metodo === 0) return utf8.decode(datos)
  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return utf8.decode(new Uint8Array(await new Response(flujo).arrayBuffer()))
}
