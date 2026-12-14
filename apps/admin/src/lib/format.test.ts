import { ago, delta, duration, groupSecret, initials, niceMax, shortDay, when } from './format';

describe('format', () => {
  it('shows times in Pune time, with today and yesterday in words', () => {
    const now = new Date('2026-12-14T10:00:00Z'); // 15:30 in Pune
    expect(when('2026-12-14T06:44:00Z', now)).toBe('12:14');
    expect(when('2026-12-13T16:48:00Z', now)).toBe('Yest. 22:18');
    expect(when('2026-12-03T16:48:00Z', now)).toBe('3 Dec, 22:18');
    expect(when(null, now)).toBe('–');
    // 23:30 UTC on the 13th is already the 14th in Pune
    expect(when('2026-12-13T23:30:00Z', now)).toBe('05:00');
  });

  it('compares with the period before only when that is fair', () => {
    expect(delta(110, 100)).toEqual({ text: '+10%', up: true });
    expect(delta(90, 100)).toEqual({ text: '−10%', up: false });
    expect(delta(5, 0)).toEqual({ text: '+5', up: true });
    expect(delta(0, 0)).toBeNull();
    expect(delta(7, 7)).toEqual({ text: 'same', up: false });
    expect(delta(10, null)).toBeNull();
  });

  it('rounds chart axes up to a readable number', () => {
    expect(niceMax(1608)).toBe(2000);
    expect(niceMax(37)).toBe(40);
    expect(niceMax(3)).toBe(4);
    expect(niceMax(0)).toBe(4);
  });

  it('formats the small things', () => {
    expect(groupSecret('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP');
    expect(initials('Riya Kulkarni')).toBe('RK');
    expect(initials('Sourav')).toBe('S');
    expect(initials('')).toBe('?');
    expect(duration(93_784)).toBe('1 d 2 h');
    expect(duration(4000)).toBe('1 h 6 min');
    expect(shortDay('2026-12-07')).toBe('7 Dec');
    expect(ago(null)).toBe('Never');
    expect(ago(new Date(Date.now() - 5 * 60_000).toISOString())).toBe('5 min ago');
  });
});
