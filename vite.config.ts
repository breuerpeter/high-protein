import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      includeManifestIcons: false, // The glob includes all icons, including the Apple touch icon.
      manifest: {
        name: 'Protein Compare',
        short_name: 'Protein Compare',
        description: 'Compare the cost, calories and pack weight for equal amounts of protein.',
        lang: 'en',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#00796b',
        background_color: '#f6f8f8',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{html,js,css,woff2,svg,png,json,wasm}'],
        globIgnores: ['**/_routes.json', '**/sw.js'],
        // Reject partial releases, including hosts returning the app HTML for a missing chunk.
        manifestTransforms: [
          (entries) => ({
            manifest: entries.map((entry) => ({
              ...entry,
              integrity:
                'sha384-' +
                createHash('sha384')
                  .update(readFileSync('dist/' + entry.url))
                  .digest('base64'),
            })),
          }),
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
})
