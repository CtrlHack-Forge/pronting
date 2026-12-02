/**
 * Pruebas de firestore.rules contra el emulador.
 * Correr con: npm run test:reglas   (necesita Java 11+; levanta y apaga el emulador solo)
 */
import { after, before, beforeEach, test } from 'node:test'
import fs from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, getDocs, collection, serverTimestamp, setDoc, updateDoc, writeBatch, Timestamp } from 'firebase/firestore'

let env: RulesTestEnvironment

const ADMIN = { uid: 'u-admin', email: 'admin@ctrlhack.dev' }
const MIEMBRO = { uid: 'u-miembro', email: 'miembro@ctrlhack.dev' }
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
  await assertSucceeds(setDoc(doc(ctx(MIEMBRO), 'prompts', 'en-codigo'), prompt(MIEMBRO, { vista: 'codigo' })))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'prompts', 'malo'), prompt(MIEMBRO, { vista: 'html' })))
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
    await setDoc(doc(c.firestore(), 'miembros', 'tercero@ctrlhack.dev'), { rol: 'miembro', nombre: 'T', invitadoPor: 'seed', creadoEn: new Date() })
  })
  const tercero = ctx({ uid: 'u-3', email: 'tercero@ctrlhack.dev' })
  await assertFails(deleteDoc(doc(tercero, 'prompts', 'existente', 'recursos', 'r1')))
  await assertSucceeds(deleteDoc(doc(ctx(MIEMBRO), 'prompts', 'existente', 'recursos', 'r1')))
})

test('el historial de versiones no se puede modificar', async () => {
  const ref = doc(ctx(MIEMBRO), 'prompts', 'existente', 'versiones', 'v1')
  await assertSucceeds(setDoc(ref, { titulo: 'antes' }))
  await assertFails(updateDoc(ref, { titulo: 'trampa' }))
  await assertFails(deleteDoc(ref))
})

// ---------- Skills y plugins ----------
const kit = (u: { uid: string }, extra: Record<string, unknown> = {}) => ({
  tipo: 'skill',
  origen: 'propio',
  nombre: 'Skill de prueba',
  descripcion: 'Descripción suficientemente larga',
  plataformas: ['claude'],
  tags: [],
  estado: 'borrador',
  paraQue: 'Para probar las reglas',
  comoFunciona: '',
  comoSeUsa: 'Se usa en las pruebas',
  instalacion: '',
  enlace: '',
  contenido: '---\nname: x\n---',
  version: 1,
  portada: null,
  creadoPor: autor(u),
  actualizadoPor: autor(u),
  creadoEn: serverTimestamp(),
  actualizadoEn: serverTimestamp(),
  ...extra,
})

test('kits: miembro crea skill y plugin válidos; no miembro no', async () => {
  await assertSucceeds(setDoc(doc(ctx(MIEMBRO), 'kits', 'mi-skill'), kit(MIEMBRO)))
  await assertSucceeds(setDoc(doc(ctx(MIEMBRO), 'kits', 'mi-plugin'), kit(MIEMBRO, { tipo: 'plugin', origen: 'tercero', enlace: 'https://x.dev' })))
  await assertFails(setDoc(doc(ctx(OTRO), 'kits', 'intruso'), kit(OTRO)))
  await assertFails(getDoc(doc(ctx(OTRO), 'kits', 'mi-skill')))
})

test('kits: rechaza tipo, origen y campos inválidos', async () => {
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'kits', 'malo'), kit(MIEMBRO, { tipo: 'macro' })))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'kits', 'malo'), kit(MIEMBRO, { origen: 'robado' })))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'kits', 'malo'), kit(MIEMBRO, { plataformas: [] })))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'kits', 'malo'), kit(MIEMBRO, { extra: true })))
})

test('kits: no se puede cambiar de skill a plugin al editar; solo admin borra', async () => {
  let creadoEn: unknown
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'kits', 'k1'), { ...kit(MIEMBRO), creadoEn: new Date(), actualizadoEn: new Date() })
    creadoEn = (await getDoc(doc(c.firestore(), 'kits', 'k1'))).data()?.creadoEn
  })
  const base = { ...kit(MIEMBRO), creadoEn, version: 2 }
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'kits', 'k1'), { ...base, tipo: 'plugin' }))
  await assertSucceeds(setDoc(doc(ctx(MIEMBRO), 'kits', 'k1'), base))
  await assertFails(deleteDoc(doc(ctx(MIEMBRO), 'kits', 'k1')))
  await assertSucceeds(deleteDoc(doc(ctx(ADMIN), 'kits', 'k1')))
})

