import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * The admin console (ADMIN.md). In production the Tour API serves dist/ on ADMIN_HOST, so the
 * console and /api/v1/admin share one origin: the SameSite=Strict refresh cookie just works.
 * In development the same is true through the proxy below (port 5070 = ADMIN_URL's default; Chrome refuses 5060, the SIP port).
 */
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5070,
    strictPort: true,
    proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: true } },
  },
  preview: { port: 5070, strictPort: true, proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: true } } },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
