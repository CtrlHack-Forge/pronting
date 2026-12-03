import type { CSSProperties, PointerEvent } from 'react'

/** Retraso escalonado de entrada para la tarjeta i (tope en 8 para que la grilla nunca tarde más de ~0,6 s). */
export const escalon = (i: number) => ({ '--i': Math.min(i, 8) }) as CSSProperties

/**
 * Pone --mx/--my en la tarjeta bajo el cursor para el foco de luz (ver .tarjeta::before).
 * Un solo listener en la grilla; solo actúa con mouse, nunca con touch.
 */
export function seguirCursor(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return
  const t = (e.target as HTMLElement).closest<HTMLElement>('.tarjeta')
  if (!t) return
  const r = t.getBoundingClientRect()
  t.style.setProperty('--mx', `${e.clientX - r.left}px`)
  t.style.setProperty('--my', `${e.clientY - r.top}px`)
}
