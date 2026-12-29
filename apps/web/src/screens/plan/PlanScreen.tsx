import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { itineraryApi } from '../../api/itinerary';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import i18n, { isRtl, ltrUnits, weekdayText } from '../../i18n';
import type { Stop } from '../../api/itinerary';
import { useConfirm } from '../../components/Confirm';
import { Themed } from '../../components/Themed';
import { placePicture } from '../../components/kaach';
import { useAccountRequired } from '../../features/account';
import { useContacts } from '../../features/contacts';
import { kmText, placeTone, usePlan, useRoutes } from '../../features/places';
import { namesText } from '../../features/live';
import { defaultDayId, useMoveStop, useOptimiseDay, useTickStop } from '../../features/plan';
import { serverSms } from '../../features/phoneSms';
import { isNoContacts, useTripShare } from '../../features/trip';
import { startButton } from '../../features/tripLogic';
import { useDayPacks, useRouteOffer } from '../../features/routePacks';
import { useStartDay, useTripRun, useTripStore } from '../../features/tripMode';
import { useLiveStore } from '../../features/live';
import { usePalette } from '../../lib/palette';
import { useFlash } from '../../lib/useFlash';
import { useIsLoggedIn } from '../../stores/auth';
import { usePlanStore } from '../../stores/plan';
import { useTheme } from '../../stores/theme';
import PlanView from '../../views/classic/Plan.view';
import DeccanPlanView from '../../views/deccan/DeccanPlan.view';
import KaachPlanView from '../../views/kaach/KaachPlan.view';
import { sentence } from '../../views/kaach/text';

function helpLine(s: Stop) {
  const h = s.place.hospital;
  const near = h ? [h.name, kmText(h.km)].filter(Boolean).join(' · ') : null;
  if (s.place.weakSignal) return near ? i18n.t('plan.weakNear', { near }) : i18n.t('plan.weakCheck');
  return near ?? i18n.t('common.helpOnMap');
}

