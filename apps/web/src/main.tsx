import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { router } from './app/router';
import { queryClient } from './lib/queryClient';
import { useAuthStore } from './stores/auth';
import './i18n';
import { startLanguageSync } from './features/preferences';
import './styles/fonts';
// Kaach theme (design-kit/kaach): everything inside is scoped to <html data-theme="kaach">
import './styles/kaach-tokens.css';
import './styles/kaach.css';
import './styles/kaach-map.css';
import './styles/kaach-app.css';
import './styles/base.css';
import { initMonitoring } from './lib/monitoring';
import { isNative, startNativeShell } from './lib/nativeShell';
import { startInstallCapture } from './features/install';

initMonitoring();

// Keyboard vs touch, for focus rings that only keyboard users need (base.css)
const root = document.documentElement;
window.addEventListener('keydown', (e) => e.key === 'Tab' && (root.dataset.input = 'keyboard'), true);
window.addEventListener('pointerdown', () => (root.dataset.input = 'pointer'), true);
// The chosen language loads before the first paint (a moment at most; it is cached for offline)
const languageReady = Promise.race([startLanguageSync(), new Promise((r) => setTimeout(r, 1500))]);
if (isNative()) startNativeShell();
else startInstallCapture();

// Offline support (production builds only; the dev server never registers it)
if (import.meta.env.PROD && 'serviceWorker' in navigator && !isNative()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  });
}

// Restore the session from the refresh cookie (no tokens in localStorage)
void useAuthStore.getState().bootstrap();

void languageReady.finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>
  )
);
