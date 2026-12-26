import { useCallback, useRef, useState } from 'react';
import { photoForKind } from '../../components/kaach';
import { Themed } from '../../components/Themed';
import { savePrefs } from '../../features/preferences';
import { placeLabel, usePlaces } from '../../features/places';
import { isRtl } from '../../i18n';
import { englishName, nativeName } from '../../i18n/names';
import { usePalette } from '../../lib/palette';
import { markOnboarded } from '../../stores/onboarding';
import { useSettingsStore } from '../../stores/settings';
import { useTheme } from '../../stores/theme';
import IntroView from '../../views/classic/Intro.view';
import DeccanIntroView from '../../views/deccan/DeccanIntro.view';
import KaachIntroView from '../../views/kaach/KaachIntro.view';

/** Kaach shows one real place of each of these on the first slide (the catalogue, never sample data). */
const SHOWCASE = ['Heritage', 'Temple', 'Fort'] as const;
/** The four built-in languages, as chips on the Kaach intro; the rest are in Settings. */
const INTRO_LANGS = ['en', 'mr', 'hi', 'gu'];

export default function IntroScreen() {
  const p = usePalette();
  const kaach = useTheme() === 'kaach';
  const language = useSettingsStore((s) => s.language);
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement | null>(null);

  const heritage = usePlaces({ category: SHOWCASE[0], limit: 1 }, kaach);
  const temple = usePlaces({ category: SHOWCASE[1], limit: 1 }, kaach);
  const fort = usePlaces({ category: SHOWCASE[2], limit: 1 }, kaach);

  const trackRef = useCallback((el: HTMLDivElement | null) => {
    track.current = el;
  }, []);

  const goTo = (n: number) => {
    const el = track.current;
    if (el?.scrollTo) el.scrollTo({ left: (isRtl() ? -n : n) * el.clientWidth, behavior: 'smooth' });
    else setI(n);
  };

  const v = {
    dots: [0, 1, 2].map((k) => ({
      w: k === i ? '22px' : '6px',
      bg: k === i ? (i === 2 ? '#A3281A' : p.ink) : p.dotOff,
    })),
    index: i,
    isLast: i === 2,
    notLast: i !== 2,
    trackRef,
    onSlide: (e: React.UIEvent<HTMLDivElement>) => {
      const el = e.currentTarget;
      const n = Math.max(0, Math.min(2, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
      if (n !== i) setI(n);
    },
    next: () => goTo(Math.min(2, i + 1)),
    goTo,
    // Leaving the intro (Skip, Get started, Log in) means it was seen
    done: markOnboarded,
    places: [heritage, temple, fort]
      .map((q) => q.data?.data[0])
      .filter((pl) => !!pl)
      .map((pl) => ({ id: pl.id, name: pl.name, nameMr: pl.nameMr, label: placeLabel(pl), photo: photoForKind(pl.kind, pl.category), href: `/place/${pl.id}` })),
    langs: [...INTRO_LANGS, ...(INTRO_LANGS.includes(language) ? [] : [language])].map((id) => ({
      id,
      label: nativeName(id),
      on: id === language,
      english: englishName(id),
      pick: () => void savePrefs({ language: id }).catch(() => undefined),
    })),
  };

  return <Themed classic={IntroView} deccan={DeccanIntroView} kaach={KaachIntroView} v={v} />;
}
