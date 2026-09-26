import { useEffect, useState } from 'react'

/** Router mínimo por hash: "#/" = catálogo, "#/p/<id>" = detalle. Sin dependencias. */
export type Ruta = { vista: 'catalogo' } | { vista: 'detalle'; id: string }

function parsear(hash: string): Ruta {
  const m = hash.match(/^#\/p\/([a-z0-9-]+)/)
  return m ? { vista: 'detalle', id: m[1] } : { vista: 'catalogo' }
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
}
