import { createElement, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { PlanDay, RouteTicket } from '../api/itinerary';
import i18n from '../i18n';
import { useIsLoggedIn } from '../stores/auth';
import { useSettingsStore } from '../stores/settings';
import { mb, offlineApi, onWifi, packBytes, useOffline, type PackSummary } from './offline';

const STALE = 10 * 60_000;
const short = (p: PackSummary) => p.name.replace(/ Fort$/, '');
const inBox = (pt: { lat: number; lng: number }, b: PackSummary['bbox']) => pt.lat >= b.south && pt.lat <= b.north && pt.lng >= b.west && pt.lng <= b.east;

/** Same cache as the Offline maps screen. */
const listQuery = (loggedIn: boolean) => ({ queryKey: ['offline-packs', loggedIn], queryFn: offlineApi.list, staleTime: STALE });

/** Download packs one after another; resolves to how many failed (those stay on the Plan line's Save). */
export async function downloadAll(packs: PackSummary[]) {
  let failed = 0;
  for (const p of packs) await useOffline.getState().download(p).catch(() => failed++);
  return failed;
}

const MAP_ICON = createElement(
  'svg',
  { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--primary)', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
  createElement('path', { d: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14' })
);

function weakLine(r: RouteTicket) {
  const weak = r.stops.filter((s) => s.weakSignal);
  if (weak.length === 1) return i18n.t('packs.weakOne', { name: weak[0].name });
  if (weak.length === r.stops.length) return i18n.t(weak.length === 2 ? 'packs.weakBoth' : 'packs.weakAll');
  return i18n.t('packs.weakSome', { n: weak.length });
}

type Ask = (a: { title: string; detail?: string; confirm: string; cancel?: string; note?: ReactNode }) => Promise<boolean>;

/**
 * After a route is loaded into the plan: if it goes where signal is weak, get its offline help (no map tiles: hospitals, police, places and 112).
 * On Wi-Fi with Auto-download on it just starts; otherwise it asks first (mobile data costs money,
 * and iPhones and desktops don't say which connection they're on). City walks never ask.
 */
export function useRouteOffer() {
  const qc = useQueryClient();
  const auto = useSettingsStore((s) => s.autoDownloadPacks);
  return async (r: RouteTicket, ask: Ask) => {
    if (!r.weakSignal || !r.packs?.length) return;
    const st = useOffline.getState();
    if (!st.loaded) await st.load();
    const { saved, progress } = useOffline.getState();
    const have = new Set(saved.map((p) => p.id));
    const list = await qc.fetchQuery(listQuery(true)).catch(() => [] as PackSummary[]);
    const todo = list.filter((p) => r.packs.includes(p.id) && !have.has(p.id) && progress[p.id] === undefined);
    if (!todo.length) return;
    const yes =
      (auto && onWifi()) ||
      (await ask({
        title: i18n.t('packs.askTitle'),
        detail: i18n.t('packs.askDetail', { names: todo.map(short).join(' + '), size: mb(todo.reduce((n, p) => n + packBytes(p), 0)) }),
        note: [MAP_ICON, createElement('span', { key: 't' }, weakLine(r))],
        confirm: i18n.t('packs.download'),
        cancel: i18n.t('packs.notNow'),
      }));
    if (yes) void downloadAll(todo);
  };
}

export type DayPacks = {
  title: string;
  sub: string;
  state: 'busy' | 'done' | 'later';
  /** 0..100 while downloading */
  pct: number;
  /** Resolves to how many packs failed */
  save: () => Promise<number>;
};

/**
 * The Plan line for a day: offline packs covering the day's weak-signal stops, and whether they are
 * on this phone. Null when the day has no such stops (city days).
 */
export function useDayPacks(day: PlanDay | undefined): DayPacks | null {
  const loggedIn = useIsLoggedIn();
  const weak = (day?.stops ?? []).filter((s) => s.place.weakSignal && s.place.lat !== null && s.place.lng !== null);
  const list = useQuery({ ...listQuery(loggedIn), enabled: weak.length > 0 });
  const { saved, loaded, load, progress } = useOffline();
  useEffect(() => {
    if (!loaded && weak.length) void load();
  }, [loaded, load, weak.length]);

  const packs = (list.data ?? []).filter((p) => weak.some((s) => inBox({ lat: s.place.lat!, lng: s.place.lng! }, p.bbox)));
  if (!packs.length || !loaded) return null;
  const have = new Set(saved.map((p) => p.id));
  const missing = packs.filter((p) => !have.has(p.id));
  const busy = packs.some((p) => progress[p.id] !== undefined);
  const pct = Math.round((100 * packs.reduce((n, p) => n + (progress[p.id] ?? (have.has(p.id) ? 1 : 0)), 0)) / packs.length);
  const state = busy ? 'busy' : missing.length ? 'later' : 'done';
  return {
    title: i18n.t('packs.lineTitle', { names: packs.map(short).join(', ') }),
    sub:
      state === 'busy'
        ? i18n.t('packs.downloading', { pct })
        : state === 'done'
          ? i18n.t('packs.saved')
          : i18n.t('packs.notSaved', { size: mb(missing.reduce((n, p) => n + packBytes(p), 0)) }),
    state,
    pct,
    save: () => downloadAll(missing.filter((p) => progress[p.id] === undefined)),
  };
}
