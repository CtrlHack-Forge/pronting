import { lazy, Suspense } from 'react'

// marked (~40 kB) solo se descarga cuando alguien abre la vista de documento.
const Markdown = lazy(() => import('./Markdown.tsx').then((m) => ({ default: m.Markdown })))

export function MarkdownDiferido(props: { texto: string; indice?: boolean }) {
  return (
    <Suspense fallback={<div className="documento-cargando" role="status"><span className="visually-hidden">Cargando documento…</span><i /><i /><i /></div>}>
      <Markdown {...props} />
    </Suspense>
  )
}
