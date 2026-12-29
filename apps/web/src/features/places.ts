import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { itineraryApi } from '../api/itinerary';
import { placesApi, type PlaceDetail, type PlaceQuery, type PlaceSummary, type ReportKind } from '../api/places';
import { useAuthStore, useIsLoggedIn } from '../stores/auth';
import { usersApi } from '../api/auth';
import type { ThemeName } from '../stores/theme';
import i18n, { ltrUnits, weekdayText } from '../i18n';

/** Chip label → API filter, per theme (Deccan chips use Wadas / Food lanes / Hills). */
export const CHIP_FILTERS: Record<string, Pick<PlaceQuery, 'category' | 'kind'>> = {
  All: {},
  Forts: { category: 'Fort' },
  Temples: { category: 'Temple' },
  Heritage: { category: 'Heritage' },
  Food: { category: 'Food' },
  Nature: { category: 'Nature' },
  Museums: { category: 'Museum' },
  Wadas: { kind: 'Wada' },
  'Food lanes': { category: 'Food' },
  Hills: { kind: 'Hill' },
};

const CATEGORIES = ['Heritage', 'Temple', 'Fort', 'Museum', 'Nature', 'Food'];
const KINDS = ['Wada', 'Hill', 'Food lane', 'Cave temple', 'Lake', 'Garden'];

/** "Fort", "Wada"… in the chosen language (unknown ones as the server sent them). */
export const kindText = (k: string) => ([...CATEGORIES, ...KINDS].includes(k) ? i18n.t(`cat.${k}`) : k);

/** The label a list row shows: the kind (Wada, Hill…) unless it is plain Heritage, else the category. */
export const placeLabel = (p: { kind: string | null; category: string }) => kindText(p.kind && p.category !== 'Heritage' ? p.kind : p.category);

/** Deccan's Marathi tag on a row: a decoration, the same in every language. */
const marathiKind = (p: Pick<PlaceSummary, 'kind' | 'category'>) => {
  for (const k of [p.kind, p.category]) if (k && i18n.exists(`deccan.kind.${k}`)) return i18n.t(`deccan.kind.${k}`);
  return '';
};

const CLASSIC_TONE: Record<string, string> = {
  Heritage: '#1B2220',
  Temple: '#26303B',
  Fort: '#4A3426',
  Museum: '#0F4C42',
  Nature: '#0F4C42',
  Food: '#4A3426',
};
const DECCAN_TONE: Record<string, string> = {
  Heritage: '#7A1F4E',
  Temple: '#A4462B',
  Fort: '#0E5B5E',
  Museum: '#0E5B5E',
  Nature: '#0E5B5E',
  // Dark gold: white Marathi text on the brighter #C59A3A failed contrast (2.5:1)
  Food: '#86611F',
};

/** Category colour for tickets and pins, per theme. */
export const placeTone = (category: string | null | undefined, theme: ThemeName) =>
  (theme === 'deccan' ? DECCAN_TONE : CLASSIC_TONE)[category ?? ''] ?? (theme === 'deccan' ? '#7A1F4E' : '#26303B');

export const kmText = (km: number | null | undefined) => (km === null || km === undefined ? null : ltrUnits(km < 10 ? `${km} km` : `${Math.round(km)} km`));

