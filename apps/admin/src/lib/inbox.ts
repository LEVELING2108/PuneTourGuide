import { useEffect, useSyncExternalStore } from 'react';
import { api, getSession, post } from './api';
import type { InboxReply } from './types';

/**
 * The bell's list, shared by the bell and the menu's counts. One request a minute while the tab is
 * visible, at once when it comes back, and none while it is hidden.
 */
export const INBOX_EVERY_MS = 60_000;

let state: InboxReply | null = null;
const listeners = new Set<() => void>();
let timer: number | undefined;
let inFlight: Promise<void> | null = null;

const emit = () => listeners.forEach((fn) => fn());

export function loadInbox(): Promise<void> {
  if (!getSession()) return Promise.resolve();
  inFlight ??= api<InboxReply>('/notifications')
    .then(
      (data) => {
        state = data;
        emit();
      },
      // The next minute tries again; the bell keeps what it had
      () => undefined
    )
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** "Mark all read": the dots go at once, then the server's answer replaces the list. */
export async function markAllRead() {
  if (state) {
    state = {
      ...state,
      items: state.items.map((i) => (i.ongoing ? i : { ...i, unread: false })),
      unread: count(state.items.map((i) => (i.ongoing ? i : { ...i, unread: false }))),
    };
    emit();
  }
  await post('/notifications/seen', {});
  await loadInbox();
}

function count(items: InboxReply['items']): InboxReply['unread'] {
  const c = { all: 0, safety: 0, system: 0, data: 0 };
  for (const i of items) {
    if (!i.unread) continue;
    c.all += 1;
    c[i.group] += 1;
  }
  return c;
}

function start() {
  const tick = () => {
    if (document.visibilityState === 'visible') void loadInbox();
  };
  tick();
  timer = window.setInterval(tick, INBOX_EVERY_MS);
  document.addEventListener('visibilitychange', tick);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', tick);
  };
}

let stop: (() => void) | null = null;
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Starts the minute-by-minute check while the console is open (Layout mounts it once). */
export function useInboxPolling() {
  useEffect(() => {
    stop = start();
    return () => {
      stop?.();
      stop = null;
      // Signed out: the next admin on this browser starts with an empty bell
      state = null;
    };
  }, []);
}

export const useInbox = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => state
  );

export const resetInboxForTests = () => {
  state = null;
  inFlight = null;
  stop?.();
  stop = null;
};
