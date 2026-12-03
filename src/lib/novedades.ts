import { useEffect, useMemo, useRef, useState } from 'react'
import type { Kit, Prompt } from '../../schema/prompt.schema.ts'

/**
 * Novedades: prompts, skills y plugins que OTROS crearon o actualizaron desde tu última visita.
 * Sale de las mismas escuchas en vivo del catálogo (no lee nada extra de Firestore).
 * "Visto hasta" se guarda en este navegador (localStorage), por usuario.
 */
export interface Novedad {
  clave: string
  tipo: 'nuevo' | 'actualizado'
  /** Prompt, Skill o Plugin */
  que: string
  titulo: string
  autor: string
  fecha: Date
  href: string
}

/** Solo se muestran novedades de los últimos 30 días, como máximo 30. */
// Sin importar datos.ts: así el cálculo se prueba sin cargar Firebase.
const QUE_KIT = { skill: 'Skill', plugin: 'Plugin' } as const
const VENTANA_MS = 30 * 24 * 60 * 60 * 1000
const MAXIMO = 30

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave)
  } catch {
    return null
  }
}
function escribir(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor)
  } catch {
    /* modo privado o sin almacenamiento: se pierde al recargar, no pasa nada */
  }
}

function aNovedad(
  x: { id: string; version: number; creadoEn: Date; actualizadoEn: Date; creadoPor: { uid: string; nombre: string }; actualizadoPor: { uid: string; nombre: string } },
  que: string,
  titulo: string,
  href: string,
  yo: string,
): Novedad | null {
  // Una edición posterior a la creación cuenta como "actualizado"; si nunca se editó, "nuevo".
  const editado = x.version > 1
  const autor = editado ? x.actualizadoPor : x.creadoPor
  if (autor.uid === yo) return null
  return {
    clave: `${href}@${x.version}`,
    tipo: editado ? 'actualizado' : 'nuevo',
    que,
    titulo,
    autor: autor.nombre || 'Alguien',
    fecha: editado ? x.actualizadoEn : x.creadoEn,
    href,
  }
}

export function calcularNovedades(prompts: Prompt[], kits: Kit[], yo: string, ahora = Date.now()): Novedad[] {
  const desde = ahora - VENTANA_MS
  const todas = [
    ...prompts.map((p) => aNovedad(p, 'Prompt', p.titulo, `#/p/${p.id}`, yo)),
    ...kits.map((k) => aNovedad(k, QUE_KIT[k.tipo], k.nombre, `#/k/${k.id}`, yo)),
  ]
  return todas
    .filter((n): n is Novedad => n !== null && n.fecha.getTime() >= desde)
    .sort((a, b) => b.fecha.getTime() - a.fecha.getTime())
    .slice(0, MAXIMO)
}

export type PermisoAviso = 'no-soportado' | NotificationPermission

const soportaAvisos = () => typeof window !== 'undefined' && 'Notification' in window

export function useNovedades(prompts: Prompt[], kits: Kit[], listo: boolean, uid: string) {
  const claveVisto = `pronting:novedades-visto:${uid}`
  const claveAvisos = `pronting:avisos-escritorio:${uid}`

  // Primera vez en este navegador: se muestran las de la última semana.
  const [vistoHasta, setVistoHasta] = useState<number>(() => Number(leer(claveVisto)) || Date.now() - 7 * 24 * 60 * 60 * 1000)
  const [permiso, setPermiso] = useState<PermisoAviso>(() => (soportaAvisos() ? Notification.permission : 'no-soportado'))
  const [avisos, setAvisos] = useState(() => leer(claveAvisos) === '1')

  const lista = useMemo(() => (listo ? calcularNovedades(prompts, kits, uid) : []), [prompts, kits, listo, uid])
  const sinVer = lista.filter((n) => n.fecha.getTime() > vistoHasta).length

  const marcarVistas = () => {
    const ahora = Date.now()
    setVistoHasta(ahora)
    escribir(claveVisto, String(ahora))
  }

  const activarAvisos = async () => {
    if (!soportaAvisos()) return
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
    setPermiso(p)
    const si = p === 'granted'
    setAvisos(si)
    escribir(claveAvisos, si ? '1' : '0')
  }
  const desactivarAvisos = () => {
    setAvisos(false)
    escribir(claveAvisos, '0')
  }

  // Aviso del sistema por cada novedad que llega mientras la app está abierta.
  // La primera carga solo registra lo que ya existía: no dispara una ráfaga de avisos viejos.
  const conocidas = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!listo) return
    if (conocidas.current === null) {
      conocidas.current = new Set(lista.map((n) => n.clave))
      return
    }
    const nuevas = lista.filter((n) => !conocidas.current!.has(n.clave))
    for (const n of nuevas) conocidas.current.add(n.clave)
    if (!avisos || !soportaAvisos() || Notification.permission !== 'granted') return
    for (const n of nuevas.slice(0, 3)) {
      const aviso = new Notification(`${n.que} ${n.tipo === 'nuevo' ? 'nuevo' : 'actualizado'}: ${n.titulo}`, {
        body: `${n.tipo === 'nuevo' ? 'Lo subió' : 'Lo actualizó'} ${n.autor} en Pronting`,
        tag: n.clave,
      })
      aviso.onclick = () => {
        window.focus()
        location.hash = n.href.slice(1)
        aviso.close()
      }
    }
  }, [lista, listo, avisos])

  return { lista, sinVer, vistoHasta, marcarVistas, permiso, avisos, activarAvisos, desactivarAvisos }
}
