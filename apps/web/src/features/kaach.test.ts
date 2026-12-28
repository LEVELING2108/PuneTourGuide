import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_PHOTO_URLS } from '../components/kaach';

const setNav = (key: string, value: unknown) => Object.defineProperty(navigator, key, { value, configurable: true });

describe('keeping the Kaach photos for offline', () => {
  let get: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules(); // "once per visit" is remembered in the module
    vi.useFakeTimers();
    vi.stubEnv('PROD', true);
    get = vi.fn(() => Promise.resolve(new Response()));
    vi.stubGlobal('fetch', get);
    setNav('serviceWorker', {});
    setNav('connection', undefined);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'serviceWorker');
    Reflect.deleteProperty(navigator, 'connection');
  });

  it('leaves the connection to the first screen, then fetches every photo', async () => {
    const { useKaachPhotosCached, WARM_AFTER_MS } = await import('./kaach');
    renderHook(() => useKaachPhotosCached(true));
    await vi.advanceTimersByTimeAsync(WARM_AFTER_MS - 1);
    expect(get).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(get.mock.calls.map((c) => c[0])).toEqual(ALL_PHOTO_URLS);
  });

  it('goes one photo at a time, and carries on past one that fails', async () => {
    const waiting: Array<() => void> = [];
    get.mockImplementation(() => new Promise((_, no) => waiting.push(() => no(new Error('offline')))));
    const { useKaachPhotosCached, WARM_AFTER_MS } = await import('./kaach');
    renderHook(() => useKaachPhotosCached(true));
    await vi.advanceTimersByTimeAsync(WARM_AFTER_MS);
    expect(get).toHaveBeenCalledTimes(1);
    waiting[0]();
    await vi.advanceTimersByTimeAsync(0);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('fetches nothing on data saver, in another theme, or after switching away in time', async () => {
    const { useKaachPhotosCached, WARM_AFTER_MS } = await import('./kaach');
    renderHook(() => useKaachPhotosCached(false));
    const { rerender } = renderHook(({ on }) => useKaachPhotosCached(on), { initialProps: { on: true } });
    rerender({ on: false });
    setNav('connection', { saveData: true });
    renderHook(() => useKaachPhotosCached(true));
    await vi.advanceTimersByTimeAsync(WARM_AFTER_MS * 2);
    expect(get).not.toHaveBeenCalled();
  });
});
