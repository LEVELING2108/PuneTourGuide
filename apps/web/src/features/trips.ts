import i18n, { dateLocale, ltrUnits } from '../i18n';
import type { Trip } from '../api/itinerary';
import { durText } from '../lib/geo';

const PUNE = 'Asia/Kolkata';

/** Trips (newest first) grouped by the month they started in Pune time: [{ month: "October 2026", items }]. */
export function tripsByMonth(trips: Trip[]) {
  const fmt = new Intl.DateTimeFormat(dateLocale(), { month: 'long', year: 'numeric', timeZone: PUNE });
  const groups: { month: string; items: Trip[] }[] = [];
  trips.forEach((t) => {
    const month = fmt.format(new Date(t.startedAt));
    const last = groups[groups.length - 1];
    if (last?.month === month) last.items.push(t);
    else groups.push({ month, items: [t] });
  });
  return groups;
}

/** "Sat 12 Dec" in Pune time. */
export const tripDate = (iso: string) =>
  new Date(iso).toLocaleDateString(dateLocale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: PUNE });

/** "Saturday 12 December 2026" in Pune time, for the trip page. */
export const tripLongDate = (iso: string) =>
  new Date(iso).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: PUNE });

/** "10:42 am" in Pune time. */
export const visitTime = (iso: string) =>
  ltrUnits(new Date(iso).toLocaleTimeString(dateLocale(), { hour: 'numeric', minute: '2-digit', timeZone: PUNE }));

/** Wraps text in a first-strong isolate, so "3.4 km" stays whole inside right-to-left text. */
const iso = (s: string) => `\u2068${s}\u2069`;

/** "4 places · 6.2 km · 3 hr 10 min", leaving out what wasn't measured. */
export function tripStats(t: Trip) {
  const s = t.summary;
  return [
    i18n.t('trips.places', { count: s.placesVisited }),
    s.km ? ltrUnits(`${s.km.toLocaleString(dateLocale())} km`) : '',
    s.minutes ? durText(s.minutes * 60) : '',
  ]
    .filter(Boolean)
    .map(iso)
    .join(' · ');
}

/** "Shaniwar Wada → Lal Mahal → Kasba Ganpati" (the line truncates on screen). */
export const tripRoute = (t: Trip) => t.visits.map((v) => v.name).join(' → ');
