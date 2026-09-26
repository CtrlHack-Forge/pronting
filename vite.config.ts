import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { buildIndex } from './tools/build-index.ts'

/** Regenera src/data/prompts.json al arrancar y cada vez que cambia algo en prompts/. */
function promptsIndex(): Plugin {
  const correr = () => {
    const { ok, total, errores } = buildIndex()
    if (ok) console.log(`[pronting] ${total} prompts indexados`)
    else console.error(`[pronting] ${errores.length} error(es):\n  • ${errores.join('\n  • ')}`)
  }
  return {
    name: 'pronting-index',
    apply: 'serve',
    buildStart: correr,
    configureServer(server) {
      const dir = fileURLToPath(new URL('./prompts', import.meta.url))
      server.watcher.add(dir)
      server.watcher.on('all', (_evento, archivo) => {
        if (archivo.startsWith(dir)) correr()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), promptsIndex()],
})
