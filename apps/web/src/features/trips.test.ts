import { describe, expect, it } from 'vitest';
import type { Trip } from '../api/itinerary';
import { tripDate, tripRoute, tripsByMonth, tripStats as stats, visitTime } from './trips';

/** Without the direction isolates that keep each piece whole in right-to-left text. */
const tripStats = (t: Trip) => stats(t).replace(/[\u2068\u2069]/g, '');

const trip = (id: number, startedAt: string, summary: Partial<Trip['summary']> = {}, names = ['Shaniwar Wada', 'Lal Mahal']): Trip => ({
  id,
  dayId: 1,
  dayNumber: 1,
  startedAt,
  endedAt: startedAt,
  endReason: 'complete',
  skipped: [],
  summary: { placesVisited: names.length, xpEarned: 40, km: 0.4, minutes: 190, ...summary },
  visits: names.map((name, i) => ({ placeId: i + 1, name, nameMr: null, category: 'Heritage', area: 'Kasba Peth', at: startedAt, xp: 20 })),
});

describe('trip history helpers', () => {
  it('groups by the month the trip started in Pune time', () => {
    // 31 Oct 20:00 UTC is already 1 Nov in Pune
    const t = [trip(3, '2026-10-31T20:00:00Z'), trip(2, '2026-10-20T05:00:00Z'), trip(1, '2026-09-03T05:00:00Z')];
    expect(tripsByMonth(t).map((g) => [g.month, g.items.map((x) => x.id)])).toEqual([
      ['November 2026', [3]],
      ['October 2026', [2]],
      ['September 2026', [1]],
    ]);
  });

  it('formats dates and times in Pune time', () => {
    expect(tripDate('2026-12-12T04:30:00Z')).toBe('Sat, 12 Dec');
    expect(visitTime('2026-12-12T04:30:00Z')).toMatch(/^10:00\s?am$/i);
  });

  it('lists what was measured, and the places in order', () => {
    expect(tripStats(trip(1, '2026-12-12T04:30:00Z'))).toBe('2 places · 0.4 km · 3 hr 10 min');
    expect(tripStats(trip(1, '2026-12-12T04:30:00Z', { km: 0, minutes: 0 }, ['Shaniwar Wada']))).toBe('1 place');
    expect(tripRoute(trip(1, '2026-12-12T04:30:00Z'))).toBe('Shaniwar Wada → Lal Mahal');
    expect(stats(trip(1, '2026-12-12T04:30:00Z'))).toContain('\u20680.4 km\u2069');
  });
});
