import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { dateLocale, ltrUnits } from '../../i18n';
import { googlePhotoUrl, type Spot } from '../../api/google';
import { photoCredit, ratingText, useGoogleNearby, useGooglePlace } from '../../features/googlePlaces';
import { useConfirm } from '../../components/Confirm';
import { useDayPicker } from '../../components/DayPicker';
import { ButtonLink, placeBackdrop } from '../../components/kaach';
import { Themed } from '../../components/Themed';
import { nearParam, useCurrentPosition } from '../../features/location';
import { kmText, placeLabel, placeTone, shortKmText, travelText, useMarkVisited, useNearby, usePlace, useReportPlace, useRequireLogin, useTogglePlan, useToggleSave } from '../../features/places';
import { ReportSheet } from '../../components/ReportSheet';
import type { MyReport, PlaceSummary } from '../../api/places';
import type { NearbyCard } from '../../components/NearbyPlaces';
import { usePalette } from '../../lib/palette';
import { useFlash } from '../../lib/useFlash';
import { KaachStateScreen } from '../../views/kaach/KaachState';
import { useTheme } from '../../stores/theme';
import PlaceView from '../../views/classic/Place.view';
import DeccanPlaceView from '../../views/deccan/DeccanPlace.view';
import KaachPlaceView from '../../views/kaach/KaachPlace.view';
import { googlePlaceUrl } from '../../lib/googleMaps';

/** "8:00 AM - 6:30 PM" → "8 AM–6:30 PM" so it fits the 3-column fact row. */
// "9:00 AM - 5:30 PM" → "9 AM–5:30 PM"; each time stays whole and the line may wrap after the dash
const compactHours = (h: string) =>
  h
    .replace(/:00(?= ?[AP]M)/g, '')
    .replace(/ [-–] /g, '–')
    .replace(/ (?=[AP]M)/g, ' ')
    .replace(/–/g, '–​');

/** What happened to your own report on this place, in a line under "Report a problem". */
const reportLine = (r: MyReport | null | undefined, t: TFunction) => {
  if (!r) return null;
  if (r.status === 'open') return t('place.reportOpen', { kind: t(`place.reportKind.${r.kind}`) });
  if (r.status === 'fixed') return r.xp ? t('place.reportFixedXp', { xp: r.xp }) : t('place.reportFixed');
  return t('place.reportDismissed');
};

const visitText = (min: number | null, t: TFunction) =>
  !min ? t('common.checkLocally') : min < 60 ? t('units.min', { n: min }) : t('units.hr', { n: Math.round((min / 60) * 10) / 10 });

