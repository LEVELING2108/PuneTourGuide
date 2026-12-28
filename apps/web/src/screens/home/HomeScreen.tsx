import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { usersApi } from '../../api/auth';
import { miscApi } from '../../api/places';
import type { PlanDay, Stop } from '../../api/itinerary';
import { placePicture, type PhotoKey } from '../../components/kaach';
import { Themed } from '../../components/Themed';
import { useCurrentPosition, type Position } from '../../features/location';
import { useOffline } from '../../features/offline';
import { kmText, useCategoryCounts, usePlan } from '../../features/places';
import { useSafetySummary } from '../../features/safety';
import { useIsLoggedIn, useUser } from '../../stores/auth';
import { useExploreStore } from '../../stores/explore';
import { usePermissionStore } from '../../stores/permissions';
import { useTheme } from '../../stores/theme';
import MainView from '../../views/classic/Main.view';
import DeccanHomeView from '../../views/deccan/DeccanHome.view';
import KaachHomeView from '../../views/kaach/KaachHome.view';
import type { HomeStatus, RouteDots } from './HomeParts';
import { useSky } from './sky';

const HELP_WORDS = /\b(hospital|clinic|police|pharmacy|ambulance|doctor)s?\b/i;

const haversineKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
};

/** Rough door-to-door time: walk under 1.5 km, otherwise auto at city speed. */
function travelText(pos: Position, stop: Stop, t: TFunction) {
  if (!pos.known || stop.place.lat === null || stop.place.lng === null) return null;
  const km = haversineKm(pos, { lat: stop.place.lat, lng: stop.place.lng }) * 1.3;
  const min = km < 1.5 ? (km / 4.5) * 60 : (km / 18) * 60 + 5;
  return min < 60 ? t('units.min', { n: Math.max(1, Math.round(min)) }) : t('units.hr', { n: Math.round((min / 60) * 10) / 10 });
}

/** Level names come from the server in English; shown in the chosen language when we have it. */
const levelLabel = (t: TFunction, name: string) => t(`levels.${name}`, { defaultValue: name });

const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

function nextStop(plan: PlanDay[] | undefined) {
  if (!plan?.length) return null;
  const day = plan.find((d) => d.date === todayIso()) ?? plan[0];
  const idx = day.stops.findIndex((s) => !s.done);
  return { day, idx, stop: idx >= 0 ? day.stops[idx] : null };
}

// `cat` is the Explore filter id (not shown), `count` the category key from the API
const COLLECTIONS: { cat: string; deccanCat?: string; count: string; label: string; photo: PhotoKey }[] = [
  { cat: 'Forts', count: 'Fort', label: 'home.cat.forts', photo: 'fort' },
  { cat: 'Temples', count: 'Temple', label: 'home.cat.temples', photo: 'temple' },
  { cat: 'Heritage', count: 'Heritage', label: 'home.cat.heritage', photo: 'wada' },
  { cat: 'Food', deccanCat: 'Food lanes', count: 'Food', label: 'home.cat.food', photo: 'food' },
];

