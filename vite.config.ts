/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { msw } from 'msw/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_DEV_PROXY_TARGET || 'http://localhost:8000';

  return {
    plugins: [
      react(),
      // Dev server only: serves /mockServiceWorker.js for `npm run dev:mock` (src/mocks). Not
      // in builds or in Vitest, which brings its own copy of MSW.
      command === 'serve' && mode !== 'test' && msw({ mode: 'worker-only' }),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
        manifest: {
          name: 'Cycling Atlas',
          short_name: 'Atlas',
          description: 'Your personal cycling coverage map and statistics.',
          theme_color: '#000000',
          background_color: '#000000',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,woff2}'],
          // MapLibre's bundle is large; precache it so the shell works offline.
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          // Never serve the SPA shell for API calls or the OAuth callback round-trip.
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              // Basemap tiles, glyphs and sprites: public, safe to cache.
              urlPattern: ({ url }) => url.origin === 'https://tiles.openfreemap.org',
              handler: 'CacheFirst',
              options: {
                cacheName: 'basemap',
                expiration: { maxEntries: 2000, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // API responses are per-user and are deliberately NOT cached by the service worker.
          ],
        },
        devOptions: { enabled: false },
      }),
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': { target: proxyTarget, changeOrigin: true },
      },
    },
    build: {
      sourcemap: true,
      // MapLibre alone is ~1 MB minified; it is lazy-loaded with the map and precached by the SW.
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks: (id: string) => (id.includes('maplibre-gl') ? 'maplibre' : undefined),
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
    },
  };
});
