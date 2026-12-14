import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { api, getSession, subscribe } from './api';
import type { Permission } from './types';

export const useSession = () => useSyncExternalStore(subscribe, getSession, getSession);

/** Whether the signed-in admin's role allows something. The API checks again either way. */
export function useCan() {
  const session = useSession();
  return useCallback((perm: Permission) => !!session?.admin.permissions.includes(perm), [session]);
}

type Loaded<T> = { data: T | null; error: Error | null; loading: boolean; reload: () => void };

/** GET a signed-in admin path; refetches when the path changes. `null` skips the call. */
export function useApi<T>(path: string | null): Loaded<T> {
  const [state, setState] = useState<{ data: T | null; error: Error | null; loading: boolean; path: string | null }>({ data: null, error: null, loading: !!path, path });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  // A new path shows its own loading state at once instead of the previous page's data
  if (state.path !== path) setState({ data: null, error: null, loading: !!path, path });

  useEffect(() => {
    if (!path) return;
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api<T>(path).then(
      (data) => live && setState({ data, error: null, loading: false, path }),
      (error: Error) => live && setState((s) => ({ ...s, error, loading: false }))
    );
    return () => {
      live = false;
    };
  }, [path, tick]);

  return { data: state.data, error: state.error, loading: state.loading, reload };
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** KPI numbers count up the first time they show (ADMIN.md §8); straight to the value with reduced motion. */
export function useCountUp(target: number | null, durationMs = 700) {
  const [value, setValue] = useState(() => (target === null || reducedMotion() ? target : 0));
  const from = useRef(0);
  useEffect(() => {
    if (target === null || reducedMotion()) {
      setValue(target);
      return;
    }
    const start = performance.now();
    const begin = from.current;
    let frame = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(begin + (target - begin) * eased));
      if (p < 1) frame = requestAnimationFrame(step);
      else from.current = target;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);
  return value;
}

/** Width of an element, for charts drawn at their real size (text never stretches). */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}
