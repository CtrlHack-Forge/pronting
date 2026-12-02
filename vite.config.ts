import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * En desarrollo, /api y /media van a las funciones de Cloudflare que levanta
 * `npm run dev:api` (wrangler pages dev, puerto 8788).
 */
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Firebase en su propio archivo: cambia poco, el navegador lo guarda en caché entre deploys.
        advancedChunks: { groups: [{ name: 'firebase', test: /node_modules[\\/](@firebase|firebase)/ }] },
      },
    },
  },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8788',
      '/media': 'http://127.0.0.1:8788',
    },
  },
})
