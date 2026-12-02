/**
 * Acceso a Firestore. Toda lectura/escritura de la app pasa por aquí.
 *
 * prompts/{id}                  → Prompt
 * kits/{id}                     → Kit (skill o plugin)
 * {prompts|kits}/{id}/recursos  → Recurso (imágenes, videos, links, adjuntos)
 * {prompts|kits}/{id}/versiones → copia antes de cada edición
 * miembros/{email}              → Miembro
 */
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  getDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import type { Autor, CategoriaDoc, Invitacion, Kit, KitDatos, Miembro, Prompt, PromptDatos, Recurso, Rol } from '../../schema/prompt.schema.ts'
import { CATEGORIAS, ID_RE } from '../../schema/constantes.ts'
import { db } from './firebase.ts'

export type Coleccion = 'prompts' | 'kits'

const fecha = (v: unknown): Date => (v instanceof Timestamp ? v.toDate() : new Date())
const sinAutor: Autor = { uid: '', nombre: '' }

function meta(d: DocumentData) {
  return {
    version: d.version ?? 1,
    portada: d.portada ?? null,
    creadoPor: d.creadoPor ?? sinAutor,
    actualizadoPor: d.actualizadoPor ?? sinAutor,
    creadoEn: fecha(d.creadoEn),
    actualizadoEn: fecha(d.actualizadoEn),
  }
}

function aPrompt(id: string, d: DocumentData): Prompt {
  return {
    id,
    titulo: d.titulo ?? '',
    descripcion: d.descripcion ?? '',
    categoria: d.categoria,
    tags: d.tags ?? [],
    herramientas: d.herramientas ?? [],
    estado: d.estado ?? 'borrador',
    variables: d.variables ?? [],
    partes: d.partes ?? [],
    notas: d.notas ?? '',
    requiere: d.requiere ?? [],
    vista: d.vista === 'codigo' ? 'codigo' : 'texto',
    vistaHtml: d.vistaHtml ?? '',
    ...meta(d),
  }
}

function aKit(id: string, d: DocumentData): Kit {
  return {
    id,
    tipo: d.tipo === 'plugin' ? 'plugin' : 'skill',
    origen: d.origen === 'tercero' ? 'tercero' : 'propio',
    nombre: d.nombre ?? '',
    descripcion: d.descripcion ?? '',
    plataformas: d.plataformas ?? [],
    tags: d.tags ?? [],
    estado: d.estado ?? 'borrador',
    paraQue: d.paraQue ?? '',
    comoFunciona: d.comoFunciona ?? '',
    comoSeUsa: d.comoSeUsa ?? '',
    instalacion: d.instalacion ?? '',
    enlace: d.enlace ?? '',
    contenido: d.contenido ?? '',
    vistaHtml: d.vistaHtml ?? '',
    ...meta(d),
  }
}

function aRecurso(id: string, d: DocumentData): Recurso {
  return {
    id,
    tipo: d.tipo,
    url: d.url,
    key: d.key ?? null,
    thumb: d.thumb ?? null,
    titulo: d.titulo ?? '',
    autor: d.autor ?? null,
    proveedor: d.proveedor ?? 'web',
    embed: d.embed ?? null,
    nota: d.nota ?? '',
    tamano: typeof d.tamano === 'number' ? d.tamano : null,
    creadoPor: d.creadoPor,
    creadoEn: fecha(d.creadoEn),
  }
}

type Cortar = () => void
type AlError = (e: Error) => void

export function slug(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/g, '') || 'item'
  )
}

export class ConflictoVersion extends Error {
  constructor() {
    super('Alguien guardó cambios mientras editabas. Recarga para ver su versión antes de guardar.')
  }
}

// ---------------- Genéricos (prompts y kits) ----------------

function escucharColeccion<T>(col: Coleccion, mapear: (id: string, d: DocumentData) => T, cb: (x: T[]) => void, alError?: AlError): Cortar {
  const q = query(collection(db, col), orderBy('actualizadoEn', 'desc'))
  return onSnapshot(q, (s) => cb(s.docs.map((d) => mapear(d.id, d.data()))), alError)
}

