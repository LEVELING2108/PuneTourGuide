import { useEffect, useRef, useState } from 'react';

/**
 * True once the element has been on screen. Every Google photo is a paid call and can't be kept,
 * and a browser's own lazy loading fetches a whole sideways row at once, so cards wait until seen.
 */
export function useSeen<T extends Element>(enabled: boolean) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || seen || !el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    // A sideways row's own scroll box clips cards to its right, so only the ones in view count
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: '200px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [enabled, seen]);
  return [ref, seen] as const;
}
