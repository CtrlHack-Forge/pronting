import { useEffect, useRef } from 'react'

/**
 * Para menús hechos con <details>: se cierran al tocar fuera, con Escape (devolviendo el foco
 * al <summary>) y al cambiar de página. Devuelve la ref para el <details> y una función para cerrarlo.
 */
export function useDesplegable() {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const cerrar = () => {
      if (ref.current) ref.current.open = false
    }
    const fuera = (e: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) cerrar()
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ref.current?.open) {
        cerrar()
        ref.current.querySelector('summary')?.focus()
      }
    }
    document.addEventListener('click', fuera)
    document.addEventListener('keydown', escape)
    window.addEventListener('hashchange', cerrar)
    return () => {
      document.removeEventListener('click', fuera)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('hashchange', cerrar)
    }
  }, [])
  const cerrar = () => {
    if (ref.current) ref.current.open = false
  }
  return { ref, cerrar }
}
