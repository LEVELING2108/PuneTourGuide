import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import i18n, { ltrUnits } from '../../i18n';
import { sosApi } from '../../api/sos';
import type { Stop } from '../../api/itinerary';
import { ArrivalSheet } from '../../components/TripArrival';
import { useTripWatch } from '../../features/tripWatch';
import { useConfirm } from '../../components/Confirm';
import { DeccanOnly } from '../../components/Themed';
import { useAccountRequired } from '../../features/account';
import { lastPosition } from '../../features/permissions';
import { kmText, placeTone, usePlan } from '../../features/places';
import { namesText, useLiveStore } from '../../features/live';
import { closedNote, googleDayUrl, metres, nextStop, progress, stopNumber, travelGuess } from '../../features/tripLogic';
import { shareTrackLink, type Handed } from '../../features/phoneSms';
import { useStartDay, useTripActions, useTripRun, useTripStore } from '../../features/tripMode';
import { isNoContacts, useTripShare } from '../../features/trip';
import { googleDirectionsUrl } from '../../lib/googleMaps';
import { durText } from '../../lib/geo';
import { useFlash } from '../../lib/useFlash';
import { useTheme } from '../../stores/theme';
import { placeBackdrop } from '../../components/kaach';
import { useProfileSummary } from '../../features/profile';
import KaachTripView, { type KaachTripValues } from '../../views/kaach/KaachTrip.view';
import { sentence } from '../../views/kaach/text';

const css = `
@keyframes trip-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.trip .rise{animation:trip-rise .55s cubic-bezier(.2,.7,.2,1) both}
.trip .tap{transition:transform .15s}
.trip .tap:active{transform:scale(.97)}
@keyframes trip-toast{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.trip .toast{animation:trip-toast .3s ease both}
@media (prefers-reduced-motion:reduce){.trip .rise,.trip .toast{animation:none}}
`;

const IDLE_MS = 2 * 3600_000;

const kicker: CSSProperties = { fontSize: '11.5px', fontWeight: 600, letterSpacing: '0.16em', color: 'var(--muted)' };
const card: CSSProperties = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '22px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' };
const primaryBtn: CSSProperties = {
  flexShrink: 0,
  height: '52px',
  borderRadius: '26px',
  border: 'none',
  background: 'var(--primary)',
  color: 'var(--surface)',
  fontFamily: 'var(--font-body)',
  fontSize: '15px',
  fontWeight: 600,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  textDecoration: 'none',
  cursor: 'pointer',
};
const outlineBtn: CSSProperties = { ...primaryBtn, background: 'transparent', color: 'var(--ink)', border: '1px solid var(--line)' };
const textBtn: CSSProperties = { height: '40px', border: 'none', background: 'transparent', color: 'var(--muted)', fontFamily: 'var(--font-body)', fontSize: '13.5px', fontWeight: 600, cursor: 'pointer', padding: '0 4px' };

function Icon({ d, size = 17 }: { d: string[]; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d.map((p) => (
        <path key={p} d={p} />
      ))}
    </svg>
  );
}
const ICON = {
  back: ['M15 5l-7 7 7 7'],
  nav: ['M3 11l18-8-8 18-2-8-8-2z'],
  ext: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  check: ['M5 12l5 5L20 7'],
  share: ['M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7', 'M12 3v13', 'M7 8l5-5 5 5'],
};

function Note({ tone, children }: { tone: 'warn' | 'info'; children: ReactNode }) {
  const warn = tone === 'warn';
  return (
    <div role="status" style={{ borderRadius: '14px', padding: '10px 12px', fontSize: '12.5px', lineHeight: 1.45, background: warn ? '#FDF0E1' : 'color-mix(in srgb, var(--primary) 9%, var(--surface))', color: warn ? '#6E3A0E' : 'var(--ink)', border: `1px solid ${warn ? '#EBC9A0' : 'var(--line)'}` }}>
      {children}
    </div>
  );
}

const statusKey = { sent: 'trip.statusSent', failed: 'trip.statusFailed', queued: 'trip.statusQueued' } as const;
const QUEUED = 'queued' as const;
const statusColor = { sent: '#2FA58A', failed: 'var(--sos)', queued: 'var(--muted)' } as const;