/** Crea un documento con id = slug(base); si existe, prueba base-2, base-3… */
async function crear(col: Coleccion, base: string, datos: object, autor: Autor): Promise<string> {
  const raiz = slug(base)
  return runTransaction(db, async (tx) => {
    for (let n = 1; n <= 50; n++) {
      const id = n === 1 ? raiz : `${raiz}-${n}`
      if (!ID_RE.test(id)) continue
      const ref = doc(db, col, id)
      if ((await tx.get(ref)).exists()) continue
      tx.set(ref, {
        ...datos,
        version: 1,
        portada: null,
        creadoPor: autor,
        actualizadoPor: autor,
        creadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp(),
      })
      return id
    }
    throw new Error('No se pudo generar un id libre para este nombre')
  })
}

/**
 * Guarda cambios. Antes copia la versión anterior a /versiones.
 * Si la versión en la base ya no es la que abriste, falla con ConflictoVersion (no pisa cambios ajenos).
 */
export async function guardar(col: Coleccion, id: string, versionAbierta: number, cambios: object, autor: Autor) {
  const ref = doc(db, col, id)
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Error('Ya no existe')
    const actual = snap.data()
    if ((actual.version ?? 1) !== versionAbierta) throw new ConflictoVersion()
    tx.set(doc(collection(ref, 'versiones')), { ...actual, guardadoEn: serverTimestamp(), reemplazadoPor: autor })
    tx.set(ref, { ...actual, ...cambios, version: versionAbierta + 1, actualizadoPor: autor, actualizadoEn: serverTimestamp() })
  })
}

// ---------------- Prompts ----------------

export const escucharPrompts = (cb: (p: Prompt[]) => void, alError?: AlError) => escucharColeccion('prompts', aPrompt, cb, alError)
export const crearPrompt = (datos: PromptDatos, autor: Autor) => crear('prompts', datos.titulo, datos, autor)
export const guardarPrompt = (id: string, v: number, cambios: Partial<PromptDatos> & { portada?: string | null }, autor: Autor) =>
  guardar('prompts', id, v, cambios, autor)
export const eliminarPrompt = (id: string) => deleteDoc(doc(db, 'prompts', id))

// ---------------- Skills y plugins ----------------

export const escucharKits = (cb: (k: Kit[]) => void, alError?: AlError) => escucharColeccion('kits', aKit, cb, alError)
export const crearKit = (datos: KitDatos, autor: Autor) => crear('kits', datos.nombre, datos, autor)
export const guardarKit = (id: string, v: number, cambios: Partial<KitDatos> & { portada?: string | null }, autor: Autor) =>
  guardar('kits', id, v, cambios, autor)
export const eliminarKit = (id: string) => deleteDoc(doc(db, 'kits', id))

// ---------------- Recursos ----------------

export function escucharRecursos(col: Coleccion, id: string, cb: (r: Recurso[]) => void, alError?: AlError): Cortar {
  const q = query(collection(db, col, id, 'recursos'), orderBy('creadoEn', 'desc'))
  return onSnapshot(q, (s) => cb(s.docs.map((d) => aRecurso(d.id, d.data()))), alError)
}

export type NuevoRecurso = Omit<Recurso, 'id' | 'creadoPor' | 'creadoEn'>

export async function crearRecurso(col: Coleccion, id: string, r: NuevoRecurso, autor: Autor) {
  await addDoc(collection(db, col, id, 'recursos'), { ...r, creadoPor: autor, creadoEn: serverTimestamp() })
}

export const editarRecurso = (col: Coleccion, id: string, rid: string, cambios: { titulo?: string; nota?: string }) =>
  updateDoc(doc(db, col, id, 'recursos', rid), cambios)

export const eliminarRecurso = (col: Coleccion, id: string, rid: string) => deleteDoc(doc(db, col, id, 'recursos', rid))

// ---------------- Miembros ----------------

export function escucharMiembros(cb: (m: Miembro[]) => void, alError?: AlError): Cortar {
  return onSnapshot(
    collection(db, 'miembros'),
    (s) =>
      cb(
        s.docs
          .map((d) => ({
            email: d.id,
            rol: (d.data().rol === 'admin' ? 'admin' : 'miembro') as Rol,
            nombre: d.data().nombre ?? '',
            invitadoPor: d.data().invitadoPor ?? '',
            creadoEn: fecha(d.data().creadoEn),
          }))
          .sort((a, b) => a.email.localeCompare(b.email)),
      ),
    alError,
  )
}

export async function invitarMiembro(email: string, nombre: string, rol: Rol, invitadoPor: string) {
  const id = email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) throw new Error('Correo inválido')
  await setDoc(doc(db, 'miembros', id), { rol, nombre: nombre.trim(), invitadoPor, creadoEn: serverTimestamp() })
}