export default function HomeScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const navigate = useNavigate();
  const user = useUser();
  const loggedIn = useIsLoggedIn();
  const pos = useCurrentPosition();
  const perms = usePermissionStore();
  const safety = useSafetySummary();
  const explore = useExploreStore();
  // Weather only draws the sky; the phone already shows the temperature
  const weather = useQuery({ queryKey: ['weather'], queryFn: miscApi.weather, staleTime: 15 * 60_000 });
  const plan = usePlan(loggedIn);
  const counts = useCategoryCounts();
  const stamps = useQuery({ queryKey: ['stamps'], queryFn: usersApi.stamps, enabled: loggedIn, staleTime: 60_000 });
  const packs = useOffline((o) => o.saved);
  const sky = useSky(weather.data?.isRaining);
  const [q, setQ] = useState('');

  const ready = perms.location && perms.motion;
  const missing = [!perms.location, !perms.motion].filter(Boolean).length;
  const first = user?.name?.split(' ')[0];

  const next = nextStop(plan.data);
  const s = next?.stop;
  const travel = s ? travelText(pos, s, t) : null;
  const hospital = s?.place.hospital?.km !== null && s?.place.hospital?.km !== undefined ? t('home.hospital', { km: kmText(s.place.hospital.km) }) : null;
  const dayXp = next?.day.stops.filter((x) => x.done).reduce((n, x) => n + x.place.xp, 0) ?? 0;

  let nextKicker = t('home.startKicker');
  let nextName = t('home.startName');
  let nextMeta = [t('home.startMeta1'), t('home.startMeta2')];
  let nextHref = '/explore';
  let route: RouteDots = null;
  if (s && next) {
    nextKicker = t('home.nextKicker', { time: s.time });
    nextName = s.place.name;
    nextMeta = [[s.place.area, travel].filter(Boolean).join(', '), hospital ?? ''].filter(Boolean);
    nextHref = '/plan';
    route = { done: next.day.stops.map((x) => x.done), current: next.idx };
  } else if (next && next.day.stops.length) {
    nextKicker = t('home.doneKicker');
    nextName = t('home.doneName');
    nextMeta = [t('home.doneXp', { xp: dayXp }), t('home.planTomorrow')];
    nextHref = '/plan';
  }

  const status: HomeStatus = {
    safety: ready
      ? { detail: [packs.length ? t('home.offlinePack') : null, safety.short].filter(Boolean).join(', '), href: theme === 'deccan' ? '/settings' : '/profile' }
      : null,
    progress: user
      ? {
          title: stamps.data ? t('home.stamps', { collected: stamps.data.collected, total: stamps.data.total }) : levelLabel(t, user.levelName),
          detail: user.nextLevelName ? t('home.xpTo', { xp: user.xpToNext, level: levelLabel(t, user.nextLevelName) }) : t('home.topLevel'),
        }
      : null,
  };

  const goSearch = (text: string) => {
    const t = text.trim();
    if (HELP_WORDS.test(t)) return navigate('/map?layer=help');
    explore.set({ q: t, cat: 'All' });
    navigate('/explore');
  };

  const v = {
    notReady: !ready,
    greeting: t('home.greeting', { name: first ?? t('home.traveller') }),
    q,
    onQuery: (e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value),
    onSearch: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') goSearch(q);
    },
    sky,
    nextKicker,
    nextName,
    nextMeta,
    nextHref,
    route,
    status,
    // Kaach: the next stop's own photo or an icon for its kind, and whether there is a plan to open
    nextPicture: s ? placePicture(s.place) : { photo: next?.day.stops.length ? ('parvati' as const) : ('wada' as const) },
    hasPlan: !!next?.day.stops.length,
    // Kaach (reference 6-1): a shimmering card while the plan loads, instead of "Start your day" for a moment
    planLoading: loggedIn && plan.isPending,
    setupText: t('home.setupText', { steps: t('home.steps', { count: missing }) }),
    stepsLeft: `· ${t('home.steps', { count: missing })}`,
    collections: COLLECTIONS.map((c) => {
      const n = counts.data?.[c.count];
      // Stamps collected in this collection, out of its places (logged in only)
      const got = stamps.data ? stamps.data.stamps.filter((x) => x.category === c.count).length : undefined;
      return {
        count: n,
        label: c.label,
        photo: c.photo,
        collected: got,
        progressText: got !== undefined && n !== undefined ? `${Math.min(got, n)}/${n}` : null,
        pct: got !== undefined && n ? Math.min(100, Math.round((got / n) * 100)) : 0,
        countText: n === undefined ? '' : t('home.places', { count: n }),
        open: () => explore.set({ cat: theme === 'deccan' && c.deccanCat ? c.deccanCat : c.cat, q: '' }),
      };
    }),
  };
  return <Themed classic={MainView} deccan={DeccanHomeView} kaach={KaachHomeView} v={v} />;
}
