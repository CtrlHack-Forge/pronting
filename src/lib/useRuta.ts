import { useEffect, useState } from 'react'

/**
 * Router mínimo por hash, sin dependencias.
 *  #/               catálogo
 *  #/p/<id>         detalle
 *  #/p/<id>/editar  editor
 *  #/nuevo          editor vacío
 *  #/miembros       administración de miembros
 */
export type Ruta =
  | { vista: 'catalogo' }
  | { vista: 'detalle'; id: string }
  | { vista: 'editar'; id: string }
  | { vista: 'nuevo' }
  | { vista: 'miembros' }

function parsear(hash: string): Ruta {
  let m = hash.match(/^#\/p\/([a-z0-9-]+)\/editar/)
  if (m) return { vista: 'editar', id: m[1] }
  m = hash.match(/^#\/p\/([a-z0-9-]+)/)
  if (m) return { vista: 'detalle', id: m[1] }
  if (hash.startsWith('#/nuevo')) return { vista: 'nuevo' }
  if (hash.startsWith('#/miembros')) return { vista: 'miembros' }
  return { vista: 'catalogo' }
}

export function useRuta(): Ruta {
  const [ruta, setRuta] = useState<Ruta>(() => parsear(location.hash))
  useEffect(() => {
    const alCambiar = () => {
      setRuta(parsear(location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])
  return ruta
}

export const irA = {
  catalogo: () => (location.hash = '#/'),
  detalle: (id: string) => (location.hash = `#/p/${id}`),
  editar: (id: string) => (location.hash = `#/p/${id}/editar`),
  nuevo: () => (location.hash = '#/nuevo'),
  miembros: () => (location.hash = '#/miembros'),
}
