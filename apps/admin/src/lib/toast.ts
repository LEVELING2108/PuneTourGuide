/** The one "done" message at the bottom of the window (shown by Toaster in components/ui.tsx). */
export type ToastMessage = { id: number; text: string; warn: boolean };

let current: ToastMessage | null = null;
let lastId = 0;
const listeners = new Set<() => void>();

const set = (t: ToastMessage | null) => {
  current = t;
  listeners.forEach((fn) => fn());
};

export const getToast = () => current;
export const clearToast = () => set(null);

/** Say what just happened. It stays up when the page behind it changes. */
export const showToast = (text: string, warn = false) => set({ id: ++lastId, text, warn });

export const onToast = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
