import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import { isolateUnits } from './units';

/**
 * English ships with the app; every other language is a file in ./locales and loads when chosen.
 * Adding a language = adding its file (same keys as en.json, checked by locales.test.ts).
 * Marathi, Hindi and Gujarati are saved on every phone with the app, so SOS works offline in them from the
 * first visit; any other language is saved for offline use once it has been chosen (see vite.config.ts and sw.ts).
 */
const FILES = import.meta.glob<{ default: Record<string, unknown> }>(['./locales/*.json', '!./locales/en.json']);
const LOADERS: Record<string, () => Promise<{ default: Record<string, unknown> }>> = Object.fromEntries(
  Object.entries(FILES).map(([path, load]) => [path.replace(/^.*\/(\w+)\.json$/, '$1'), load])
);

/** Languages the app is translated into. */
export const READY_LANGUAGES: readonly string[] = ['en', ...Object.keys(LOADERS).sort()];
/** Languages saved with the app itself (the others are saved once chosen). */
export const BUILT_IN_LANGUAGES = ['en', 'mr', 'hi', 'gu'] as const;
export type UiLanguage = string;

/** The language the app shows for a chosen one: itself if translated, otherwise English. */
export const uiLanguage = (lang: string): UiLanguage => (READY_LANGUAGES.includes(lang) ? lang : 'en');

/** Load a language's strings once (no-op for English or one already loaded). */
export async function loadLanguage(lang: string) {
  const ui = uiLanguage(lang);
  if (ui === 'en' || i18n.hasResourceBundle(ui, 'translation')) return;
  const mod = await LOADERS[ui]();
  i18n.addResourceBundle(ui, 'translation', mod.default, true, true);
}

/** For text shown on screen that isn't a translated string: leaves it alone unless the app is right to left. Never for SMS. */
export const ltrUnits = (s: string) => (isRtl() ? isolateUnits(s) : s);

i18n
  .use(initReactI18next)
  // Every translated string gets the same treatment, so new strings need nothing extra
  .use({ type: 'postProcessor', name: 'ltrUnits', process: (value: unknown) => (typeof value === 'string' ? ltrUnits(value) : value) })
  .init({
    resources: { en: { translation: en } },
    partialBundledLanguages: true,
    lng: 'en',
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    postProcess: ['ltrUnits'],
  });

/** Languages written right to left (the layout mirrors for them). */
export const RTL_LANGUAGES: readonly string[] = ['ur', 'sd', 'ks'];
/** Text direction of the language the app shows (a chosen RTL language without a translation shows English, left to right). */
export const textDir = (lang: string): 'rtl' | 'ltr' => (RTL_LANGUAGES.includes(uiLanguage(lang)) ? 'rtl' : 'ltr');
/** Is the app laid out right to left now. */
export const isRtl = () => textDir(i18n.language) === 'rtl';
// <html dir> follows the language on screen, so the layout and the strings always switch together
i18n.on('languageChanged', (lang) => {
  if (typeof document !== 'undefined') document.documentElement.dir = textDir(lang);
});

/** Locale for dates and numbers. Digits stay 0-9 in every language, like the rest of the app. */
// Sindhi in India defaults to Devanagari in Intl; the app writes it in Arabic script
const SCRIPT: Record<string, string> = { sd: 'sd-Arab' };
export const dateLocale = () => {
  const ui = uiLanguage(i18n.language);
  return `${SCRIPT[ui] ?? ui}-IN-u-nu-latn`;
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** The server's English weekday ("Monday" or "Mon") in the chosen language, long or short to match. */
export function weekdayText(name: string) {
  const i = WEEKDAYS.indexOf(name.slice(0, 3));
  if (i < 0 || uiLanguage(i18n.language) === 'en') return name;
  // 1 Jan 2024 was a Monday
  const style = name.length > 3 ? 'long' : 'short';
  return new Intl.DateTimeFormat(dateLocale(), { weekday: style, timeZone: 'UTC' }).format(Date.UTC(2024, 0, 1 + i));
}

export default i18n;