export const cambiarRol = (email: string, rol: Rol) => updateDoc(doc(db, 'miembros', email), { rol })
export const quitarMiembro = (email: string) => deleteDoc(doc(db, 'miembros', email))

// ---------------- Categorías ----------------

export function escucharCategorias(cb: (c: CategoriaDoc[]) => void, alError?: AlError): Cortar {
  return onSnapshot(
    collection(db, 'categorias'),
    (s) =>
      cb(
        s.docs
          .map((d) => ({ id: d.id, nombre: d.data().nombre ?? d.id, color: Number(d.data().color ?? 0), orden: Number(d.data().orden ?? 0) }))
          .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre)),
      ),
    alError,
  )
}

export async function crearCategoria(nombre: string, color: number, orden: number): Promise<string> {
  const base = slug(nombre)
  return runTransaction(db, async (tx) => {
    for (let n = 1; n <= 20; n++) {
      const id = n === 1 ? base : `${base}-${n}`
      if ((CATEGORIAS as readonly string[]).includes(id)) continue
      const ref = doc(db, 'categorias', id)
      if ((await tx.get(ref)).exists()) continue
      tx.set(ref, { nombre: nombre.trim(), color, orden })
      return id
    }
    throw new Error('No se pudo generar un id libre para esta categoría')
  })
}

export const editarCategoria = (id: string, cambios: { nombre?: string; color?: number; orden?: number }) => updateDoc(doc(db, 'categorias', id), cambios)
export const eliminarCategoria = (id: string) => deleteDoc(doc(db, 'categorias', id))

// ---------------- Invitaciones (links de un solo uso) ----------------

function aInvitacion(token: string, d: DocumentData): Invitacion {
  return {
    token,
    rol: d.rol === 'admin' ? 'admin' : 'miembro',
    nota: d.nota ?? '',
    creadoPor: d.creadoPor ?? sinAutor,
    creadoEn: fecha(d.creadoEn),
    expira: d.expira instanceof Timestamp ? d.expira.toDate() : new Date(0),
    usada: Boolean(d.usada),
    usadaPor: d.usadaPor ?? null,
    usadaEn: d.usadaEn instanceof Timestamp ? d.usadaEn.toDate() : null,
  }
}

/** 32 caracteres aleatorios (128 bits): imposible de adivinar. */
function tokenNuevo(): string {
  const b = crypto.getRandomValues(new Uint8Array(16))
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
}

export async function crearInvitacion(rol: Rol, dias: number, nota: string, autor: Autor): Promise<string> {
  const token = tokenNuevo()
  await setDoc(doc(db, 'invitaciones', token), {
    rol,
    nota: nota.trim().slice(0, 120),
    creadoPor: autor,
    creadoEn: serverTimestamp(),
    expira: Timestamp.fromMillis(Date.now() + dias * 24 * 60 * 60 * 1000),
    usada: false,
    usadaPor: null,
    usadaEn: null,
  })
  return token
}

export function escucharInvitaciones(cb: (i: Invitacion[]) => void, alError?: AlError): Cortar {
  const q = query(collection(db, 'invitaciones'), orderBy('creadoEn', 'desc'))
  return onSnapshot(q, (s) => cb(s.docs.map((d) => aInvitacion(d.id, d.data()))), alError)
}

export async function leerInvitacion(token: string): Promise<Invitacion | null> {
  const s = await getDoc(doc(db, 'invitaciones', token))
  return s.exists() ? aInvitacion(s.id, s.data()) : null
}

export const revocarInvitacion = (token: string) => deleteDoc(doc(db, 'invitaciones', token))

/** Canjea el link: crea tu fila de miembro y quema la invitación en una sola escritura atómica. */
export async function aceptarInvitacion(inv: Invitacion, email: string, nombre: string) {
  const correo = email.toLowerCase()
  const lote = writeBatch(db)
  lote.set(doc(db, 'miembros', correo), {
    rol: inv.rol,
    nombre: nombre.trim().slice(0, 120),
    invitadoPor: `link de ${inv.creadoPor.nombre}`,
    creadoEn: serverTimestamp(),
    invitacion: inv.token,
  })
  lote.update(doc(db, 'invitaciones', inv.token), { usada: true, usadaPor: correo, usadaEn: serverTimestamp() })
  await lote.commit()
}
