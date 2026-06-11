import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { PluginOption } from 'vite'
import { createPositionApiMiddleware } from './server/positionApi'

/**
 * Vite plugin that exposes a local vessel endpoint backed by the
 * transparency-everywhere/position-api scraper service.
 *
 * Set POSITION_API_URL to point at your running position-api instance
 * (defaults to http://localhost:5000).
 *
 * The endpoint accepts viewport bounds as query params:
 *   GET /api/vessels?south=37&west=49&north=47&east=55
 */
function vesselsApi(): PluginOption {
  const middleware = createPositionApiMiddleware()

  return {
    name: 'vessels-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), vesselsApi()],
})
