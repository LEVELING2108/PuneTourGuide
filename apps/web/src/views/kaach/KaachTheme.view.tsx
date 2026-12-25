import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, PHOTOS, Segmented, Title } from '../../components/kaach';
import { useKaachStore, type LighterGlass } from '../../stores/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';

/** Previews of the other two themes: their own colours, as the kit's reference shows them. */
const SWATCH = {
  deccan: 'linear-gradient(160deg, #8A2E5C 0%, #C0603A 55%, #E2A93B 100%)',
  classic: 'linear-gradient(160deg, #EEF1EA 0%, #8DB7A3 55%, #1F6B55 100%)',
} as const;

/** Kaach App theme (design-kit/kaach reference 5-7): three cards, the chosen one ringed white with a tick, then Use. */
export default function KaachThemeView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Theme');
  const lighterGlass = useKaachStore((s) => s.lighterGlass);
  const setLighterGlass = useKaachStore((s) => s.setLighterGlass);
  const cards = [
    { id: 'kaach', name: t('profile.kaach'), sub: t('theme.kaachSub'), beta: true, pick: v.pickKaach },
    { id: 'deccan', name: t('profile.deccan'), sub: t('theme.deccanSub'), beta: false, pick: v.pickDeccan },
    { id: 'classic', name: t('profile.classic'), sub: t('theme.classicSub'), beta: false, pick: v.pickClassic },
  ] as const;

  return (
    <KaachScreen
      name="Theme"
      photo="wada"
      tabs={false}
      footer={
        <div className="k-app__cta">
          <Link to={v.applyHref} onClick={v.apply} className="k-btn k-glass k-main">
            {t('theme.use', { name: v.chosen })}
          </Link>
        </div>
      }
    >
      <div className="k-app__top">
        <Link to="/settings" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <Title mr={mr.title('profile.appTheme')}>{t('profile.appTheme')}</Title>

      <div role="radiogroup" aria-label={t('profile.appTheme')} style={{ display: 'grid', gap: 'var(--k-3)' }}>
        {cards.map((c) => {
          const on = v.choice === c.id;
          return (
            <button key={c.id} type="button" role="radio" aria-checked={on} className="k-row k-glass k-theme-card" onClick={c.pick}>
              <span
                className="k-thumb"
                aria-hidden="true"
                style={{ width: 64, height: 76, background: c.id === 'kaach' ? `url(${PHOTOS.wada.webp}) ${PHOTOS.wada.position} / cover no-repeat` : SWATCH[c.id] }}
              />
              <span className="k-row__text">
                <b>
                  {c.name}
                  {c.beta && <span className="k-pill k-glass k-theme-card__beta">{t('language.beta')}</span>}
                </b>
                <span className="k-small k-muted">{c.sub}</span>
              </span>
              {on && <Icon name="check" size={22} />}
            </button>
          );
        })}
      </div>

      {v.choice === 'kaach' && (
        <div className="k-glass k-card" style={{ display: 'grid', gap: 'var(--k-2)' }}>
          <b id="k-lighter">{t('theme.lighterGlass')}</b>
          <Segmented<LighterGlass>
            label={t('theme.lighterGlass')}
            value={lighterGlass}
            onChange={setLighterGlass}
            options={[
              { value: 'auto', label: t('theme.lighterAuto') },
              { value: 'on', label: t('theme.lighterOn') },
              { value: 'off', label: t('theme.lighterOff') },
            ]}
          />
          <span className="k-small k-muted">{t('theme.lighterGlassHint')}</span>
        </div>
      )}
      <p className="k-small k-on-photo">{t('theme.intro')}</p>
    </KaachScreen>
  );
}
