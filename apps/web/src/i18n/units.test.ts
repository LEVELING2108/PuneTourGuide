import { afterAll, describe, expect, it } from 'vitest';
import { kmText } from '../features/places';
import { sosText } from '../features/phoneSms';
import { mb } from '../features/offline';
import { durText } from '../lib/geo';
import i18n, { loadLanguage, ltrUnits, RTL_LANGUAGES } from './index';
import { isolateUnits } from './units';

/** Shows the invisible marks as [ ] */
const show = (s: string | null) => s?.replace(/\u2066/g, '[').replace(/\u2069/g, ']');

afterAll(() => i18n.changeLanguage('en'));

describe('numbers with units', () => {
  it.each([
    ['72 KB استعمال ہوا', '[72 KB] استعمال ہوا'],
    ['11:30 AM · قلعہ', '[11:30 AM] · قلعہ'],
    ['8\u00a0AM–\u200b6:30\u00a0PM', '[8\u00a0AM–\u200b6:30\u00a0PM]'],
    ['نشان لگائیں · +30 XP', 'نشان لگائیں · [+30 XP]'],
    ['1,260 XP', '[1,260 XP]'],
    ['2.4 km · 200 m دور', '[2.4 km] · [200 m] دور'],
    ['10–15 km', '[10–15 km]'],
    ['دن 2 · 40 اسپتال', 'دن 2 · 40 اسپتال'],
    ['Day 1 Mon, 5 min', 'Day 1 Mon, 5 min'],
  ])('%s', (text, want) => {
    expect(show(isolateUnits(text))).toBe(want);
    // Wrapping twice changes nothing: helpers and translated strings can both apply it
    expect(isolateUnits(isolateUnits(text))).toBe(isolateUnits(text));
  });

  it.each(RTL_LANGUAGES)('%s: helpers and translated strings keep the order', async (lang) => {
    await loadLanguage(lang);
    await i18n.changeLanguage(lang);
    expect(show(mb(72 * 1024))).toBe('[72 KB]');
    expect(show(kmText(2.4))).toBe('[2.4 km]');
    expect(show(i18n.t('offline.used', { size: mb(72 * 1024) }))).toContain('[72 KB]');
    expect(show(i18n.t('visited.xpFrom', { xp: 60 }))).toContain('[60 XP]');
  });

  // A translated unit is right to left itself, so "8 منٹ" already reads in order; wrapping it would put the number last
  it.each(RTL_LANGUAGES)('%s: durations in words are not wrapped', async (lang) => {
    await loadLanguage(lang);
    await i18n.changeLanguage(lang);
    for (const text of [durText(480), durText(3900), i18n.t('common.walk', { n: 8 })]) {
      expect(text).toMatch(/\d/);
      expect(text).not.toMatch(/[\u2066-\u2069]/);
    }
  });

  it.each(['en', 'mr', 'ml'])('%s is left alone', async (lang) => {
    await loadLanguage(lang);
    await i18n.changeLanguage(lang);
    expect(ltrUnits('72 KB')).toBe('72 KB');
    expect(i18n.t('visited.xpFrom', { xp: 60 })).not.toMatch(/[\u2066\u2069]/);
  });

  it('never reaches the SOS text message', async () => {
    await loadLanguage('ur');
    await i18n.changeLanguage('ur');
    const text = sosText({ link: 'https://example.test/t/1', at: { lat: 18.5195, lng: 73.8553 }, hospital: { name: 'KEM Hospital', km: 1.2 }, medical: null });
    expect(text).toContain('KEM Hospital (1.2 km)');
    expect(text).not.toMatch(/[\u2066-\u2069]/);
  });
});
