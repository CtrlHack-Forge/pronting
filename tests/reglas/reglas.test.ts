/**
 * Pruebas de firestore.rules contra el emulador.
 * Correr con: npm run test:reglas   (necesita Java 11+; levanta y apaga el emulador solo)
 */
import { after, before, beforeEach, test } from 'node:test'
import fs from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, getDocs, collection, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'

let env: RulesTestEnvironment

const ADMIN = { uid: 'u-admin', email: 'admin@vexora.dev' }
const MIEMBRO = { uid: 'u-miembro', email: 'miembro@vexora.dev' }
const OTRO = { uid: 'u-otro', email: 'otro@gmail.com' }

const ctx = (u: { uid: string; email: string }, verificado = true) =>
  env.authenticatedContext(u.uid, { email: u.email, email_verified: verificado }).firestore()

const autor = (u: { uid: string }) => ({ uid: u.uid, nombre: 'X' })

const prompt = (u: { uid: string }, extra: Record<string, unknown> = {}) => ({
  titulo: 'Prompt de prueba',
  descripcion: 'Descripción suficientemente larga',
  categoria: 'imagen',
  tags: [],
  herramientas: ['claude'],
  estado: 'borrador',
  variables: [],
  partes: [{ titulo: 'Prompt', cuerpo: 'Hola' }],
  notas: '',
  version: 1,
  portada: null,
  creadoPor: autor(u),
  actualizadoPor: autor(u),
  creadoEn: serverTimestamp(),
  actualizadoEn: serverTimestamp(),
  ...extra,
})

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pronting',
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
after(() => env.cleanup())

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore()
    await setDoc(doc(db, 'miembros', ADMIN.email), { rol: 'admin', nombre: 'Admin', invitadoPor: 'seed', creadoEn: new Date() })
    await setDoc(doc(db, 'miembros', MIEMBRO.email), { rol: 'miembro', nombre: 'Miembro', invitadoPor: 'seed', creadoEn: new Date() })
    await setDoc(doc(db, 'prompts', 'existente'), { ...prompt(MIEMBRO), creadoEn: new Date(), actualizadoEn: new Date() })
    await setDoc(doc(db, 'prompts', 'existente', 'recursos', 'r1'), { tipo: 'link', url: 'https://x.com', creadoPor: autor(MIEMBRO), creadoEn: new Date(), titulo: 't', nota: '' })
  })
})

test('sin sesión no se lee nada', async () => {
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'prompts', 'existente')))
})

test('con sesión pero sin invitación: no lee prompts, sí su propio doc de miembro', async () => {
  await assertFails(getDoc(doc(ctx(OTRO), 'prompts', 'existente')))
  await assertFails(getDocs(collection(ctx(OTRO), 'prompts')))
  await assertSucceeds(getDoc(doc(ctx(OTRO), 'miembros', OTRO.email)))
  await assertFails(getDoc(doc(ctx(OTRO), 'miembros', MIEMBRO.email)))
})

test('correo no verificado no entra aunque esté invitado', async () => {
  await assertFails(getDoc(doc(ctx(MIEMBRO, false), 'prompts', 'existente')))
})

test('miembro lee y crea prompts válidos', async () => {
  await assertSucceeds(getDocs(collection(ctx(MIEMBRO), 'prompts')))
  await assertSucceeds(setDoc(doc(ctx(MIEMBRO), 'prompts', 'nuevo-prompt'), prompt(MIEMBRO)))
})

test('crear: rechaza datos inválidos, autor ajeno e id raro', async () => {
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'prompts', 'malo'), prompt(MIEMBRO, { categoria: 'audio' })))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'prompts', 'malo'), prompt(MIEMBRO, { creadoPor: autor(ADMIN) })))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'prompts', 'malo'), prompt(MIEMBRO, { campoExtra: 1 })))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'prompts', 'Mal_ID'), prompt(MIEMBRO)))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'prompts', 'malo'), prompt(MIEMBRO, { partes: [] })))
})

test('editar: la versión tiene que subir de a uno (evita pisar cambios)', async () => {
  const db = ctx(ADMIN)
  const base = { ...prompt(MIEMBRO), actualizadoPor: autor(ADMIN) }
  // creadoEn debe mantenerse: se lee el actual y se reusa
  let creadoEn: unknown
  await env.withSecurityRulesDisabled(async (c) => {
    creadoEn = (await getDoc(doc(c.firestore(), 'prompts', 'existente'))).data()?.creadoEn
  })
  const actual = { creadoEn }
  await assertFails(setDoc(doc(db, 'prompts', 'existente'), { ...base, creadoEn: actual.creadoEn, version: 1 }))
  await assertFails(setDoc(doc(db, 'prompts', 'existente'), { ...base, creadoEn: actual.creadoEn, version: 3 }))
  await assertSucceeds(setDoc(doc(db, 'prompts', 'existente'), { ...base, creadoEn: actual.creadoEn, version: 2 }))
})

test('solo admin elimina prompts', async () => {
  await assertFails(deleteDoc(doc(ctx(MIEMBRO), 'prompts', 'existente')))
  await assertSucceeds(deleteDoc(doc(ctx(ADMIN), 'prompts', 'existente')))
})

test('miembros: nadie se autoinvita; admin invita; admin no se quita a sí mismo', async () => {
  const fila = { rol: 'admin', nombre: 'Yo', invitadoPor: 'yo', creadoEn: serverTimestamp() }
  await assertFails(setDoc(doc(ctx(OTRO), 'miembros', OTRO.email), fila))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'miembros', 'nuevo@gmail.com'), fila))
  await assertFails(updateDoc(doc(ctx(MIEMBRO), 'miembros', MIEMBRO.email), { rol: 'admin' }))
  await assertSucceeds(setDoc(doc(ctx(ADMIN), 'miembros', 'nuevo@gmail.com'), { ...fila, rol: 'miembro' }))
  await assertFails(setDoc(doc(ctx(ADMIN), 'miembros', 'Mayus@gmail.com'), fila))
  await assertFails(deleteDoc(doc(ctx(ADMIN), 'miembros', ADMIN.email)))
  await assertSucceeds(deleteDoc(doc(ctx(ADMIN), 'miembros', MIEMBRO.email)))
})

test('recursos: borra el dueño o un admin, no otro miembro', async () => {
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'miembros', 'tercero@vexora.dev'), { rol: 'miembro', nombre: 'T', invitadoPor: 'seed', creadoEn: new Date() })
  })
  const tercero = ctx({ uid: 'u-3', email: 'tercero@vexora.dev' })
  await assertFails(deleteDoc(doc(tercero, 'prompts', 'existente', 'recursos', 'r1')))
  await assertSucceeds(deleteDoc(doc(ctx(MIEMBRO), 'prompts', 'existente', 'recursos', 'r1')))
})

test('el historial de versiones no se puede modificar', async () => {
  const ref = doc(ctx(MIEMBRO), 'prompts', 'existente', 'versiones', 'v1')
  await assertSucceeds(setDoc(ref, { titulo: 'antes' }))
  await assertFails(updateDoc(ref, { titulo: 'trampa' }))
  await assertFails(deleteDoc(ref))
})
