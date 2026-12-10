import { useEffect, useState } from 'react';
import { appApi, type AppConfig } from '../api/app';
import { isNative } from '../lib/native';

const SEEN = 'pe_update_seen';
const DAY = 24 * 3600_000;

export type UpdateState =
  | { kind: 'none' }
  | { kind: 'available'; code: number; name: string; sizeMb: number; url: string }
  | { kind: 'required'; name: string | null; url: string };

/**
 * What to offer, given the installed versionCode. "required" only below the server's minimum;
 * "available" once a day at most per new version (Later hides it for a day).
 */
export function updateState(cfg: AppConfig['android'], current: number, seen: { code: number; at: number } | null, now = Date.now()): UpdateState {
  const latest = cfg.latest;
  if (cfg.minCode > 0 && current < cfg.minCode) return { kind: 'required', name: latest?.name ?? null, url: cfg.url };
  if (!latest || latest.code <= current) return { kind: 'none' };
  if (seen && seen.code === latest.code && now - seen.at < DAY) return { kind: 'none' };
  return { kind: 'available', code: latest.code, name: latest.name, sizeMb: Math.max(1, Math.round(latest.size / 1_000_000)), url: cfg.url };
}

function readSeen(): { code: number; at: number } | null {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) ?? 'null');
    return v && typeof v.code === 'number' && typeof v.at === 'number' ? v : null;
  } catch {
    return null;
  }
}

/** "Later": hide this version's offer for a day. */
export const snoozeUpdate = (code: number) => localStorage.setItem(SEEN, JSON.stringify({ code, at: Date.now() }));

// Wrapped: a Capacitor plugin proxy must never be a promise's result
const appPlugin = () => import('@capacitor/app').then((m) => ({ plugin: m.App }));

/** The installed app's versionCode (Android "build"); 0 when unknown. */
async function installedCode(): Promise<number> {
  try {
    const info = await (await appPlugin()).plugin.getInfo();
    return Number(info.build) || 0;
  } catch {
    return 0;
  }
}

/** Android app only: checks once per start. Offline or API down: nothing shown, nothing blocked. */
export function useAppUpdate(): [UpdateState, () => void] {
  const [state, setState] = useState<UpdateState>({ kind: 'none' });
  useEffect(() => {
    if (!isNative()) return;
    let live = true;
    void (async () => {
      try {
        const [cfg, current] = await Promise.all([appApi.config(), installedCode()]);
        if (live && current > 0) setState(updateState(cfg.android, current, readSeen()));
      } catch {
        /* no update check this time */
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  const later = () => {
    if (state.kind === 'available') snoozeUpdate(state.code);
    setState({ kind: 'none' });
  };
  return [state, later];
}

/** Web on an Android phone (not the app): offer the app download. */
export const isAndroidBrowser = () => !isNative() && /Android/i.test(navigator.userAgent);
