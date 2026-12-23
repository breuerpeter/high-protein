import { createHash } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  build: { assetsDir: 'static' },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'pages-cache-headers',
      apply: 'build',
      writeBundle({ dir }, bundle) {
        // A wildcard also caches missing assets during a rolling deploy.
        const rules = Object.keys(bundle)
          .filter((file) => file.startsWith('static/'))
          .sort()
          .map(
            (file) =>
              '\n/' +
              file +
              '\n  Cache-Control: public, max-age=31536000, immutable, no-transform\n',
          )
        if (dir && rules.length) appendFileSync(join(dir, '_headers'), rules.join(''))
      },
    },
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      includeManifestIcons: false, // The glob includes all icons, including the Apple touch icon.
      manifest: {
        name: 'proteinz',
        short_name: 'proteinz',
        description: 'Compare the cost, calories and pack weight for equal amounts of protein.',
        lang: 'en',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#2144ff',
        background_color: '#f2f4fa',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{html,js,css,woff2,svg,png,json,wasm}'],
        globIgnores: ['**/_routes.json', '**/sw.js', '**/404.html'],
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
