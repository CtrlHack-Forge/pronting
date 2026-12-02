import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import type { Autor, Rol } from '../../schema/prompt.schema.ts'
import { auth, db } from './firebase.ts'

export type EstadoSesion =
  | { tipo: 'cargando' }
  | { tipo: 'fuera' }
  | { tipo: 'sin-acceso'; usuario: User }
  | { tipo: 'dentro'; usuario: User; rol: Rol; nombre: string }

const SesionCtx = createContext<EstadoSesion>({ tipo: 'cargando' })

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoSesion>({ tipo: 'cargando' })

  useEffect(() => {
    let cortarMiembro: (() => void) | undefined
    const cortarAuth = onAuthStateChanged(auth, (usuario) => {
      cortarMiembro?.()
      if (!usuario) return setEstado({ tipo: 'fuera' })
      const email = (usuario.email ?? '').toLowerCase()
      if (!email || !usuario.emailVerified) return setEstado({ tipo: 'sin-acceso', usuario })
      // Escucha en vivo: si un admin te quita o te cambia el rol, se refleja al momento.
      cortarMiembro = onSnapshot(
        doc(db, 'miembros', email),
        // Con metadata: así sabemos si la fila ya está confirmada por el servidor.
        { includeMetadataChanges: true },
        (snap) => {
          // Recién canjeada una invitación, la fila existe solo en local hasta que el servidor la confirma.
          // Si entráramos ya, Firestore rechazaría las lecturas del catálogo (todavía no somos miembro allá).
          if (snap.metadata.hasPendingWrites) return
          if (!snap.exists()) return setEstado({ tipo: 'sin-acceso', usuario })
          const d = snap.data()
          setEstado({ tipo: 'dentro', usuario, rol: d.rol === 'admin' ? 'admin' : 'miembro', nombre: d.nombre || usuario.displayName || email })
        },
        () => setEstado({ tipo: 'sin-acceso', usuario }),
      )
    })
    return () => {
      cortarAuth()
      cortarMiembro?.()
    }
  }, [])

  return <SesionCtx.Provider value={estado}>{children}</SesionCtx.Provider>
}

export const useSesion = () => useContext(SesionCtx)

/** Para usar dentro de vistas protegidas (estado 'dentro'). */
export function useMiembro() {
  const s = useSesion()
  if (s.tipo !== 'dentro') throw new Error('useMiembro fuera de una sesión de miembro')
  const autor: Autor = { uid: s.usuario.uid, nombre: s.nombre }
  return { ...s, autor, esAdmin: s.rol === 'admin' }
}

export async function entrarConGoogle() {
  const proveedor = new GoogleAuthProvider()
  proveedor.setCustomParameters({ prompt: 'select_account' })
  await signInWithPopup(auth, proveedor)
}

export const salir = () => signOut(auth)