export default function PlanScreen() {
  const theme = useTheme();
  const p = usePalette();
  const { t } = useTranslation();
  const deccan = theme === 'deccan';
  const navigate = useNavigate();
  const loggedIn = useIsLoggedIn();
  const plan = usePlan(loggedIn);
  const tick = useTickStop();
  const optimise = useOptimiseDay();
  const move = useMoveStop();
  const toast = useFlash(3100);
  const share = useTripShare();
  const startDay = useStartDay();
  const contacts = useContacts();
  const { ask, sheet } = useConfirm();
  const qc = useQueryClient();
  const routes = useRoutes();
  const offerPacks = useRouteOffer();
  const [routeBusy, setRouteBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  // The tab you last viewed or added to stays open when you come back from Explore
  const { dayId: remembered, setDay } = usePlanStore();

  useAccountRequired();

  const days = plan.data ?? [];
  const idx = Math.max(0, days.findIndex((d) => d.id === defaultDayId(days, remembered)));
  const day = days[idx];
  const otherDay = days[idx === 0 ? 1 : 0];
  const list = day?.stops ?? [];
  const earned = list.filter((s) => s.done).reduce((n, s) => n + s.place.xp, 0);
  const { run } = useTripRun(plan.data);
  const start = startButton(day, run);
  const runningHere = start.running;
  const left = list.filter((s) => !s.done).length;
  const dayPacks = useDayPacks(day);

  const nextIdx = list.findIndex((s) => !s.done);
  const stops = list.map((s, i) => {
    const d = s.done;
    const [clock, ampm] = s.time.split(' ');
    return {
      key: s.id,
      name: s.place.name,
      href: s.place.id ? `/place/${s.place.id}` : undefined,
      xp: deccan ? String(s.place.xp) : ltrUnits(`+${s.place.xp} XP`),
      time: deccan ? clock : ltrUnits(s.time),
      ampm,
      no: String(i + 1).padStart(2, '0'),
      // Kaach card: its own photo or an icon for its kind, "Stop 2", the next stop highlighted
      placeId: s.place.id,
      ...placePicture(s.place),
      stopText: `${sentence(t('plan.stop'))} ${i + 1}`,
      kLine: d ? `${t('common.done')} · ${ltrUnits(`+${s.place.xp} XP`)}` : helpLine(s),
      next: i === nextIdx,
      help: helpLine(s),
      tone: placeTone(s.place.category, theme),
      done: d,
      pressed: d ? 'true' : 'false',
      tickLabel: t(d ? 'plan.markNotVisited' : 'plan.markVisited', { name: s.place.name }),
      helpColor: s.place.weakSignal ? '#8A4A12' : p.muted,
      ring: d ? p.primary : p.stopRingOff,
      fill: d ? p.primary : p.surface,
      tick: d ? p.surface : p.stopRingOff,
      // Classic: a visited stop sits on a softer card; its text keeps full strength so it stays readable
      cardBg: d ? 'var(--bg)' : 'var(--surface)',
      line: i === list.length - 1 ? 'none' : 'block',
      moveLabel: otherDay ? t('plan.moveTo', { n: otherDay.day }) : '',
      moveAria: otherDay ? t('plan.moveAria', { name: s.place.name, n: otherDay.day }) : '',
      move: () => {
        if (!otherDay) return;
        move.mutate(
          { stopId: s.id, dayId: otherDay.id },
          {
            onSuccess: () => toast.flash(t('plan.moved', { name: s.place.name, day: t('common.day', { n: otherDay.day, weekday: weekdayText(otherDay.weekday) }) })),
            onError: (err) => toast.flash(err.message),
          }
        );
      },
      toggle: () =>
        tick.mutate(
          { stopId: s.id, done: !d },
          {
            onSuccess: (r) => {
              if (r.stampCollected) toast.flash(t('place.stampToast', { xp: r.xpAwarded }));
            },
            onError: (err) => toast.flash(err.message),
          }
        ),
    };
  });

  const tab = (i: number) => t('common.day', { n: days[i]?.day ?? i + 1, weekday: weekdayText((days[i]?.weekday ?? '').slice(0, 3)) }).replace(/ · $/, '');
  const trackOn = deccan ? '#C59A3A' : '#2FA58A';
  const trackOff = deccan ? '#4A3F37' : '#3A423F';

  const v = {
    stops,
    empty: !!day && list.length === 0,
    loading: plan.isLoading,
    emptyTitle: t(deccan ? 'plan.emptyDeccan' : 'common.nothingPlanned'),
    emptyText: t('plan.emptyText'),
    // Kaach empty plan (reference 6-4): load the first ready-made route into this empty day
    firstRoute: routes.data?.[0] ? t('plan.loadRoute', { name: routes.data[0].title }) : '',
    loadFirstRoute: async () => {
      const r = routes.data?.[0];
      if (!r || !day || routeBusy) return;
      setRouteBusy(true);
      try {
        await itineraryApi.fromRoute(r.id, day.id);
        await qc.invalidateQueries({ queryKey: ['itinerary'] });
        await qc.invalidateQueries({ queryKey: ['places'] });
        // Fort trips: get offline help now, while there is signal (as from Explore)
        await offerPacks(r, ask).catch(() => undefined);
      } catch (err) {
        toast.flash((err as Error).message);
      } finally {
        setRouteBusy(false);
      }
    },
    routeBusy,
    dayName: day ? weekdayText(day.weekday) : '',
    dayNo: day?.day ?? 0,
    dayTitle: day ? t('common.day', { n: day.day, weekday: weekdayText(day.weekday) }).replace(/\s*·\s*$/, '') : '',
    twoDays: days.length > 1,
    earned,
    xpTodayText: `+${earned} ${sentence(t('plan.xpToday'))}`,
    day1Label: tab(0),
    day2Label: tab(1),
    countText: list.length ? t('plan.left', { stops: t('common.stops', { count: list.length }), n: left }) : '',
    xpLabel: t('plan.xpEarned', { n: earned }),
    xp: `+${earned}`,
    segX: idx === 0 ? '0%' : isRtl() ? '-100%' : '100%',
    day1Color: idx === 0 ? p.onInk : p.muted,
    day2Color: idx === 1 ? p.onInk : p.muted,
    c1: idx === 0 ? p.onInk : p.muted,
    c2: idx === 1 ? p.onInk : p.muted,
    day1Pressed: idx === 0 ? 'true' : 'false',
    day2Pressed: idx === 1 ? 'true' : 'false',
    pickDay1: () => days[0] && setDay(days[0].id),
    pickDay2: () => days[1] && setDay(days[1].id),
    // Live trip sharing (TECH_DESIGN §9.6): texted link + location while the toggle is on
    sharing: share.on ? 'true' : 'false',
    sharePressed: share.on ? 'true' : 'false',
    trackBg: share.on ? trackOn : trackOff,
    knobLeft: share.on ? '24px' : '4px',
    knob: share.on ? '24px' : '4px',
    shareText: share.busy
      ? share.on
        ? t('plan.stopping')
        : t('plan.starting')
      : share.on
        ? share.status === 'reconnecting'
          ? t('plan.reconnecting')
          : share.texted
            ? t('plan.namesFollow', { names: namesText(share.sharedWith) })
            : t('plan.linkFollow')
        : t('trip.off'),
    toggleShare: () => {
      share
        .toggle()
        .then((r) => {
          const note = !r.on ? t('trip.stoppedSharing') : r.texted ? t('plan.sharedWith', { names: namesText(r.sharedWith ?? []) }) : r.handed === 'copied' ? t('trip.linkCopied') : r.handed === 'failed' ? t('trip.shareFailed') : null;
          if (note) toast.flash(note);
        })
        .catch((err) => {
          if (isNoContacts(err)) navigate('/settings/contacts/new');
          else toast.flash(err instanceof Error ? err.message : t('trip.couldNotShare'));
        });
    },
    // Trip mode (TECH_DESIGN §9.14): Start Day N → /trip
    showStart: start.show,
    // Offline help for days with weak-signal stops, just above Start Day
    dayPacks,
    saveDayPacks: async () => {
      if (!dayPacks) return;
      const failed = await dayPacks.save();
      if (failed) toast.flash(t('packs.saveFailed'));
    },
    startLabel: start.label,
    startMeta: start.meta,
    startBusy: starting ? 'true' : 'false',
    startDay: async () => {
      if (!day || starting) return;
      if (runningHere) return navigate('/trip');
      if (run && run.dayId !== day.id) {
        const yes = await ask({ title: t('plan.endAndStart', { a: run.dayNumber, b: day.day }), detail: t('plan.underWay', { n: run.dayNumber }), confirm: t('plan.startN', { n: day.day }) });
        if (!yes) return;
      }
      setStarting(true);
      try {
        await startDay(day);
        let notice: string | null = null;
        const names = (contacts.data ?? []).map((c) => c.name);
        // Server texts go to the saved contacts; from the phone, the person picks who gets the link
        const texts = serverSms();
        if ((names.length || !texts) && !useLiveStore.getState().trip) {
          const yes = await ask({
            title: texts ? t('plan.shareWithTitle', { names: namesText(names) }) : t('plan.shareTitle'),
            detail: t(texts ? 'plan.shareTextDetail' : 'plan.sharePhoneDetail'),
            confirm: t('plan.shareLive'),
            icon: 'share',
          });
          if (yes) {
            await share
              .toggle()
              .then((r) => {
                useTripStore.getState().set({ shareSession: r.on ? useLiveStore.getState().trip?.sessionId ?? null : null });
                if (r.handed === 'copied') notice = t('trip.linkCopied');
                if (r.handed === 'failed') notice = t('trip.shareFailed');
              })
              .catch(() => (notice = t('plan.shareDidntStart')));
          }
        }
        navigate('/trip', { state: notice ? { notice } : null });
      } catch (err) {
        toast.flash(err instanceof Error ? err.message : t('trip.couldNotStartDay'));
      } finally {
        setStarting(false);
      }
    },
    optLabel: t(optimise.isPending ? 'plan.optimising' : 'plan.optimise'),
    optBusy: optimise.isPending ? 'true' : 'false',
    showToast: toast.show,
    toastKey: toast.key,
    toastText: toast.text,
    optimise: () => {
      if (!day || optimise.isPending) return;
      optimise.mutate(day.id, {
        onSuccess: (r) =>
          toast.flash(
            r.minutesSaved > 0
              ? t(r.estimated ? 'plan.reorderedEst' : 'plan.reordered', { n: r.minutesSaved })
              : t('plan.bestOrder')
          ),
        onError: (err) => toast.flash(err.message),
      });
    },
  };
  return (
    <>
      <Themed classic={PlanView} deccan={DeccanPlanView} kaach={KaachPlanView} v={v} />
      {sheet}
    </>
  );
}
