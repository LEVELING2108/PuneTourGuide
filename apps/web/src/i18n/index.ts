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

export default i18n;
