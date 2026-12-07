import type { usersApi } from '../api/auth';
import i18n, { dateLocale } from '../i18n';

export type Stamp = Awaited<ReturnType<typeof usersApi.stamps>>['stamps'][number];

/** "3 forts · 2 temples · 1 museum", most visited first. */
export function categoryText(stamps: Stamp[]) {
  const counts = new Map<string, number>();
  stamps.forEach((s) => counts.set(s.category, (counts.get(s.category) ?? 0) + 1));
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([c, n]) => (i18n.exists(`visited.cat.${c}_one`) ? i18n.t(`visited.cat.${c}`, { count: n }) : `${n} ${c.toLowerCase()}`))
    .join(' · ');
}

/** Stamps (newest first) grouped by month in Pune time: [{ month: "October 2026", items }]. */
export function byMonth(stamps: Stamp[]) {
  const fmt = new Intl.DateTimeFormat(dateLocale(), { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const groups: { month: string; items: Stamp[] }[] = [];
  stamps.forEach((s) => {
    const month = fmt.format(new Date(s.collectedAt));
    const last = groups[groups.length - 1];
    if (last?.month === month) last.items.push(s);
    else groups.push({ month, items: [s] });
  });
  return groups;
}

/** "12 Oct" in Pune time. */
export const visitDate = (iso: string) =>
  new Date(iso).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