/** What to say after sharing started: who got texts, or what the phone's share menu did. */
const sharedNote = (r: { texted?: boolean; sharedWith?: string[]; handed?: Handed }) =>
  r.texted
    ? i18n.t('trip.sendingTo', { names: namesText(r.sharedWith ?? []) })
    : r.handed === 'copied'
      ? i18n.t('trip.linkCopied')
      : r.handed === 'failed'
        ? i18n.t('trip.shareFailed')
        : r.handed === 'cancelled'
        ? i18n.t('trip.sharingOnTap')
        : null;

/** Trip mode (TECH_DESIGN §9.14): the day's next stop, arrival, progress, live share and the day's summary. Both themes. */
export default function TripScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const loggedIn = useAccountRequired();
  const navigate = useNavigate();
  const plan = usePlan(loggedIn);
  const { run, day, queued, loading } = useTripRun(plan.data);
  const finished = useTripStore((s) => s.finished);
  const lastMoveAt = useTripStore((s) => s.lastMoveAt);
  const shareSession = useTripStore((s) => s.shareSession);
  const actions = useTripActions();
  const startDay = useStartDay();
  const share = useTripShare();
  const liveTrip = useLiveStore((s) => s.trip);
  const { ask, sheet } = useConfirm();
  const toast = useFlash(3200);
  const profile = useProfileSummary();
  const kaach = theme === 'kaach';
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  const stops = day?.stops ?? [];
  const skipped = run?.skipped ?? [];
  const next = run ? nextStop(stops, skipped) : null;
  const prog = progress(stops, skipped);
  const xpToday = stops.filter((s) => s.done).reduce((n, s) => n + s.place.xp, 0);
  const watch = useTripWatch(next);

  // A message from the Plan tab (e.g. sharing did not start)
  const notice = (useLocation().state as { notice?: string } | null)?.notice;
  useEffect(() => {
    if (notice) toast.flash(notice);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const delivery = useQuery({
    queryKey: ['delivery', liveTrip?.sessionId],
    queryFn: () => sosApi.tripDelivery(liveTrip!.sessionId),
    enabled: !!liveTrip?.texted,
    refetchInterval: (q) => (q.state.data?.contacts.some((c) => c.status === 'queued') || !q.state.data ? 4000 : false),
  });

  const visit = async (stop: Stop) => {
    watch.dismiss();
    const r = await actions.visit(stop.id);
    const name = stop.place.name;
    toast.flash(r.synced ? (r.stamp ? t('trip.visitedStamp', { name, xp: r.xp }) : t('trip.visitedPlain', { name })) : t('trip.visitedOffline', { name }));
  };

  const skip = async (stop: Stop, undo = false) => {
    const r = await actions.skip(stop.id, !undo);
    const name = stop.place.name;
    toast.flash(t(undo ? 'trip.backOnList' : r.synced ? 'trip.skippedName' : 'trip.skippedOffline', { name }));
  };

  const endDay = async (reason: 'user' | 'complete') => {
    if (reason === 'user') {
      const left = prog.left;
      const yes = await ask({
        title: t('trip.endTitle'),
        detail: [left ? t('trip.leftToVisit', { count: left }) : '', shareSession && liveTrip?.sessionId === shareSession ? t('trip.liveStops') : ''].filter(Boolean).join(' ') || undefined,
        confirm: t('trip.endDay'),
      });
      if (!yes) return;
    }
    setBusy(true);
    try {
      await actions.end(reason);
    } finally {
      setBusy(false);
    }
  };

  const toggleShare = () =>
    share
      .toggle()
      .then((r) => {
        useTripStore.getState().set({ shareSession: r.on ? useLiveStore.getState().trip?.sessionId ?? null : null });
        const note = r.on ? sharedNote(r) : t('trip.stoppedSharing');
        if (note) toast.flash(note);
      })
      .catch((err) => {
        if (isNoContacts(err)) navigate('/settings/contacts/new');
        else toast.flash(err instanceof Error ? err.message : t('trip.couldNotShare'));
      });

  const sendYourself = async () => {
    if (!liveTrip) return;
    const r = await shareTrackLink(liveTrip.sessionId);
    if (r === 'copied') toast.flash(t('trip.linkCopied'));
    if (r === 'failed') toast.flash(t('trip.shareFailed'));
  };

  // Kaach (design-kit/kaach references 3-4 and 3-6): the same values and handlers, drawn by KaachTripView
  const kBase = {
    loadingText: t('trip.loading'),
    showToast: toast.show,
    toastText: toast.text,
    overlays: (
      <>
        {watch.arrived && <ArrivalSheet stop={watch.arrived} onVisit={() => void visit(watch.arrived!)} onLater={watch.dismiss} />}
        {sheet}
      </>
    ),
    photo: next ? placeBackdrop(next.place) : 'wada',
  };
  const kLoading = <KaachTripView v={{ ...kBase, state: 'loading' }} />;

  const shell = (children: ReactNode) => (
    <div className={`scr scr-${theme}-Trip trip`} style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', background: 'var(--bg)', fontFamily: 'var(--font-body)', color: 'var(--ink)' }}>
      <style href="trip" precedence="screens">{css}</style>
      <DeccanOnly>
        <svg width="100%" height="10" aria-hidden="true" style={{ position: 'absolute', top: 0, insetInlineStart: 0, zIndex: 1 }}>
          <defs>
            <pattern id="trip-zari" width="12" height="10" patternUnits="userSpaceOnUse">
              <rect width="12" height="10" fill="var(--gold)" />
              <path d="M0 10 L6 2 L12 10 Z" fill="var(--primary)" />
            </pattern>
          </defs>
          <rect width="100%" height="10" fill="url(#trip-zari)" />
        </svg>
      </DeccanOnly>
      <div data-scroll="" style={{ position: 'absolute', inset: 0, overflowY: 'auto', overflowX: 'hidden', paddingBottom: 'calc(var(--sab) + 32px)' }}>
        <div style={{ padding: 'calc(var(--sb) + 14px) 24px 0', display: 'flex', flexDirection: 'column', gap: '18px' }}>{children}</div>
      </div>
      {toast.show && (
        <div key={toast.key} className="toast" role="status" style={{ position: 'absolute', insetInlineStart: '24px', insetInlineEnd: '24px', bottom: 'calc(var(--sab) + 24px)', padding: '13px 16px', borderRadius: '16px', background: 'var(--ink)', color: 'var(--bg)', fontSize: '13px', boxShadow: '0 16px 30px -14px rgba(0,0,0,0.5)', zIndex: 5 }}>
          {toast.text}
        </div>
      )}
      {watch.arrived && <ArrivalSheet stop={watch.arrived} onVisit={() => void visit(watch.arrived!)} onLater={watch.dismiss} />}
      {sheet}
    </div>
  );

  const header = (title: string, sub: string) => (
    <div className="rise" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
      <Link to="/plan" aria-label={t('trip.back')} style={{ width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon d={ICON.back} />
      </Link>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
        <div style={kicker}>{sub}</div>
        <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '32px', fontWeight: 400, lineHeight: 1 }}>{title}</h1>
      </div>
    </div>
  );

  if (!loggedIn) return kaach ? kLoading : shell(<div style={{ fontSize: '13.5px', color: 'var(--muted)' }}>{t('trip.loading')}</div>);
  if (!run && !finished && !loading) return <Navigate to="/plan" replace />;

  // ── Day finished: summary ───────────────────────────────────────
  if (!run && finished?.summary) {
    const s = finished.summary;
    const days = plan.data ?? [];
    const following = days.find((d) => d.day === finished.dayNumber + 1 && d.stops.some((x) => !x.done));
    const hours = durText(s.minutes * 60);
    if (kaach) {
      const ended = days.find((d) => d.day === finished.dayNumber);
      const date = ended?.date ? new Date(ended.date).toLocaleDateString(i18n.resolvedLanguage, { day: 'numeric', month: 'short' }) : '';
      const leave = () => useTripStore.getState().set({ finished: null });
      const kv: KaachTripValues = {
        ...kBase,
        state: 'done',
        photo: 'parvati',
        statsLine: [
          `${s.placesVisited} ${t('trip.placesVisited', { count: s.placesVisited })}`,
          s.km ? `${s.km} ${t('trip.kmBetween')}` : '',
          `${hours} ${t('trip.outExploring')}`,
        ]
          .filter(Boolean)
          .join(', '),
        endedAuto: finished.endReason === 'auto',
        xpEarned: s.xpEarned,
        rankLine: profile.loggedIn ? [profile.levelName, profile.toNextText].filter(Boolean).join(', ') : '',
        // The day's stamps: the places ticked that day, by their Marathi name when there is one
        stamps: (ended?.stops ?? [])
          .filter((x) => x.done)
          .map((x) => ({ key: x.id, name: x.place.nameMr || x.place.name, mr: !!x.place.nameMr, date })),
        busy,
        following: following
          ? {
              label: `${t('plan.startN', { n: following.day })} · ${t('plan.places', { count: following.stops.length })}`,
              start: async () => {
                setBusy(true);
                try {
                  await startDay(following);
                } catch (err) {
                  toast.flash(err instanceof Error ? err.message : t('trip.couldNotStartDay'));
                } finally {
                  setBusy(false);
                }
              },
            }
          : null,
        leave,
        seeAll: s.placesVisited > 0,
      };
      return <KaachTripView v={kv} />;
    }
    const stat = (value: string, label: string) => (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: '34px', lineHeight: 1 }}>{value}</span>
        <span style={{ fontSize: '12px', opacity: 0.75 }}>{label}</span>
      </div>
    );
    return shell(
      <>
        {header(t('trip.dayDone', { n: finished.dayNumber }), t(finished.endReason === 'auto' ? 'trip.endedAuto' : 'trip.summary'))}
        <div className="rise" style={{ background: 'var(--ink)', color: 'var(--bg)', borderRadius: '24px', padding: '22px 20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
          {stat(String(s.placesVisited), t('trip.placesVisited', { count: s.placesVisited }))}
          {stat(`+${s.xpEarned}`, t('trip.xpEarned'))}
          {stat(s.km ? `${s.km}` : '–', t('trip.kmBetween'))}
          {stat(hours, t('trip.outExploring'))}
        </div>
        {finished.endReason === 'auto' && <Note tone="info">{t('trip.endedAutoNote')}</Note>}
        {following ? (
          <button
            className="rise tap"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await startDay(following);
              } catch (err) {
                toast.flash(err instanceof Error ? err.message : t('trip.couldNotStartDay'));
              } finally {
                setBusy(false);
              }
            }}
            style={primaryBtn}
          >
            {`${t('plan.startN', { n: following.day })} · ${t('plan.places', { count: following.stops.length })}`}
          </button>
        ) : null}
        <Link to="/plan" className="rise tap" onClick={() => useTripStore.getState().set({ finished: null })} style={outlineBtn}>
          {t('trip.back')}
        </Link>
        {s.placesVisited > 0 && (
          <Link
            to="/profile/trips"
            className="rise"
            onClick={() => useTripStore.getState().set({ finished: null })}
            style={{ alignSelf: 'center', fontSize: '13.5px', fontWeight: 600, color: 'var(--primary)', textDecoration: 'none', padding: '8px' }}
          >
            {t('trip.seeAll')}
          </Link>
        )}
      </>
    );
  }

  if (!run) return kaach ? kLoading : shell(<div style={{ fontSize: '13.5px', color: 'var(--muted)' }}>{t('trip.loading')}</div>);

  // ── Trip under way ──────────────────────────────────────────────
  const here = watch.here ?? (lastPosition().known ? lastPosition() : null);
  const away = next && here && next.place.lat != null && next.place.lng != null ? metres(here, { lat: next.place.lat, lng: next.place.lng }) : null;
  const closed = next ? closedNote(next.place) : null;
  const remaining = stops.filter((s) => !s.done && !skipped.includes(s.id));
  const dayLink = googleDayUrl(remaining);
  const idle = lastMoveAt != null && now - lastMoveAt > IDLE_MS;
  const pct = prog.total ? Math.round(((prog.done + prog.skipped) / prog.total) * 100) : 0;

  if (kaach) {
    const where = next ? [next.place.area, away != null ? travelGuess(away) : next.place.lat == null ? t('trip.noMapLocation') : t('trip.findingLocation')].filter(Boolean).join(' · ') : '';
    const hasPin = !!next && next.place.lat != null && next.place.lng != null;
    const contacts = liveTrip?.texted ? (delivery.data?.contacts ?? liveTrip.sharedWith.map((name) => ({ name, status: QUEUED }))) : [];
    const kv: KaachTripValues = {
      ...kBase,
      state: 'trip',
      kicker: next ? t('trip.stopOf', { n: stopNumber(stops, next), total: stops.length }) : t('trip.allDone'),
      hasNext: !!next,
      nextName: next?.place.name,
      nextNameMr: next?.place.nameMr,
      nextHref: next?.place.id ? `/place/${next.place.id}` : undefined,
      facts: where,
      notes: [
        ...(queued > 0 ? [{ text: t('trip.queuedNote') }] : []),
        ...(idle ? [{ text: t('trip.idle'), endDay: true }] : []),
        ...(closed ? [{ text: closed }] : []),
        ...(next?.place.weakSignal ? [{ text: t('trip.weakNote'), weak: true }] : []),
      ],
      // Weak signal at the next stop (reference 6-8): help on the map first, with the hospital distance only when it is known
      helpFirst: next?.place.weakSignal
        ? { sub: next.place.hospital?.km != null ? t('home.hospital', { km: kmText(next.place.hospital.km) }) : t('map.weakOnWay') }
        : null,
      progressText: [t('plan.visitedOf', { done: prog.done, total: prog.total }), prog.skipped ? t('trip.skippedN', { n: prog.skipped }) : ''].filter(Boolean).join(' · '),
      xpText: ltrUnits(`+${xpToday} XP`),
      pct,
      directionsHref: hasPin ? `/directions/${next!.id}?trip=1` : null,
      googleHref: hasPin ? googleDirectionsUrl({ lat: next!.place.lat!, lng: next!.place.lng! }, away != null && away < 1500 ? 'walk' : 'auto') : null,
      imHereText: next ? t('trip.imHere', { xp: next.place.xp }) : '',
      visitNext: () => next && void visit(next),
      skipNext: () => next && void skip(next),
      allDoneText: t(prog.skipped ? 'trip.youVisitedSkipped' : 'trip.youVisited', { done: prog.done, total: prog.total, skipped: prog.skipped }),
      busy,
      finishDay: () => void endDay('complete'),
      endDay: () => void endDay('user'),
      liveOn: !!liveTrip,
      shareBusy: share.busy,
      liveText: liveTrip?.texted && liveTrip.sharedWith.length ? t('directions.canSee', { names: namesText(liveTrip.sharedWith) }) : t(liveTrip ? 'trip.linkFollow' : 'trip.off'),
      toggleShare,
      contacts: contacts.map((c) => ({ name: c.name, status: t(statusKey[c.status]), failed: c.status === 'failed' })),
      someFailed: !!delivery.data?.contacts.some((c) => c.status === 'failed'),
      sendYourself: liveTrip ? () => void sendYourself() : undefined,
      sendLabel: t(liveTrip?.texted ? 'trip.sendYourself' : 'trip.shareLink'),
      todayLabel: sentence(t('trip.today', { count: stops.length })),
      stops: stops.map((s) => {
        const isSkipped = !s.done && skipped.includes(s.id);
        return {
          key: s.id,
          name: s.place.name,
          sub: s.done ? t('trip.visited') : isSkipped ? t('trip.skipped') : next?.id === s.id ? t('trip.next') : ltrUnits(s.time),
          done: s.done,
          skipped: isSkipped,
          next: next?.id === s.id,
          undo: isSkipped ? () => void skip(s, true) : undefined,
        };
      }),
      dayLink: dayLink
        ? { url: dayLink.url, label: dayLink.more ? t('trip.openNextN', { count: dayLink.count }) : t(remaining.length > 1 ? 'trip.openWholeDay' : 'place.openInGoogle') }
        : null,
    };
    return <KaachTripView v={kv} />;
  }

  return shell(
    <>
      {header(next ? t('trip.stopOf', { n: stopNumber(stops, next), total: stops.length }) : t('trip.allDone'), t('trip.onYourWay', { n: run.dayNumber }))}

      <div className="rise" style={{ background: 'var(--ink)', color: 'var(--bg)', borderRadius: '22px', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', fontSize: '13px' }}>
          <span>{[t('plan.visitedOf', { done: prog.done, total: prog.total }), prog.skipped ? t('trip.skippedN', { n: prog.skipped }) : ''].filter(Boolean).join(' · ')}</span>
          <span style={{ fontWeight: 600, color: 'var(--gold)' }}>{ltrUnits(`+${xpToday} XP`)}</span>
        </div>
        <div style={{ height: '6px', borderRadius: '3px', background: 'color-mix(in srgb, var(--bg) 18%, transparent)', overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '6px', borderRadius: '3px', background: 'var(--gold)', transition: 'width .4s' }} />
        </div>
      </div>

      {queued > 0 && <Note tone="info">{t('trip.queuedNote')}</Note>}
      {idle && (
        <Note tone="warn">
          {t('trip.idle')}{' '}
          <button onClick={() => void endDay('user')} style={{ ...textBtn, height: 'auto', color: '#6E3A0E', textDecoration: 'underline', padding: 0 }}>
            {t('trip.endDay')}
          </button>
        </Note>
      )}

      {next ? (
        <div className="rise" style={{ ...card, padding: 0, overflow: 'hidden' }}>
          <div style={{ height: '8px', background: placeTone(next.place.category, theme) }} />
          <div style={{ padding: '4px 18px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={kicker}>{t('trip.nextStop')}</div>
              {next.place.id ? (
                <Link to={`/place/${next.place.id}`} style={{ fontFamily: 'var(--font-display)', fontSize: '28px', lineHeight: 1.05, color: 'var(--ink)', textDecoration: 'none' }}>
                  {next.place.name}
                </Link>
              ) : (
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '28px', lineHeight: 1.05 }}>{next.place.name}</div>
              )}
              <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
                {[next.place.area, away != null ? travelGuess(away) : next.place.lat == null ? t('trip.noMapLocation') : t('trip.findingLocation')].filter(Boolean).join(' · ')}
              </div>
            </div>
            {closed && <Note tone="warn">{closed}</Note>}
            {next.place.weakSignal && <Note tone="warn">{t('trip.weakNote')}</Note>}
            {next.place.lat != null && next.place.lng != null && (
              <div style={{ display: 'flex', gap: '10px' }}>
                <Link to={`/directions/${next.id}?trip=1`} className="tap" style={{ ...primaryBtn, flex: 1 }}>
                  <Icon d={ICON.nav} />
                  {t('common.directions')}
                </Link>
                <a href={googleDirectionsUrl({ lat: next.place.lat, lng: next.place.lng }, away != null && away < 1500 ? 'walk' : 'auto')} target="_blank" rel="noreferrer" className="tap" style={{ ...outlineBtn, flex: 1 }}>
                  Google Maps
                  <Icon d={ICON.ext} size={15} />
                </a>
              </div>
            )}
            <button className="tap" onClick={() => void visit(next)} style={outlineBtn}>
              <Icon d={ICON.check} />
              {t('trip.imHere', { xp: next.place.xp })}
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('trip.askOnArrival')}</span>
              <button onClick={() => void skip(next)} style={textBtn}>
                {t('trip.skip')}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rise" style={card}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '28px', lineHeight: 1.05 }}>{t('trip.thatsTheDay')}</div>
          <div style={{ fontSize: '13px', color: 'var(--muted)' }}>{t(prog.skipped ? 'trip.youVisitedSkipped' : 'trip.youVisited', { done: prog.done, total: prog.total, skipped: prog.skipped })}</div>
          <button className="tap" disabled={busy} onClick={() => void endDay('complete')} style={primaryBtn}>
            {t(busy ? 'trip.finishing' : 'trip.finishDay')}
          </button>
        </div>
      )}

      <div className="rise" style={{ background: 'var(--ink)', color: 'var(--bg)', borderRadius: '22px', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <div style={{ fontSize: '14.5px', fontWeight: 600 }}>{t('trip.liveTrip')}</div>
            <div style={{ fontSize: '12.5px', opacity: 0.7 }}>{t(liveTrip ? (liveTrip.texted ? 'trip.contactsFollow' : 'trip.linkFollow') : 'trip.off')}</div>
          </div>
          <button onClick={toggleShare} disabled={share.busy} aria-pressed={liveTrip ? 'true' : 'false'} style={{ height: '36px', padding: '0 14px', borderRadius: '18px', border: '1px solid color-mix(in srgb, var(--bg) 30%, transparent)', background: 'transparent', color: 'var(--bg)', fontFamily: 'var(--font-body)', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
            {share.busy ? '…' : t(liveTrip ? 'trip.stop' : 'trip.share')}
          </button>
        </div>
        {liveTrip && (
          <>
            {liveTrip.texted && (delivery.data?.contacts ?? liveTrip.sharedWith.map((name) => ({ name, status: QUEUED }))).map((c) => (
              <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span>{c.name}</span>
                <span style={{ fontWeight: 600, color: statusColor[c.status] }}>{t(statusKey[c.status])}</span>
              </div>
            ))}
            {delivery.data?.contacts.some((c) => c.status === 'failed') && (
              <div style={{ fontSize: '12.5px', color: '#F3B4A8' }}>{t('trip.someFailed')}</div>
            )}
            <button className="tap" onClick={() => void sendYourself()} style={{ ...primaryBtn, height: '44px', background: 'var(--bg)', color: 'var(--ink)', fontSize: '14px' }}>
              <Icon d={ICON.share} size={16} />
              {t(liveTrip.texted ? 'trip.sendYourself' : 'trip.shareLink')}
            </button>
          </>
        )}
      </div>

      <div className="rise" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ ...kicker, marginBottom: '6px' }}>{t('trip.today', { count: stops.length })}</div>
        {stops.map((s, i) => {
          const isSkipped = !s.done && skipped.includes(s.id);
          const isNext = next?.id === s.id;
          return (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0', borderBottom: i === stops.length - 1 ? 'none' : '1px solid var(--line)' }}>
              <span aria-hidden="true" style={{ width: '28px', height: '28px', flexShrink: 0, borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 600, background: s.done ? 'var(--primary)' : isNext ? 'var(--ink)' : 'transparent', color: s.done || isNext ? 'var(--surface)' : 'var(--muted)', border: s.done || isNext ? 'none' : '1px solid var(--line)' }}>
                {s.done ? <Icon d={ICON.check} size={14} /> : i + 1}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '14.5px', fontWeight: 600, color: s.done || isSkipped ? 'var(--muted)' : 'var(--ink)', textDecoration: isSkipped ? 'line-through' : 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.place.name}</div>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{s.done ? t('trip.visited') : isSkipped ? t('trip.skipped') : isNext ? t('trip.next') : ltrUnits(s.time)}</div>
              </div>
              {isSkipped && (
                <button onClick={() => void skip(s, true)} style={textBtn}>
                  {t('trip.undo')}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {dayLink && (
        <a href={dayLink.url} target="_blank" rel="noreferrer" className="rise tap" style={outlineBtn}>
          {dayLink.more ? t('trip.openNextN', { count: dayLink.count }) : t(remaining.length > 1 ? 'trip.openWholeDay' : 'place.openInGoogle')}
          <Icon d={ICON.ext} size={15} />
        </a>
      )}
      <button className="rise" disabled={busy} onClick={() => void endDay('user')} style={{ ...textBtn, alignSelf: 'center', color: 'var(--sos)' }}>
        {t('trip.endDay')}
      </button>
    </>
  );
}
