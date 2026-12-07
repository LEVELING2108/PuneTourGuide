import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

export const PRIMARY_LANGUAGES = ['en', 'mr', 'hi', 'gu'] as const;
export type UiLanguage = (typeof PRIMARY_LANGUAGES)[number];

/**
 * English ships with the app; the others load when chosen. Each is its own file in the build, so the
 * service worker keeps all of them for offline use (SOS works offline in your language).
 */
const LOADERS: Record<Exclude<UiLanguage, 'en'>, () => Promise<{ default: Record<string, unknown> }>> = {
  mr: () => import('./locales/mr.json'),
  hi: () => import('./locales/hi.json'),
  gu: () => import('./locales/gu.json'),
};

export const uiLanguage = (lang: string): UiLanguage => ((PRIMARY_LANGUAGES as readonly string[]).includes(lang) ? (lang as UiLanguage) : 'en');

/** Load a language's strings once (no-op for English or one already loaded). */
export async function loadLanguage(lang: string) {
  const ui = uiLanguage(lang);
  if (ui === 'en' || i18n.hasResourceBundle(ui, 'translation')) return;
  const mod = await LOADERS[ui]();
  i18n.addResourceBundle(ui, 'translation', mod.default, true, true);
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  partialBundledLanguages: true,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** Locale for dates and numbers. Digits stay 0-9 in every language, like the rest of the app. */
export const dateLocale = () => `${uiLanguage(i18n.language)}-IN-u-nu-latn`;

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
