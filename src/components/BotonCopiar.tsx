import { useState } from 'react'

export function BotonCopiar({ texto, etiqueta = 'Copiar', principal = false }: { texto: string; etiqueta?: string; principal?: boolean }) {
  const [estado, setEstado] = useState<'idle' | 'ok' | 'error'>('idle')

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setEstado('ok')
    } catch {
      // Fallback para http en red local (clipboard API exige contexto seguro)
      const ta = document.createElement('textarea')
      ta.value = texto
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      setEstado(document.execCommand('copy') ? 'ok' : 'error')
      ta.remove()
    }
    setTimeout(() => setEstado('idle'), 1600)
  }

  return (
    <button type="button" className={`${principal ? 'btn btn-principal' : 'btn'}${estado === 'ok' ? ' copiado' : ''}`} onClick={copiar} aria-live="polite">
      {estado === 'ok' ? <><span className="check" aria-hidden="true">✓</span> Copiado</> : estado === 'error' ? 'No se pudo copiar' : etiqueta}
    </button>
  )
}
