import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import i18n, { ltrUnits } from '../../i18n';
import { Themed } from '../../components/Themed';
import { mb, offlineApi, packBytes, tilesAllowed, useOffline, type PackSummary, type SavedPack } from '../../features/offline';
import { toggleColors, usePalette } from '../../lib/palette';
import { useIsLoggedIn } from '../../stores/auth';
import { useSettingsStore } from '../../stores/settings';
import { useTheme } from '../../stores/theme';
import OfflineView from '../../views/classic/Offline.view';
import DeccanOfflineView from '../../views/deccan/DeccanOffline.view';
import KaachOfflineView from '../../views/kaach/KaachOffline.view';

const UNDO_MS = 5000;
const TONES = {
  classic: { city: '#1B2220', area: '#26303B', fort: '#4A3426' },
  deccan: { city: '#7A1F4E', area: '#0E5B5E', fort: '#A4462B' },
  kaach: { city: '#1F2A36', area: '#1E3A30', fort: '#3A2E25' },
};
const kindOf = (id: string) => (id === 'old-pune' ? 'city' : id === 'shivajinagar' ? 'area' : 'fort');

const ago = (t: number) => {
  const days = Math.floor((Date.now() - t) / 86_400_000);
  return days <= 0 ? i18n.t('offline.savedToday') : days === 1 ? i18n.t('offline.savedYesterday') : i18n.t('offline.savedAgo', { count: days });
};

/** Offline packs (TECH_DESIGN §9.9): area data in IndexedDB, map tiles in a named cache. */
export default function OfflineScreen() {
  const p = usePalette();
  const { t } = useTranslation();
  const theme = useTheme();
  const loggedIn = useIsLoggedIn();
  const { autoDownloadPacks, set } = useSettingsStore();
  const { saved, loaded, progress, load, download, remove, restore } = useOffline();
  const packsQ = useQuery({ queryKey: ['offline-packs', loggedIn], queryFn: offlineApi.list, staleTime: 10 * 60_000 });
  const [pending, setPending] = useState<Record<string, SavedPack>>({});
  const timers = useRef<Record<string, number>>({});
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setStorage({ usage: e.usage ?? 0, quota: e.quota ?? 0 }), () => undefined);
  }, [saved]);

  // Leaving the screen commits any removal still waiting for Undo
  useEffect(
    () => () => {
      Object.values(timers.current).forEach((t) => window.clearTimeout(t));
      Object.keys(timers.current).forEach((id) => void remove(id));
    },
    [remove]
  );

  const tones = TONES[theme];
  const summaries = new Map((packsQ.data ?? []).map((s) => [s.id, s]));
  const withTiles = tilesAllowed();
  const sizeOf = packBytes;

  const shown = [...saved.filter((x) => !pending[x.id]), ...Object.values(pending)].sort((a, b) => b.savedAt - a.savedAt);
  const savedRows = shown.map((x) => {
    const gone = !!pending[x.id];
    const s = summaries.get(x.id);
    const warn = !!(s && s.inPlan.length && s.weakSignal);
    return {
      key: x.id,
      kept: !gone,
      gone,
      warn,
      name: x.name,
      tone: tones[kindOf(x.id)],
      meta: [mb(x.bytes), t('offline.hospitals', { count: x.hospitals }), x.tilesSaved ? null : t('offline.noTiles'), ago(x.savedAt)].filter(Boolean).join(' · '),
      removeLabel: t('offline.delete', { name: x.name }),
      remove: () => {
        setPending((m) => ({ ...m, [x.id]: x }));
        timers.current[x.id] = window.setTimeout(() => {
          delete timers.current[x.id];
          void remove(x.id).then(() =>
            setPending((m) => {
              const n = { ...m };
              delete n[x.id];
              return n;
            })
          );
        }, UNDO_MS);
      },
      undo: () => {
        window.clearTimeout(timers.current[x.id]);
        delete timers.current[x.id];
        setPending((m) => {
          const n = { ...m };
          delete n[x.id];
          return n;
        });
        void restore(x);
      },
      goneText: warn ? t('offline.removedWarn', { name: x.name }) : t('offline.removedFreed', { name: x.name, size: mb(x.bytes) }),
    };
  });

  const savedIds = new Set(saved.map((x) => x.id));
  const card = (s: PackSummary) => {
    const prog = progress[s.id];
    const busy = prog !== undefined;
    return {
      key: s.id,
      name: s.name,
      tone: tones[kindOf(s.id)],
      status: busy
        ? withTiles
          ? t('offline.downloadingMap')
          : t('offline.downloading')
        : [mb(sizeOf(s)), s.inPlan.length ? t('offline.inPlan', { days: s.planDays.join(' & ') }) : t('offline.hospitals', { count: s.hospitals })].join(' · '),
      busy,
      btnLabel: t(busy ? 'offline.saving' : 'offline.download'),
      btnBg: p.ink,
      btnFg: p.onInk,
      showBar: busy,
      prog: `${Math.round((prog ?? 0) * 100)}%`,
      downloadLabel: t('offline.downloadName', { name: s.name }),
      download: () => {
        setError('');
        download(s).catch((err) => setError(err instanceof Error ? err.message : t('offline.downloadFailed')));
      },
    };
  };
  const notSaved = (packsQ.data ?? []).filter((s) => !savedIds.has(s.id));
  const suggested = notSaved.filter((s) => s.inPlan.length);
  const others = notSaved.filter((s) => !s.inPlan.length);
  const auto = toggleColors(p, autoDownloadPacks);
  const used = storage?.usage ?? saved.reduce((n, x) => n + x.bytes, 0);
  const quota = storage?.quota ?? 0;

  const v = {
    usedText: t('offline.used', { size: mb(used) }),
    quotaText: quota ? t('offline.of', { size: quota >= 1024 ** 3 ? ltrUnits(`${Math.round(quota / 1024 ** 3)} GB`) : mb(quota) }) : '',
    usedPct: quota ? `${Math.min(100, Math.max(0.5, (used / quota) * 100)).toFixed(1)}%` : '0.5%',
    saved: savedRows,
    noneSaved: loaded && savedRows.length === 0,
    groups: [
      ...(suggested.length ? [{ key: 'suggested', title: t('offline.suggested'), items: suggested.map(card) }] : []),
      ...(others.length ? [{ key: 'others', title: t(suggested.length ? 'offline.moreAreas' : 'offline.areas'), items: others.map(card) }] : []),
      ...(packsQ.isError && !error ? [{ key: 'offline', title: t('offline.youreOffline'), items: [] }] : []),
      ...(error ? [{ key: 'err', title: error.toUpperCase(), items: [] }] : []),
    ],
    autoPressed: auto.pressed,
    autoTrack: auto.track,
    autoKnob: auto.knob,
    autoText: t('offline.wifiOnly'),
    toggleAuto: () => set({ autoDownloadPacks: !autoDownloadPacks }),
  };
  return <Themed classic={OfflineView} deccan={DeccanOfflineView} kaach={KaachOfflineView} v={v} />;
}
