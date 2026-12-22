import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const DEFAULT_DEV_TRACCAR_URL = 'http://localhost:8082'
  const rawTarget = env.VITE_TRACCAR_URL || DEFAULT_DEV_TRACCAR_URL
  const traccarTarget = rawTarget.replace(/\/+$/, '')
  const reportesTarget = env.VITE_REPORTES_URL || 'http://localhost:3000'

  const proxy = env.VITE_MODO_LOCAL
    ? {
        // Modo local: todo /api (incluido el WebSocket) lo atiende el servidor Bun desde la base de datos
        '/api': { target: reportesTarget, changeOrigin: true, ws: true },
      }
    : {
        '/api/socket': {
          target: traccarTarget,
          ws: true,
          changeOrigin: true,
          secure: false,
        },
        // Backend de reportes (Bun, server/index.ts)
        '/api/reportes': {
          target: reportesTarget,
          changeOrigin: true,
        },
        '/api': {
          target: traccarTarget,
          changeOrigin: true,
          secure: false,
        },
      }

  return {
    plugins: [react()],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    server: { proxy },
  }
})
