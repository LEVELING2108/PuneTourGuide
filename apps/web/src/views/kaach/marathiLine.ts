import { useEffect, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { loadLanguage } from '../../i18n';
import { placeSecondLine, showMarathiLine } from '../../components/kaach';
import { useKaachStore } from '../../stores/kaach';

/**
 * The small Marathi line under titles and place names (design-kit/kaach SPEC §3).
 * Titles use the Marathi translation of the same text from mr.json, so no Marathi lives in components.
 */
export function useMarathiLine(screen?: string) {
  const { i18n } = useTranslation();
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const showMarathiNames = useKaachStore((s) => s.marathiNames);
  const uiLang = (i18n.resolvedLanguage ?? i18n.language ?? 'en').split('-')[0];
  const prefs = { uiLang, showMarathiNames };
  const titlesWanted = showMarathiLine('screen-title', prefs, screen);
  const mrLoaded = i18n.hasResourceBundle('mr', 'translation');
  // Marathi strings load on demand unless Marathi is the app language; show the line once they arrive
  useEffect(() => {
    if (titlesWanted && !mrLoaded) loadLanguage('mr').then(rerender, () => undefined);
  }, [titlesWanted, mrLoaded]);
  return {
    /** Marathi for a translation key, or null when the line should not show. */
    title: (key: string, options?: Record<string, unknown>): string | null => {
      if (!titlesWanted || !mrLoaded) return null;
      if (typeof i18n.getResource('mr', 'translation', key) !== 'string') return null;
      const mr = i18n.getFixedT('mr')(key, options) as string;
      // The same as the title already on screen: no second line
      return mr !== i18n.t(key, options) ? mr : null;
    },
    /** Marathi for a title split over several keys (Classic shows "Discover" + "Pune"), joined the same way. */
    joined: (keys: string[]): string | null => {
      if (!titlesWanted || !mrLoaded) return null;
      if (keys.some((k) => typeof i18n.getResource('mr', 'translation', k) !== 'string')) return null;
      const mrT = i18n.getFixedT('mr');
      const mr = keys.map((k) => mrT(k) as string).join(' ');
      return mr !== keys.map((k) => i18n.t(k)).join(' ') ? mr : null;
    },
    /** A Marathi line kept as-is in every language file (the `deccan.*` decorations), e.g. the app's name in Marathi. */
    fixed: (key: string): string | null => (titlesWanted && i18n.exists(key) ? (i18n.t(key) as string) : null),
    /** The place name to show as the title: its Marathi name when the app is in Marathi and one is known. */
    placeTitle: (place: { name: string; nameMr?: string | null }): string => (uiLang === 'mr' && place.nameMr ? place.nameMr : place.name),
    /** Second line under a place name: its Marathi name (the English one when the app is in Marathi). Never repeats the title. */
    place: (place: { name: string; nameMr?: string | null }, marathiKind = ''): string | null => {
      if (!showMarathiLine('place-name', prefs, screen)) return null;
      const title = uiLang === 'mr' && place.nameMr ? place.nameMr : place.name;
      const line = placeSecondLine(place, marathiKind, uiLang);
      return line && line !== title ? line : null;
    },
  };
}