/** Distance between two places: metres under 1 km ("650 m"), else km. */
export const shortKmText = (km: number) => ltrUnits(km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km} km`);

/**
 * Rough door-to-door time from straight-line km, marked "~": walking up to 1.5 km
 * (×1.3 for streets, 4.8 km/h), else driving (×1.4, 22 km/h city average).
 */
export function travelText(km: number) {
  if (km <= 1.5) return i18n.t('common.walk', { n: Math.max(1, Math.round(((km * 1.3) / 4.8) * 60)) });
  return i18n.t('common.drive', { n: Math.max(1, Math.round(((km * 1.4) / 22) * 60)) });
}

/** List-row text and colours for a place, matching the Explore mockups. */
export function placeRow(p: PlaceSummary, theme: ThemeName) {
  const dist = kmText(p.km);
  const label = placeLabel(p);
  const classicMeta = [label, p.area, dist].filter(Boolean).join(' · ');
  const deccanMeta = [p.area, dist].filter(Boolean).join(' · ');
  const help = p.weakSignal
    ? i18n.t('common.weakSaveOffline')
    : p.hospital?.km !== null && p.hospital?.km !== undefined
      ? i18n.t('common.hospitalKm', { km: kmText(p.hospital.km) })
      : i18n.t('common.helpOnMap');
  return {
    meta: theme === 'deccan' ? deccanMeta : classicMeta,
    help,
    warn: p.weakSignal,
    mr: marathiKind(p),
    tone: (theme === 'deccan' ? DECCAN_TONE : CLASSIC_TONE)[p.category] ?? '#26303B',
    href: `/place/${p.id}`,
  };
}

export const usePlaces = (query: PlaceQuery, enabled = true) =>
  useQuery({
    queryKey: ['places', query],
    queryFn: () => placesApi.list(query),
    placeholderData: keepPreviousData,
    enabled,
  });

export const usePlaceCount = (query: PlaceQuery) =>
  useQuery({ queryKey: ['placeCount', query], queryFn: () => placesApi.count(query), placeholderData: keepPreviousData });

export const useCategoryCounts = () =>
  useQuery({ queryKey: ['categoryCounts'], queryFn: placesApi.categories, staleTime: 10 * 60_000 });

export const useNearby = (id: number | null) =>
  useQuery({ queryKey: ['nearby', id], queryFn: () => placesApi.nearby(id!), enabled: !!id, staleTime: 5 * 60_000 });

export const usePlace = (id: number | null, near?: string) =>
  useQuery({ queryKey: ['place', id, near], queryFn: () => placesApi.get(id!, near), enabled: !!id });

/** Guests get the log-in screen (with a way back) instead of an error. */
export function useRequireLogin() {
  const loggedIn = useIsLoggedIn();
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (loggedIn) return true;
    navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    return false;
  };
}

/** Patch a place's flags in every cached list/detail (optimistic UI). */
function patchPlaceCaches(qc: ReturnType<typeof useQueryClient>, placeId: number, patch: Partial<PlaceSummary>) {
  qc.setQueriesData<{ data: PlaceSummary[]; meta: unknown }>({ queryKey: ['places'] }, (old) =>
    old ? { ...old, data: old.data.map((p) => (p.id === placeId ? { ...p, ...patch } : p)) } : old
  );
  qc.setQueriesData<PlaceSummary>({ queryKey: ['place', placeId] }, (old) => (old ? { ...old, ...patch } : old));
  const inList = (list: PlaceSummary[]) => list.map((p) => (p.id === placeId ? { ...p, ...patch } : p));
  qc.setQueriesData<{ places: PlaceSummary[]; food: PlaceSummary[] }>({ queryKey: ['nearby'] }, (old) =>
    old ? { places: inList(old.places), food: inList(old.food) } : old
  );
}

/** + / ✓ add-to-plan toggle. Adds to `dayId` (default: the server's pick); resolves with the day it went to (for the toast). */
export function useTogglePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { id: number; planStopId: number | null; dayId?: number }) => {
      if (p.planStopId) {
        await itineraryApi.removeStop(p.planStopId);
        return { added: false as const, stopId: null, dayText: null };
      }
      const r = await itineraryApi.addStop(p.id, p.dayId);
      return { added: true as const, stopId: r.stop.id, dayText: i18n.t('common.day', { n: r.day.day, weekday: weekdayText(r.day.weekday) }) };
    },
    onMutate: (p) => patchPlaceCaches(qc, p.id, { planStopId: p.planStopId ? null : -1 }),
    onSuccess: (r, p) => patchPlaceCaches(qc, p.id, { planStopId: r.stopId }),
    onError: (_e, p) => patchPlaceCaches(qc, p.id, { planStopId: p.planStopId }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['itinerary'] }),
  });
}

/** "Mark as visited": stamp + XP once per place, and the place is ticked in the plan. */
/** "Report a problem": the place then shows that it is being checked. */
export function useReportPlace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (r: { placeId: number; kind: ReportKind; note: string }) => placesApi.report(r.placeId, r.kind, r.note),
    onSuccess: (r, vars) => qc.setQueriesData<PlaceDetail>({ queryKey: ['place', vars.placeId] }, (old) => (old ? { ...old, myReport: r.myReport } : old)),
  });
}

export function useMarkVisited() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (placeId: number) => placesApi.visit(placeId),
    onSuccess: (r) => {
      patchPlaceCaches(qc, r.placeId, { visitedAt: r.visitedAt });
      const { user, setUser } = useAuthStore.getState();
      if (user) setUser({ ...user, xp: r.totalXp });
      // Level, progress and the passport change with XP: take the server's numbers
      if (r.stampCollected) usersApi.me().then(setUser, () => undefined);
      qc.invalidateQueries({ queryKey: ['stamps'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
      qc.invalidateQueries({ queryKey: ['itinerary'] });
    },
  });
}

export function useToggleSave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { id: number; isSaved: boolean }) => (p.isSaved ? placesApi.unsave(p.id) : placesApi.save(p.id)),
    onMutate: (p) => patchPlaceCaches(qc, p.id, { isSaved: !p.isSaved }),
    onError: (_e, p) => patchPlaceCaches(qc, p.id, { isSaved: p.isSaved }),
    // The Saved places list and the "N saved" count reload next time they are shown
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['stats'] });
      void qc.invalidateQueries({ queryKey: ['places'], predicate: (q) => !!(q.queryKey[1] as PlaceQuery | undefined)?.saved });
    },
  });
}

export const useRoutes = () => useQuery({ queryKey: ['routes'], queryFn: itineraryApi.routes, staleTime: 10 * 60_000 });

export const usePlan = (enabled = true) => useQuery({ queryKey: ['itinerary'], queryFn: itineraryApi.plan, enabled });
