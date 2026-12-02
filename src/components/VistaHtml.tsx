export function VistaHtml({ html }: { html: string }) {
  if (!html.trim()) return null
  return <div className="vista-html"><h3>Ejemplo visual en HTML</h3><iframe title="Ejemplo visual en HTML" sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={html} /></div>
}
