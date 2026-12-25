import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { sentence } from './text';

/**
 * Kaach Splash (design-kit/kaach reference 1-1): Shaniwar Wada at dusk, the pin tile, the name and its Marathi line.
 * The whole screen is one button; it also moves on by itself after 2 s (SplashScreen). No SOS: it is gone in 2 s,
 * and the next screen has it.
 */
export default function KaachSplashView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Splash');
  const line = mr.fixed('deccan.brand');

  return (
    <KaachScreen name="Splash" photo="wada" tabs={false} sos={false}>
      <button type="button" className="k-splash" onClick={v.go}>
        <span className="k-splash__tile k-glass" aria-hidden="true">
          <Icon name="pin" size={40} />
        </span>
        <span className="k-title k-on-photo">Pune Explorer</span>
        {line && (
          <span className="k-mr" lang="mr">
            {line}
          </span>
        )}
        <span className="k-splash__tag k-on-photo">{t('splash.tagline')}</span>
        <span className="k-splash__tap k-small">{sentence(t('splash.tap'))}</span>
      </button>
    </KaachScreen>
  );
}
