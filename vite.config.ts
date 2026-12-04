import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'

function gitShort() {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim()
  } catch {
    return 'unknown'
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = env.VITE_BASE_PATH || '/past-progressive/'
  const buildId = env.VITE_BUILD_ID || `${gitShort()}-${mode}`

  return {
    base,
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
      __APP_BUILD_BRANCH__: JSON.stringify(env.VITE_BUILD_BRANCH || 'reengineering/v2-realtime-content'),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg'],
        manifest: {
          name: 'English Detective Agency',
          short_name: 'EDA Mystery',
          description: 'The Mystery of Yesterday — Past Progressive interactive lesson',
          theme_color: '#FFFDF8',
          background_color: '#FFFDF8',
          display: 'standalone',
          start_url: base,
          icons: [
            {
              src: 'favicon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
      }),
    ],
    server: {
      port: 5173,
      host: true,
    },
    preview: {
      port: 4173,
      host: true,
      allowedHosts: ['provisions-personals-presenting-plain.trycloudflare.com'],
    },
  }
})
