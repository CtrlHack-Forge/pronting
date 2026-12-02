import { useEffect, useState } from 'react'
import type { TipoKit } from '../../schema/constantes.ts'

/**
 * Router mínimo por hash, sin dependencias.
 *  #/                 catálogo de prompts
 *  #/p/<id>           detalle de prompt      #/p/<id>/editar   editor
 *  #/nuevo            prompt nuevo
 *  #/skills           catálogo de skills     #/plugins         catálogo de plugins
 *  #/k/<id>           ficha de skill/plugin  #/k/<id>/editar   editor
 *  #/nuevo/skill      skill nueva            #/nuevo/plugin    plugin nuevo
 *  #/miembros         equipo y ajustes
 *  #/invitacion/<t>   aceptar un link de invitación
 */
export type Ruta =
  | { vista: 'catalogo' }
  | { vista: 'detalle'; id: string }
  | { vista: 'editar'; id: string }
  | { vista: 'nuevo' }
  | { vista: 'kits'; tipo: TipoKit }
  | { vista: 'kit'; id: string }
  | { vista: 'editar-kit'; id: string }
  | { vista: 'nuevo-kit'; tipo: TipoKit }
  | { vista: 'miembros' }
  | { vista: 'invitacion'; token: string }

function parsear(hash: string): Ruta {
  const inv = hash.match(/^#\/invitacion\/([0-9a-f]{24,64})/)
  if (inv) return { vista: 'invitacion', token: inv[1] }
  let m = hash.match(/^#\/p\/([a-z0-9-]+)\/editar/)
  if (m) return { vista: 'editar', id: m[1] }
  m = hash.match(/^#\/p\/([a-z0-9-]+)/)
  if (m) return { vista: 'detalle', id: m[1] }
  m = hash.match(/^#\/k\/([a-z0-9-]+)\/editar/)
  if (m) return { vista: 'editar-kit', id: m[1] }
  m = hash.match(/^#\/k\/([a-z0-9-]+)/)
  if (m) return { vista: 'kit', id: m[1] }
  m = hash.match(/^#\/nuevo\/(skill|plugin)/)
  if (m) return { vista: 'nuevo-kit', tipo: m[1] as TipoKit }
  if (hash.startsWith('#/nuevo')) return { vista: 'nuevo' }
  if (hash.startsWith('#/skills')) return { vista: 'kits', tipo: 'skill' }
  if (hash.startsWith('#/plugins')) return { vista: 'kits', tipo: 'plugin' }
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
  kits: (tipo: TipoKit) => (location.hash = tipo === 'skill' ? '#/skills' : '#/plugins'),
  kit: (id: string) => (location.hash = `#/k/${id}`),
  editarKit: (id: string) => (location.hash = `#/k/${id}/editar`),
  nuevoKit: (tipo: TipoKit) => (location.hash = `#/nuevo/${tipo}`),
  miembros: () => (location.hash = '#/miembros'),
}
