import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

const DEV_CONNECT = "; connect-src 'self' ws://localhost:*"

/** No build, a CSP fica só com 'self': o websocket é do recarregamento do modo dev. */
function productionCsp(): Plugin {
  return {
    name: 'pomodoro-production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      if (!html.includes(DEV_CONNECT)) throw new Error('CSP de dev não encontrada no index.html')
      return html.replace(DEV_CONNECT, '')
    },
  }
}

const shared = { '@shared': resolve(import.meta.dirname, 'src/shared') }

export default defineConfig({
  main: {
    resolve: { alias: shared },
    build: { minify: true, rollupOptions: { external: ['better-sqlite3'] } },
  },
  preload: {
    resolve: { alias: shared },
    build: { minify: true },
  },
  renderer: {
    root: resolve(import.meta.dirname, 'src/renderer'),
    resolve: { alias: shared },
    build: {
      minify: true,
      rollupOptions: { input: resolve(import.meta.dirname, 'src/renderer/index.html') },
    },
    plugins: [react(), productionCsp()],
  },
})
