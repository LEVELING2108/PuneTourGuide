import type { PlaceStatus } from './types';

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
