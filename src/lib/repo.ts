/**
 * Acceso a Firestore. Toda lectura/escritura de la app pasa por aquí.
 *
 * prompts/{id}                 → Prompt
 * prompts/{id}/recursos/{rid}  → Recurso (imágenes, videos, links)
 * prompts/{id}/versiones/{vid} → copia del prompt antes de cada edición
 * miembros/{email}             → Miembro
 */
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  addDoc,
  updateDoc,
  Timestamp,
  type DocumentData,
} from 'firebase/firestore'
import type { Autor, Miembro, Prompt, PromptDatos, Recurso, Rol } from '../../schema/prompt.schema.ts'
import { ID_RE } from '../../schema/constantes.ts'
import { db } from './firebase.ts'

const fecha = (v: unknown): Date => (v instanceof Timestamp ? v.toDate() : new Date())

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
    version: d.version ?? 1,
    portada: d.portada ?? null,
    creadoPor: d.creadoPor ?? { uid: '', nombre: '' },
    actualizadoPor: d.actualizadoPor ?? { uid: '', nombre: '' },
    creadoEn: fecha(d.creadoEn),
    actualizadoEn: fecha(d.actualizadoEn),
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
    creadoPor: d.creadoPor,
    creadoEn: fecha(d.creadoEn),
  }
}

type Cortar = () => void
type AlError = (e: Error) => void

// ---------------- Prompts ----------------

export function escucharPrompts(cb: (p: Prompt[]) => void, alError?: AlError): Cortar {
  const q = query(collection(db, 'prompts'), orderBy('actualizadoEn', 'desc'))
  return onSnapshot(q, (s) => cb(s.docs.map((d) => aPrompt(d.id, d.data()))), alError)
}

export function escucharPrompt(id: string, cb: (p: Prompt | null) => void, alError?: AlError): Cortar {
  return onSnapshot(doc(db, 'prompts', id), (s) => cb(s.exists() ? aPrompt(s.id, s.data()) : null), alError)
}

export function slug(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/g, '') || 'prompt'
  )
}

/** Crea un prompt nuevo. Devuelve el id (slug del título; si ya existe, agrega -2, -3…). */
export async function crearPrompt(datos: PromptDatos, autor: Autor): Promise<string> {
  const base = slug(datos.titulo)
  return runTransaction(db, async (tx) => {
    for (let n = 1; n <= 50; n++) {
      const id = n === 1 ? base : `${base}-${n}`
      if (!ID_RE.test(id)) continue
      const ref = doc(db, 'prompts', id)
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
    throw new Error('No se pudo generar un id libre para este título')
  })
}

export class ConflictoVersion extends Error {
  constructor() {
    super('Alguien guardó cambios en este prompt mientras lo editabas. Recarga para ver su versión antes de guardar.')
  }
}

/**
 * Guarda cambios. Antes copia la versión anterior a /versiones.
 * Si la versión en la base ya no es la que abriste, falla con ConflictoVersion (no pisa cambios ajenos).
 */
export async function guardarPrompt(id: string, versionAbierta: number, cambios: Partial<PromptDatos> & { portada?: string | null }, autor: Autor) {
  const ref = doc(db, 'prompts', id)
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Error('El prompt ya no existe')
    const actual = snap.data()
    if ((actual.version ?? 1) !== versionAbierta) throw new ConflictoVersion()
    tx.set(doc(collection(ref, 'versiones')), { ...actual, guardadoEn: serverTimestamp(), reemplazadoPor: autor })
    tx.set(ref, {
      ...actual,
      ...cambios,
      version: versionAbierta + 1,
      actualizadoPor: autor,
      actualizadoEn: serverTimestamp(),
    })
  })
}

export const eliminarPrompt = (id: string) => deleteDoc(doc(db, 'prompts', id))

// ---------------- Recursos ----------------

export function escucharRecursos(promptId: string, cb: (r: Recurso[]) => void, alError?: AlError): Cortar {
  const q = query(collection(db, 'prompts', promptId, 'recursos'), orderBy('creadoEn', 'desc'))
  return onSnapshot(q, (s) => cb(s.docs.map((d) => aRecurso(d.id, d.data()))), alError)
}

export type NuevoRecurso = Omit<Recurso, 'id' | 'creadoPor' | 'creadoEn'>

export async function crearRecurso(promptId: string, r: NuevoRecurso, autor: Autor) {
  await addDoc(collection(db, 'prompts', promptId, 'recursos'), { ...r, creadoPor: autor, creadoEn: serverTimestamp() })
}

export const editarRecurso = (promptId: string, rid: string, cambios: { titulo?: string; nota?: string }) =>
  updateDoc(doc(db, 'prompts', promptId, 'recursos', rid), cambios)

export const eliminarRecurso = (promptId: string, rid: string) => deleteDoc(doc(db, 'prompts', promptId, 'recursos', rid))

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
