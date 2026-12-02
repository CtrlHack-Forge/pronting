export function VistaHtml({ html }: { html: string }) {
  if (!html.trim()) return null
  return <section className="panel vista-html"><h2>Ejemplo visual</h2><iframe title="Ejemplo visual en HTML" sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={html} /></section>
}
