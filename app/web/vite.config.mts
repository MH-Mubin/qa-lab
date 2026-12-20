import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Built into app/dist/public, which the API serves. `npm run dev` style use: proxy /api to the running container.
export default defineConfig({
  plugins: [react()],
  build: { outDir: '../dist/public', emptyOutDir: true },
  server: { proxy: { '/api': 'http://localhost:8080', '/ws': { target: 'ws://localhost:8080', ws: true } } },
})