export default function PlaceScreen() {
  const { id } = useParams();
  const placeId = Number(id) || null;
  const theme = useTheme();
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const pos = useCurrentPosition();
  const place = usePlace(placeId, pos.known ? nearParam(pos) : undefined);
  const requireLogin = useRequireLogin();
  const toggleSave = useToggleSave();
  const togglePlan = useTogglePlan();
  const picker = useDayPicker();
  const confirm = useConfirm();
  const markVisited = useMarkVisited();
  const toast = useFlash(2500);
  const nearby = useNearby(placeId);
  // Live Google Maps extras: photo, rating, open now, side quests and food (absent when off, capped or offline)
  const google = useGooglePlace(placeId);
  const gNearby = useGoogleNearby(placeId);
  const [heroFailed, setHeroFailed] = useState<string | null>(null);
  const reportPlace = useReportPlace();
  const [reporting, setReporting] = useState(false);

  const d = place.data;
  const saved = !!d?.isSaved;
  const inPlan = !!d?.planStopId;
  const words = (d?.name ?? '').split(' ');
  const deccanSaved = theme === 'deccan';

  const card = (x: PlaceSummary): NearbyCard => {
    const added = x.planStopId !== null;
    return {
      key: x.id,
      name: x.name,
      label: placeLabel(x),
      tone: placeTone(x.category, theme),
      distance: x.km !== null ? t('common.away', { d: shortKmText(x.km) }) : '',
      travel: x.km !== null ? travelText(x.km) : '',
      status: x.openNow === null ? null : t(x.openNow ? 'common.openNow' : 'common.closedNow'),
      closed: x.openNow === false,
      href: `/place/${x.id}`,
      added,
      addLabel: t(added ? 'explore.removeLabel' : 'explore.addLabel', { name: x.name }),
      toggle: async () => {
        if (!requireLogin()) return;
        const dayId = added ? undefined : await picker.ask(t(theme === 'deccan' ? 'place.addToWhichDayDeccan' : 'explore.addToWhichDay'), x.name);
        if (dayId === null) return;
        togglePlan.mutate(
          { id: x.id, planStopId: x.planStopId, dayId },
          {
            onSuccess: (r) => toast.flash(r.added ? t('place.addedToDay', { day: r.dayText }) : t('place.removedFromPlan')),
            onError: (err) => toast.flash(err.message),
          }
        );
      },
    };
  };

  const g = google.data?.available ? google.data : null;
  const gn = gNearby.data?.available ? gNearby.data : null;
  const heroPhoto = g?.photo ? googlePhotoUrl(g.photo, 860) : null;
  const liveStatus = g?.openNow === true ? t('common.openNow') : g?.openNow === false ? t('common.closedNow') : null;

  const spotCard = (x: Spot): NearbyCard => ({
    key: x.googleId,
    name: x.name,
    label: x.type ?? t('place.place'),
    tone: 'var(--primary)',
    distance: x.km !== null ? t('common.away', { d: shortKmText(x.km) }) : '',
    travel: x.km !== null ? travelText(x.km) : '',
    status: x.openNow === null ? null : t(x.openNow ? 'common.openNow' : 'common.closedNow'),
    closed: x.openNow === false,
    href: `/spot/${encodeURIComponent(x.googleId)}`,
    photoUrl: x.photo ? googlePhotoUrl(x.photo, 336) : null,
    rating: ratingText(x.rating, x.ratingCount),
    done: !!x.visitedAt,
  });

  const visitedOn = d?.visitedAt ? new Date(d.visitedAt).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : null;

  const v = {
    visited: !!visitedOn,
    notVisited: !!d && !visitedOn,
    visitedText: visitedOn ? t('place.stampOn', { date: visitedOn }) : '',
    visitTitle: t('place.beenHere'),
    visitText: markVisited.isPending ? t('common.saving') : t('place.markVisited', { xp: d?.xp ?? 30 }),
    markVisited: async () => {
      if (!d || markVisited.isPending || !requireLogin()) return;
      const yes = await confirm.ask({
        title: t('place.didYouVisit', { name: d.name }),
        detail: t('place.visitDetail', { xp: d.xp }),
        confirm: t('place.yesVisited'),
      });
      if (!yes) return;
      markVisited.mutate(d.id, {
        onSuccess: (r) => toast.flash(r.stampCollected ? t('place.stampToast', { xp: r.xpAwarded }) : t('place.alreadyPassport')),
        onError: (err) => toast.flash(err.message),
      });
    },
    heroPhoto: heroPhoto && heroFailed !== heroPhoto ? heroPhoto : null,
    // Once Google has answered (or failed) and there's still no photo to show
    heroNote: !google.isPending && !(heroPhoto && heroFailed !== heroPhoto) ? t('place.noPhoto') : null,
    heroPhotoFailed: () => setHeroFailed(heroPhoto),
    heroCredit: heroPhoto && heroFailed !== heroPhoto ? photoCredit(g?.photo ?? null) : null,
    ratingLine: g ? [ratingText(g.rating, g.ratingCount), liveStatus].filter(Boolean).join(' · ') || null : null,
    nearbySections: [
      { key: 'places', title: t('place.alsoNearby'), items: (nearby.data?.places ?? []).map(card) },
      // Google's food row replaces ours when it's available (ours has only a handful of places)
      ...(gn?.food.length ? [] : [{ key: 'food', title: t('place.foodNearby'), items: (nearby.data?.food ?? []).map(card) }]),
    ],
    googleSections: gn
      ? [
          { key: 'quests', title: t('place.sideQuests'), items: gn.sideQuests.map(spotCard) },
          { key: 'gfood', title: t('place.foodNearby'), items: gn.food.map(spotCard) },
        ]
      : [],
    googleLoading: gNearby.isLoading,
    nearbyLoading: nearby.isLoading,
    nearbyEmpty: nearby.isSuccess ? t('place.nearbyEmpty') : null,
    nearbyMapHref: d?.lat != null && d?.lng != null ? `/map?layer=places&at=${d.lat.toFixed(4)},${d.lng.toFixed(4)}` : '/map?layer=places',
    back: (e: React.MouseEvent) => {
      if (window.history.length > 1) {
        e.preventDefault();
        navigate(-1);
      }
    },
    kicker: d ? [placeLabel(d), d.area].filter(Boolean).join(' · ').toUpperCase() : '',
    // Kaach: sentence case kicker, its kit photo, or a general one of Pune (when Google has none) and the id for the photo transition
    kickerText: d ? [placeLabel(d), d.area].filter(Boolean).join(', ') : '',
    kaachPhoto: placeBackdrop(d),
    inPlan,
    placeId,
    questCount: gn?.sideQuests.length ?? 0,
    foodCount: gn?.food.length || (nearby.data?.food.length ?? 0),
    name: d?.name ?? (place.isError ? t('place.notFound') : ''),
    titleA: words.length > 1 ? words.slice(0, -1).join(' ') : '',
    titleB: words[words.length - 1] ?? '',
    nameMr: d?.nameMr ?? '',
    description: (i18n.language === 'mr' && d?.descriptionMr) || (d?.description ?? (place.isError ? t('place.removedText') : '')),
    hours: d?.hours ? ltrUnits(compactHours(d.hours)) : t('common.checkLocally'),
    fee: d?.entryFee ?? t(d?.free ? 'common.free' : 'common.checkLocally'),
    visit: visitText(d?.visitMinutes ?? null, t),
    stampTop: d?.estYear && /^\d{4}$/.test(d.estYear) ? d.estYear : `+${d?.xp ?? 30}`,
    stampBottom: d?.estYear && /^\d{4}$/.test(d.estYear) ? t('place.est') : 'XP',
    hospitalName: d?.hospital?.name ?? t('common.helpNearby'),
    hospitalKm: d?.hospital?.km !== null && d?.hospital?.km !== undefined ? ` · ${kmText(d.hospital.km)}` : '',
    hospitalLine: d?.hospital ? `${d.hospital.name}${d.hospital.km !== null ? ` · ${kmText(d.hospital.km)}` : ''}` : t('common.seeHelpOnMap'),
    helpHref: '/map?layer=help',
    directionsHref: placeId ? `/directions?to=${placeId}` : '/directions',
    googleHref: g?.mapsUri ?? (d ? googlePlaceUrl(d) : ''),
    ctaLabel: t(inPlan ? 'place.inPlan' : 'place.addToPlan'),
    ctaLabelDeccan: t(inPlan ? 'place.inJourney' : 'place.addToJourney'),
    // XP comes once per place: no promise of it after the stamp is collected
    xpLabel: inPlan ? t('place.view') : visitedOn ? '' : ltrUnits(`+${d?.xp ?? 30} XP`),
    addToPlan: async (e: React.MouseEvent) => {
      if (inPlan || !d) return; // "In your plan" just opens the Plan tab
      e.preventDefault();
      if (!requireLogin()) return;
      const dayId = await picker.ask(t(theme === 'deccan' ? 'place.addToWhichDayDeccan' : 'explore.addToWhichDay'), d.name);
      if (dayId === null) return;
      togglePlan.mutate(
        { id: d.id, planStopId: null, dayId },
        {
          onSuccess: (r) => toast.flash(t('place.addedToDay', { day: r.dayText })),
          onError: (err) => toast.flash(err.message),
        }
      );
    },
    saveLabel: t(saved ? 'place.unsave' : 'place.save'),
    savePressed: saved ? 'true' : 'false',
    saveBg: saved ? (deccanSaved ? p.surface : p.onInk) : deccanSaved ? 'rgba(255,251,243,0.18)' : 'rgba(246,246,243,0.16)',
    saveFill: saved ? p.primary : 'none',
    saveStroke: saved ? p.primary : deccanSaved ? p.surface : p.onInk,
    reportLabel: t('place.reportProblem'),
    reportNote: reportLine(d?.myReport, t),
    // Stays while a report is open: another problem can be reported; a repeat of the same one keeps the first
    canReport: !!d,
    openReport: () => {
      if (!d || !requireLogin()) return;
      reportPlace.reset();
      setReporting(true);
    },
    showToast: toast.show,
    toastText: toast.text,
    toggleSave: () => {
      if (!d || !requireLogin()) return;
      toggleSave.mutate(
        { id: d.id, isSaved: saved },
        {
          onSuccess: () => toast.flash(t(!saved ? 'place.savedToast' : 'place.unsavedToast')),
          onError: (err) => toast.flash(err.message),
        }
      );
    },
  };
  // Kaach (reference 6-9): a removed or unknown place gets its own card instead of an empty place page
  if (theme === 'kaach' && place.isError && !d)
    return (
      <KaachStateScreen name="PlaceNotFound" photo="caves" backHref="/explore" icon="pin" title={t('place.notFound')} titleKey="place.notFound" text={t('place.removedText')}>
        <ButtonLink to="/explore">{t('states.backToExplore')}</ButtonLink>
      </KaachStateScreen>
    );
  return (
    <>
      <Themed classic={PlaceView} deccan={DeccanPlaceView} kaach={KaachPlaceView} v={v} />
      {picker.sheet}
      {confirm.sheet}
      {reporting && d && (
        <ReportSheet
          placeName={d.name}
          busy={reportPlace.isPending}
          error={reportPlace.error?.message ?? null}
          onClose={() => setReporting(false)}
          onSend={(kind, note) =>
            reportPlace.mutate(
              { placeId: d.id, kind, note },
              {
                onSuccess: () => {
                  setReporting(false);
                  toast.flash(t('place.reportThanks'));
                },
              }
            )
          }
        />
      )}
    </>
  );
}
