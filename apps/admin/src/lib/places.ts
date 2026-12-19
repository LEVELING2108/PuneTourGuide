import type { PlaceStatus, ReportKind } from './types';

/** A place's status in words; the colour only repeats it. */
export const STATUS_PILL: Record<PlaceStatus, { tone: 'ok' | 'warn' | 'mute'; text: string }> = {
  published: { tone: 'ok', text: 'Published' },
  draft: { tone: 'warn', text: 'Draft' },
  hidden: { tone: 'mute', text: 'Hidden' },
};

/** Minutes after midnight → "9:00 AM". */
export const clock = (m: number) => {
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** What people reported, in words. */
export const REPORT_WORDS: Record<ReportKind, string> = {
  hours: 'wrong hours',
  fee: 'wrong entry fee',
  closed: 'says it has closed',
  location: 'pin in the wrong spot',
  other: 'something else',
};

/** Which editor card a report is about, so the admin knows where to look. */
export const REPORT_WHERE: Record<ReportKind, string> = {
  hours: 'Opening hours',
  fee: 'Entry fee, under Basics',
  closed: 'Hide the place if it has closed for good',
  location: 'Location',
  other: 'Read the notes',
};

export const peopleText = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;
