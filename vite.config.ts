import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  build: { target: ['es2020', 'safari14', 'chrome87'], outDir: mode === 'single' ? 'dist-single' : 'dist' },
  plugins: [
    react(),
    // "vite build --mode single" makes one self-contained page for sharing a preview.
    mode === 'single'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          injectRegister: 'inline',
          includeAssets: ['icon.svg', 'apple-touch-icon.png'],
          workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], ignoreURLParametersMatching: [/^from$/, /^to$/] },
          manifest: {
            name: 'Bengaluru Metro (unofficial)', short_name: 'Metro BLR', description: 'Map, routes, fares, and first and last trains',
            start_url: '/', display: 'standalone', background_color: '#FBFBFC', theme_color: '#FBFBFC',
            icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
          },
        }),
  ],
}));