test('adjuntos: se registran como recurso tipo archivo en kits y prompts', async () => {
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'kits', 'k2'), { ...kit(MIEMBRO), creadoEn: new Date(), actualizadoEn: new Date() })
  })
  const adjunto = { tipo: 'archivo', url: '/media/k/k2/x.zip', titulo: 'skill.zip', tamano: 10, creadoPor: autor(MIEMBRO), creadoEn: serverTimestamp() }
  await assertSucceeds(setDoc(doc(ctx(MIEMBRO), 'kits', 'k2', 'recursos', 'a1'), adjunto))
  await assertSucceeds(setDoc(doc(ctx(MIEMBRO), 'prompts', 'existente', 'recursos', 'a2'), adjunto))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'kits', 'k2', 'recursos', 'a3'), { ...adjunto, tipo: 'ejecutable' }))
})

// ---------- Links de invitación ----------
const TOKEN = 'a'.repeat(32)
const invitacion = (extra: Record<string, unknown> = {}) => ({
  rol: 'miembro',
  nota: '',
  creadoPor: autor(ADMIN),
  creadoEn: serverTimestamp(),
  expira: Timestamp.fromMillis(Date.now() + 7 * 864e5),
  usada: false,
  usadaPor: null,
  usadaEn: null,
  ...extra,
})

async function canjear(u: { uid: string; email: string }, token = TOKEN, rol = 'miembro') {
  const db = ctx(u)
  const lote = writeBatch(db)
  lote.set(doc(db, 'miembros', u.email), { rol, nombre: 'Nuevo', invitadoPor: 'link', creadoEn: serverTimestamp(), invitacion: token })
  lote.update(doc(db, 'invitaciones', token), { usada: true, usadaPor: u.email, usadaEn: serverTimestamp() })
  return lote.commit()
}

test('invitaciones: solo admin crea links, y no a más de 31 días', async () => {
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'invitaciones', TOKEN), invitacion()))
  await assertFails(setDoc(doc(ctx(ADMIN), 'invitaciones', TOKEN), invitacion({ expira: Timestamp.fromMillis(Date.now() + 60 * 864e5) })))
  await assertFails(setDoc(doc(ctx(ADMIN), 'invitaciones', 'corto'), invitacion()))
  await assertSucceeds(setDoc(doc(ctx(ADMIN), 'invitaciones', TOKEN), invitacion()))
  await assertFails(getDocs(collection(ctx(MIEMBRO), 'invitaciones')))
})

test('invitaciones: el link se canjea una sola vez y con el rol del link', async () => {
  await setDoc(doc(ctx(ADMIN), 'invitaciones', TOKEN), invitacion())
  // no puede subirse de rol
  await assertFails(canjear(OTRO, TOKEN, 'admin'))
  // canje correcto
  await assertSucceeds(getDoc(doc(ctx(OTRO), 'invitaciones', TOKEN)))
  await assertSucceeds(canjear(OTRO))
  await assertSucceeds(getDoc(doc(ctx(OTRO), 'prompts', 'existente')))
  // segundo uso del mismo link: rechazado
  await assertFails(canjear({ uid: 'u-4', email: 'cuarto@gmail.com' }))
})

test('invitaciones: no se puede crear la fila de miembro sin quemar el link', async () => {
  await setDoc(doc(ctx(ADMIN), 'invitaciones', TOKEN), invitacion())
  await assertFails(setDoc(doc(ctx(OTRO), 'miembros', OTRO.email), { rol: 'miembro', nombre: 'X', invitadoPor: 'link', creadoEn: serverTimestamp(), invitacion: TOKEN }))
})

test('invitaciones: un link vencido no sirve', async () => {
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'invitaciones', TOKEN), { ...invitacion(), creadoEn: new Date(), expira: Timestamp.fromMillis(Date.now() - 1000) })
  })
  await assertFails(canjear(OTRO))
})

// ---------- Categorías ----------
test('categorías: solo admin crea; no se pisan las fijas; prompts aceptan categorías creadas', async () => {
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'categorias', 'audio'), { nombre: 'Audio', color: 1, orden: 0 }))
  await assertFails(setDoc(doc(ctx(ADMIN), 'categorias', 'imagen'), { nombre: 'Otra', color: 1, orden: 0 }))
  await assertFails(setDoc(doc(ctx(ADMIN), 'categorias', 'audio'), { nombre: 'Audio', color: 9, orden: 0 }))
  await assertFails(setDoc(doc(ctx(MIEMBRO), 'prompts', 'p-audio'), prompt(MIEMBRO, { categoria: 'audio' })))
  await assertSucceeds(setDoc(doc(ctx(ADMIN), 'categorias', 'audio'), { nombre: 'Audio', color: 1, orden: 0 }))
  await assertSucceeds(setDoc(doc(ctx(MIEMBRO), 'prompts', 'p-audio'), prompt(MIEMBRO, { categoria: 'audio' })))
})
