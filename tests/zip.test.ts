import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { analizarZip, leerDirectorio, leerEntradaZip, leerFin, leerIndiceZip } from '../src/lib/zip.ts'

/** Arma un .zip mínimo en memoria (método 0 o 8) para probar el lector. */
function armarZip(archivos: { nombre: string; texto?: string; modo?: number; comprimir?: boolean }[]): Uint8Array {
  const locales: Buffer[] = []
  const centrales: Buffer[] = []
  let offset = 0
  for (const a of archivos) {
    const nombre = Buffer.from(a.nombre, 'utf8')
    const crudo = Buffer.from(a.texto ?? '', 'utf8')
    const datos = a.comprimir ? deflateRawSync(crudo) : crudo
    const metodo = a.comprimir ? 8 : 0
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(metodo, 8)
    local.writeUInt32LE(datos.length, 18)
    local.writeUInt32LE(crudo.length, 22)
    local.writeUInt16LE(nombre.length, 26)
    locales.push(local, nombre, datos)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt8(a.modo !== undefined ? 3 : 0, 5)
    central.writeUInt16LE(metodo, 10)
    central.writeUInt32LE(datos.length, 20)
    central.writeUInt32LE(crudo.length, 24)
    central.writeUInt16LE(nombre.length, 28)
    central.writeUInt32LE(((a.modo ?? 0) << 16) >>> 0, 38)
    central.writeUInt32LE(offset, 42)
    centrales.push(central, nombre)
    offset += 30 + nombre.length + datos.length
  }
  const dir = Buffer.concat(centrales)
  const fin = Buffer.alloc(22)
  fin.writeUInt32LE(0x06054b50, 0)
  fin.writeUInt16LE(archivos.length, 8)
  fin.writeUInt16LE(archivos.length, 10)
  fin.writeUInt32LE(dir.length, 12)
  fin.writeUInt32LE(offset, 16)
  return new Uint8Array(Buffer.concat([...locales, dir, fin]))
}

/** fetch falso que respeta Range, como /media. */
function servir(zip: Uint8Array) {
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    const rango = String((init?.headers as Record<string, string>)?.Range ?? '')
    let parte = zip
    const sufijo = rango.match(/bytes=-(\d+)/)
    const tramo = rango.match(/bytes=(\d+)-(\d+)/)
    if (sufijo) parte = zip.subarray(Math.max(0, zip.length - Number(sufijo[1])))
    else if (tramo) parte = zip.subarray(Number(tramo[1]), Number(tramo[2]) + 1)
    return new Response(parte.slice() as unknown as BodyInit, { status: 206 })
  }) as typeof fetch
}

test('lee el índice y los nombres del .zip', () => {
  const zip = armarZip([{ nombre: 'skill/', modo: 0o40755 }, { nombre: 'skill/SKILL.md', texto: '# Hola' }])
  const fin = leerFin(zip)
  const entradas = leerDirectorio(zip.subarray(fin.offset, fin.offset + fin.tamano), fin.total)
  assert.deepEqual(entradas.map((e) => [e.nombre, e.carpeta, e.tamano]), [['skill/', true, 0], ['skill/SKILL.md', false, 6]])
})

test('rechaza lo que no es un zip', () => {
  assert.throws(() => leerFin(new Uint8Array(40)), /no parece/i)
})

test('detecta scripts, binarios, ejecutables, enlaces y zip slip', () => {
  const zip = armarZip([
    { nombre: 'SKILL.md', texto: 'x' },
    { nombre: 'scripts/instalar.sh', texto: 'echo' },
    { nombre: 'bin/herramienta.exe' },
    { nombre: 'run', modo: 0o100755 },
    { nombre: 'atajo', modo: 0o120777 },
    { nombre: '../../.bashrc' },
    { nombre: '.env' },
  ])
  const fin = leerFin(zip)
  const h = analizarZip(leerDirectorio(zip.subarray(fin.offset), fin.total))
  const por = (t: RegExp) => h.find((x) => t.test(x.texto))?.archivos
  assert.deepEqual(por(/zip slip/), ['../../.bashrc'])
  assert.deepEqual(por(/binarios/), ['bin/herramienta.exe'])
  assert.deepEqual(por(/Scripts/), ['scripts/instalar.sh'])
  assert.deepEqual(por(/\+x/), ['run'])
  assert.deepEqual(por(/simbólicos/), ['atajo'])
  assert.ok(por(/ocultos/)?.includes('.env'))
})

test('un zip limpio con SKILL.md no genera avisos', () => {
  const zip = armarZip([{ nombre: 'mi-skill/SKILL.md', texto: '# ok' }, { nombre: 'mi-skill/ejemplos.md', texto: 'x' }])
  const fin = leerFin(zip)
  assert.deepEqual(analizarZip(leerDirectorio(zip.subarray(fin.offset), fin.total)), [])
})

test('por Range: lista el índice y lee un archivo comprimido', async () => {
  const texto = '# Informe\n\n' + 'línea de prueba\n'.repeat(200)
  const zip = armarZip([{ nombre: 'a.txt', texto: 'hola' }, { nombre: 'SKILL.md', texto, comprimir: true }])
  servir(zip)
  const entradas = await leerIndiceZip('/media/x.zip', zip.length)
  assert.deepEqual(entradas.map((e) => e.nombre), ['a.txt', 'SKILL.md'])
  assert.equal(await leerEntradaZip('/media/x.zip', entradas[1]), texto)
  assert.equal(await leerEntradaZip('/media/x.zip', entradas[0]), 'hola')
})
