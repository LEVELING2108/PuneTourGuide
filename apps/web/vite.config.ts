import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Languages saved with the app (offline from the first visit). Every other language file, and the fonts for
 * scripts only those languages use (Noto Sans *), go to assets/more/: not pre-saved, so 19 languages don't add
 * megabytes to every phone. src/sw.ts saves them once someone uses them.
 */
const BUILT_IN = /\/i18n\/locales\/(en|mr|hi|gu)\.json$/;
const isMoreLanguage = (id: string | null) => !!id && /\/i18n\/locales\/\w+\.json$/.test(id) && !BUILT_IN.test(id);
const isMoreFont = (name: string | undefined) => !!name && /^noto-sans-/.test(name);

export default defineConfig({
  plugins: [
    react(),
    // Service worker from src/sw.ts (injectManifest); manifest.json stays in public/.
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      manifest: false,
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        globIgnores: ['assets/more/**'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        chunkFileNames: (chunk) => (isMoreLanguage(chunk.facadeModuleId) ? 'assets/more/[name]-[hash].js' : 'assets/[name]-[hash].js'),
        assetFileNames: (asset) => (isMoreFont(asset.names?.[0]) ? 'assets/more/[name]-[hash][extname]' : 'assets/[name]-[hash][extname]'),
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5050,
    strictPort: true,
    // Same-origin in development so the httpOnly refresh cookie just works
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: true },
      '/safety': {
        // SAFETY_PORT matches scripts/run-safety.mjs (default 8010; 8000 is often taken)
        target: `http://127.0.0.1:${process.env.SAFETY_PORT || '8010'}`,
        changeOrigin: true,
        ws: true,
        rewrite: (path) => path.replace(/^\/safety/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
