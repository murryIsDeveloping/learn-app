import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { contentPlugin } from './scripts/lib/content-plugin.ts'
import { normaliseBase } from './scripts/lib/base-path.ts'
import { cspPlugin } from './scripts/lib/csp-plugin.ts'

export default defineConfig({
  // GitHub Pages serves a project from /<repo>/, so the workflow sets BASE_PATH.
  base: normaliseBase(process.env['BASE_PATH']),
  plugins: [
    react(),
    contentPlugin(),
    cspPlugin(),
    VitePWA({
      // 'prompt', because 'autoUpdate' would reload the page in the middle of a lesson.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: {
        // Lessons are built into .js files, so this covers all content.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,mp3,wav,ogg}'],
        cleanupOutdatedCaches: true,
      },
      manifest: {
        id: 'learn-app',
        name: 'Sidequest: learn in tiny bites',
        short_name: 'Sidequest',
        description: 'Tiny, playful lessons for spare minutes.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#14122b',
        theme_color: '#14122b',
        categories: ['education', 'games'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Small files would become data: addresses, which the Content-Security-Policy blocks.
  build: { assetsInlineLimit: 0 },
  server: { watch: { ignored: ['**/.mutants/**'] } },
  test: {
    include: ['{src,scripts,tests}/**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/.mutants/**'],
    // The clock runs on while other programs keep the computer busy. This limit is for tests that hang, so keep tests light all the same.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
})
