import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Themed } from '../../components/Themed';
import { savePrefs } from '../../features/preferences';
import { usePalette } from '../../lib/palette';
import { KAACH_PICKABLE } from '../../stores/kaach';
import { useThemeStore, type ThemeName } from '../../stores/theme';
import ThemeView from '../../views/classic/Theme.view';
import DeccanThemeView from '../../views/deccan/DeccanTheme.view';
import { KaachThemeCard } from './KaachThemeCard';

const CLASSIC_PRIMARY = '#0F4C42';
const DECCAN_PRIMARY = '#7A1F4E';
const KAACH_INK = '#0A0C0F';

/** App theme picker. "Apply" switches <html data-theme> and returns Home. */
export default function ThemeScreen() {
  const p = usePalette();
  const theme = useThemeStore((st) => st.theme);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [choice, setChoice] = useState<ThemeName>(theme);
  const c = choice === 'classic';
  const d = choice === 'deccan';
  const k = choice === 'kaach';
  const deccanUi = theme === 'deccan';
  // In the Deccan screen both cards highlight in Deccan plum (as in the mockup)
  const classicAccent = deccanUi ? DECCAN_PRIMARY : CLASSIC_PRIMARY;
  const classicShadowColor = deccanUi ? 'rgba(122,31,78,0.6)' : 'rgba(15,76,66,0.6)';

  const v = {
    classicChecked: c ? 'true' : 'false',
    deccanChecked: d ? 'true' : 'false',
    classicBd: c ? classicAccent : p.line,
    deccanBd: d ? DECCAN_PRIMARY : p.line,
    classicShadow: c ? `0 18px 30px -20px ${classicShadowColor}` : 'none',
    deccanShadow: d ? '0 18px 30px -20px rgba(122,31,78,0.6)' : 'none',
    classicRing: c ? `7px solid ${classicAccent}` : p.ringOff,
    deccanRing: d ? `7px solid ${DECCAN_PRIMARY}` : p.ringOff,
    pickClassic: () => setChoice('classic'),
    pickDeccan: () => setChoice('deccan'),
    chosen: t(`profile.${choice}`),
    applyHref: '/',
    applyBg: deccanUi ? DECCAN_PRIMARY : c ? CLASSIC_PRIMARY : d ? DECCAN_PRIMARY : 'var(--primary)',
    // Kaach is offered in dev builds until its screens are built (K1); someone already on Kaach always sees it
    kaachCard:
      KAACH_PICKABLE || theme === 'kaach' ? (
        <KaachThemeCard
          checked={k}
          onPick={() => setChoice('kaach')}
          bd={k ? (theme === 'kaach' ? p.ink : KAACH_INK) : p.line}
          ring={k ? `7px solid ${theme === 'kaach' ? p.ink : KAACH_INK}` : p.ringOff}
          shadow={k ? '0 18px 30px -20px rgba(0,0,0,0.6)' : 'none'}
        />
      ) : null,
    apply: (e: React.MouseEvent) => {
      e.preventDefault();
      // Applied at once on this phone; saved to the profile when logged in (TECH_DESIGN §9.10)
      void savePrefs({ theme: choice }).catch(() => undefined);
      navigate('/');
    },
  };
  return <Themed classic={ThemeView} deccan={DeccanThemeView} v={v} />;
}
