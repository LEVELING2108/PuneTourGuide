import { useEffect } from 'react';
import { ALL_PHOTO_URLS } from '../components/kaach';

/** Long enough for the first screen, its own photo and its data to arrive on a slow connection. */
export const WARM_AFTER_MS = 10_000;

let warmed = false;

/**
 * With Kaach on, fetch its 12 photos once, so the service worker has them (CacheFirst, src/sw.ts) and screens keep
 * their photos with no signal. About 800 KB, once: it waits until the first screen has settled and goes one photo at
 * a time, so it never competes with what is on screen. Skipped on data saver (photos you see are still kept).
 */
export function useKaachPhotosCached(active: boolean) {
  useEffect(() => {
    if (!active || warmed || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const timer = setTimeout(() => {
      warmed = true;
      void (async () => {
        for (const url of ALL_PHOTO_URLS) await fetch(url, { priority: 'low' } as RequestInit).catch(() => undefined);
      })();
    }, WARM_AFTER_MS);
    return () => clearTimeout(timer);
  }, [active]);
}
