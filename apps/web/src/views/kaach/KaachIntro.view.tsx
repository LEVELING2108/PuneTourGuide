import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, Title, photoBackground, type PhotoKey } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';

type Place = { id: number; name: string; nameMr: string | null; label: string; photo: PhotoKey; href: string };
type Lang = { id: string; label: string; english: string; on: boolean; pick: () => void };

const SLIDES = [
  { label: 'intro.s1', title: ['intro.t1a', 'intro.t1b'], text: 'intro.p1' },
  { label: 'intro.s2', title: ['intro.t2a', 'intro.t2b', 'intro.t2c'], text: 'intro.p2' },
  { label: 'intro.s3', title: ['intro.t3a', 'intro.t3b'], text: 'intro.p3' },
] as const;

/**
 * Kaach Intro (design-kit/kaach reference 1-2): three swipeable slides over the fort photo, real places from the
 * catalogue on the first, language chips, then Get started and Log in. Leaving by any link marks the intro as seen.
 */
export default function KaachIntroView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Intro');
  const places = (v.places ?? []) as Place[];
  const langs = (v.langs ?? []) as Lang[];
  const index = (v.index ?? 0) as number;

  return (
    <KaachScreen
      name="Intro"
      photo="fort"
      tabs={false}
      footer={
        <div className="k-app__cta k-intro__foot">
          <div className="k-intro__langs" role="group" aria-label={t('language.title')}>
            {langs.map((l) => (
              <button key={l.id} type="button" className="k-chip k-glass" lang={l.id} aria-pressed={l.on} aria-label={l.english === l.label ? l.label : `${l.label} (${l.english})`} onClick={l.pick}>
                {l.label}
              </button>
            ))}
          </div>
          <div className="k-intro__dots">
            {SLIDES.map((s, n) => (
              <button key={s.label} type="button" aria-label={t(s.label)} aria-current={n === index ? 'step' : undefined} onClick={() => v.goTo(n)} />
            ))}
          </div>
          <Link to="/permissions" className="k-btn k-glass k-main" onClick={v.done}>
            {t('intro.start')}
          </Link>
          <Link to="/login" className="k-link k-intro__login" onClick={v.done}>
            {t('auth.logIn')}
          </Link>
        </div>
      }
    >
      <div className="k-app__top">
        <span style={{ flex: 1 }} />
        <Link to="/permissions" className="k-chip k-glass" onClick={v.done}>
          {t('intro.skip')}
        </Link>
      </div>

      <div ref={v.trackRef} onScroll={v.onSlide} className="k-intro__track" tabIndex={0} role="region" aria-label={t('intro.region')}>
        {SLIDES.map((s, n) => (
          <section key={s.label} className="k-intro__slide" aria-label={t(s.label)}>
            <Title as={n === 0 ? 'h1' : 'h2'} mr={mr.joined([...s.title])}>
              <span className="k-on-photo">{s.title.map((k) => t(k)).join(' ')}</span>
            </Title>
            {n === 0 && places.length > 0 ? (
              <div className="k-intro__places">
                {places.map((pl) => (
                  <Link key={pl.id} to={pl.href} className="k-row k-glass" onClick={v.done}>
                    <div className="k-thumb" style={{ width: 46, height: 46, backgroundImage: photoBackground(pl.photo) }} aria-hidden="true" />
                    <span className="k-row__text">
                      <b>{mr.placeTitle(pl)}</b>
                      <span className="k-small k-muted">{pl.label}</span>
                    </span>
                    <span className="k-muted" aria-hidden="true">
                      <Icon name="chev" size={18} />
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="k-intro__text k-on-photo">{t(s.text)}</p>
            )}
            {n === 1 && (
              <span className="k-pill k-glass">
                <Icon name="route" size={16} />
                {t('intro.ordered')}
              </span>
            )}
            {n === 2 && (
              <div className="k-intro__pills">
                <span className="k-pill k-glass">
                  <Icon name="share" size={16} />
                  {t('intro.liveShared')}
                </span>
                <span className="k-pill k-glass">
                  <Icon name="download" size={16} />
                  {t('intro.offline')}
                </span>
              </div>
            )}
          </section>
        ))}
      </div>
    </KaachScreen>
  );
}
