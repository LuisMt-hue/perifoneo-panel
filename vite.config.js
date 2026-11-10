import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const DEFAULT_DEV_TRACCAR_URL = 'http://localhost:8082'
  const rawTarget = env.VITE_TRACCAR_URL || DEFAULT_DEV_TRACCAR_URL
  const traccarTarget = rawTarget.replace(/\/+$/, '')

  return {
    plugins: [react()],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    server: {
      proxy: {
        '/api/socket': {
          target: traccarTarget,
          ws: true,
          changeOrigin: true,
          secure: false,
        },
        // Backend de reportes (Bun, server/index.ts)
        '/api/reportes': {
          target: env.VITE_REPORTES_URL || 'http://localhost:3000',
          changeOrigin: true,
        },
        '/api': {
          target: traccarTarget,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})