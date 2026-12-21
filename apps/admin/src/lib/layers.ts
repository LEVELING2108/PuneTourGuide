import { useCallback, useEffect, useRef } from 'react';

// Open windows, newest last: Esc and Tab belong to the top one only (search over a drawer, say)
const layers: symbol[] = [];

/** Registers an open window; the returned function says whether it is the top one now. */
export function useTopLayer(open = true) {
  const id = useRef(Symbol('layer'));
  useEffect(() => {
    if (!open) return;
    const me = id.current;
    layers.push(me);
    return () => {
      const i = layers.lastIndexOf(me);
      if (i >= 0) layers.splice(i, 1);
    };
  }, [open]);
  return useCallback(() => layers[layers.length - 1] === id.current, []);
}
