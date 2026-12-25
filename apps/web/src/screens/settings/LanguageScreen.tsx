import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { READY_LANGUAGES } from '../../i18n';
import { ENGLISH_NAMES, englishName, nativeName } from '../../i18n/names';
import { Themed } from '../../components/Themed';
import { useTheme } from '../../stores/theme';
import { MarathiNamesRow } from './MarathiNamesRow';
import { lastPosition } from '../../features/permissions';
import { savePrefs } from '../../features/preferences';
import { chipColors, toggleColors, usePalette } from '../../lib/palette';
import { useSettingsStore } from '../../stores/settings';
import LanguageView from '../../views/classic/Language.view';
import DeccanLanguageView from '../../views/deccan/DeccanLanguage.view';
import KaachLanguageView from '../../views/kaach/KaachLanguage.view';

const PRIMARY = [
  { id: 'en', native: 'English', english: 'Default', preview: 'Where to today?' },
  { id: 'mr', native: 'मराठी', english: 'Marathi', preview: 'आज कुठे जायचं?' },
  { id: 'hi', native: 'हिन्दी', english: 'Hindi', preview: 'आज कहाँ चलें?' },
  { id: 'gu', native: 'ગુજરાતી', english: 'Gujarati', preview: 'આજે ક્યાં જઈએ?' },
];

/** Other Indian languages from RoadSoS (ISO code → English name), in English alphabetical order. */
const MORE_LANGUAGES: [string, string][] = Object.entries(ENGLISH_NAMES)
  .filter(([id]) => !PRIMARY.some((l) => l.id === id))
  .sort((a, b) => a[1].localeCompare(b[1]));

/**
 * The state you are in, from your last known position (rough state boxes; Gujarat is checked
 * first because its box overlaps Maharashtra's north-west corner).
 */
function stateLanguage(): string | null {
  const p = lastPosition();
  if (!p.known) return null;
  if (p.lat >= 20.1 && p.lat <= 24.7 && p.lng >= 68.1 && p.lng <= 74.5) return 'gu';
  if (p.lat >= 15.6 && p.lat <= 22.1 && p.lng >= 72.6 && p.lng <= 80.9) return 'mr';
  return null;
}

export default function LanguageScreen() {
  const { t } = useTranslation();
  const p = usePalette();
  const { language, matchState, set } = useSettingsStore();
  const [expanded, setExpanded] = useState(false);

  const all: [string, string][] = [['en', 'English'], ['mr', 'Marathi'], ['hi', 'Hindi'], ['gu', 'Gujarati'], ...MORE_LANGUAGES];
  const ready = new Set(READY_LANGUAGES);
  const cur = PRIMARY.find((l) => l.id === language) ??
    (ready.has(language)
      ? { id: language, native: nativeName(language), english: englishName(language), preview: t('language.sample') }
      : { id: language, native: englishName(language), english: englishName(language), preview: t('language.moreSoon', { name: englishName(language) }) });
  const auto = toggleColors(p, matchState);

  const kaach = useTheme() === 'kaach';
  const v = {
    marathiNamesRow: kaach ? <MarathiNamesRow /> : null,
    langs: PRIMARY.map((l) => {
      const on = l.id === language;
      // Marathi, Hindi and Gujarati are drafts until a native speaker has checked them
      return { ...l, english: l.id === 'en' ? t('language.default') : `${t(`language.names.${l.id}`)} · ${t('language.beta')}`, key: l.id, checked: on ? 'true' : 'false', ring: on ? `7px solid ${p.primary}` : p.ringOff, pick: () => void savePrefs({ language: l.id }).catch(() => undefined) };
    }),
    // Languages without a translation file yet are shown, but not offered
    allLangs: all.map(([id, label]) =>
      ready.has(id)
        ? { label, key: id, on: id === language, ...chipColors(p, id === language), disabled: false, pick: () => void savePrefs({ language: id }).catch(() => undefined) }
        : { label, key: id, on: id === language, ...chipColors(p, id === language), disabled: true, pick: undefined }
    ),
    moreNote: t('language.comingSoon'),
    // Every translation is a draft until a native speaker has checked it
    draftNote: language !== 'en' && ready.has(language) ? t('language.draftNote') : '',
    collapsed: !expanded,
    expanded,
    expandedAttr: expanded ? 'true' : 'false',
    moreLabel: expanded ? t('language.fewer') : t('language.more'),
    chevron: expanded ? '-90deg' : '90deg',
    toggleMore: () => setExpanded(!expanded),
    preview: cur.preview,
    chosen: cur.native,
    previewFont: language === 'en' ? p.displayFont : "'Mukta', 'Mukta Vaani', 'Noto Sans Tamil', 'Noto Sans Telugu', 'Noto Sans Kannada', 'Noto Sans Malayalam', 'Noto Sans Bengali', 'Noto Sans Oriya', 'Noto Sans Gurmukhi', 'Noto Naskh Arabic', sans-serif",
    previewSize: language === 'en' ? '34px' : '30px',
    autoOn: matchState,
    autoPressed: auto.pressed,
    autoTrack: auto.track,
    autoKnob: auto.knob,
    toggleAuto: () => {
      const on = !matchState;
      set({ matchState: on });
      const lang = on ? stateLanguage() : null;
      if (lang && lang !== language) void savePrefs({ language: lang }).catch(() => undefined);
    },
  };
  return <Themed classic={LanguageView} deccan={DeccanLanguageView} kaach={KaachLanguageView} v={v} />;
}
