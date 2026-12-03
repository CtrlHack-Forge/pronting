import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Kit, Prompt } from '../schema/prompt.schema.ts'
import { calcularNovedades } from '../src/lib/novedades.ts'

const AHORA = new Date('2026-12-03T12:00:00Z').getTime()
const dias = (n: number) => new Date(AHORA - n * 24 * 60 * 60 * 1000)
const ana = { uid: 'ana', nombre: 'Ana' }
const yo = { uid: 'yo', nombre: 'Yo' }

const prompt = (id: string, extra: Partial<Prompt>) => ({ id, titulo: id, version: 1, creadoPor: ana, actualizadoPor: ana, creadoEn: dias(1), actualizadoEn: dias(1), ...extra }) as Prompt
const kit = (id: string, extra: Partial<Kit>) => ({ id, nombre: id, tipo: 'skill', version: 1, creadoPor: ana, actualizadoPor: ana, creadoEn: dias(1), actualizadoEn: dias(1), ...extra }) as Kit

test('lo creado por otros aparece como nuevo, con enlace a su ficha', () => {
  const [n] = calcularNovedades([], [kit('mi-skill', { tipo: 'plugin' })], 'yo', AHORA)
  assert.equal(n.tipo, 'nuevo')
  assert.equal(n.que, 'Plugin')
  assert.equal(n.autor, 'Ana')
  assert.equal(n.href, '#/k/mi-skill')
})

test('lo que hice yo no aparece', () => {
  assert.deepEqual(calcularNovedades([prompt('a', { creadoPor: yo, actualizadoPor: yo })], [], 'yo', AHORA), [])
})

test('una edición de otro sobre algo mío cuenta como actualizado', () => {
  const [n] = calcularNovedades([prompt('a', { creadoPor: yo, version: 3, actualizadoEn: dias(0) })], [], 'yo', AHORA)
  assert.equal(n.tipo, 'actualizado')
  assert.equal(n.href, '#/p/a')
})

test('mi edición tapa la creación de otro: no hay novedad', () => {
  assert.deepEqual(calcularNovedades([prompt('a', { version: 2, actualizadoPor: yo })], [], 'yo', AHORA), [])
})

test('ignora lo de hace más de 30 días y ordena de más reciente a más viejo', () => {
  const lista = calcularNovedades(
    [prompt('viejo', { creadoEn: dias(40) }), prompt('ayer', { creadoEn: dias(1) })],
    [kit('hoy', { creadoEn: dias(0) })],
    'yo',
    AHORA,
  )
  assert.deepEqual(lista.map((n) => n.titulo), ['hoy', 'ayer'])
})
