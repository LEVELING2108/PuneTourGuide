import { useEffect } from 'react';
import { ALL_PHOTO_URLS } from '../components/kaach';

let warmed = false;

/**
 * With Kaach on, fetch its 12 photos once while the phone is idle, so the service worker has them (CacheFirst,
 * src/sw.ts) and screens keep their photos with no signal. About 800 KB, once.
 */
export function useKaachPhotosCached(active: boolean) {
  useEffect(() => {
    if (!active || warmed || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const idle = (cb: () => void) => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(cb, { timeout: 8000 }) : setTimeout(cb, 3000));
    idle(() => {
      warmed = true;
      for (const url of ALL_PHOTO_URLS) void fetch(url, { priority: 'low' } as RequestInit).catch(() => undefined);
    });
  }, [active]);
}
