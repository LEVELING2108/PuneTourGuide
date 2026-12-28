import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { SpotDetail } from '../../api/google';
import { Button, Icon, Toast, heroStyle } from '../../components/kaach';
import { KaachSos } from './shell';
import { sentence } from './text';

export type KaachSpotValues = {
  loading: boolean;
  message: string | null;
  spot: SpotDetail | null;
  hero: string | null;
  heroCredit: string | null;
  heroFailed: () => void;
  rating: string | null;
  status: string | null;
  closed: boolean;
  visitedOn: string | null;
  visitPending: boolean;
  markVisited: () => void;
  directions: string | null;
  back: (e: React.MouseEvent) => void;
  showToast: boolean;
  toastText: string;
};

/** Kaach Spot (design-kit/kaach reference 2-7): a Google side quest on its photo (else the Sinhagad mist), +XP for going. */
export default function KaachSpotView({ v }: { v: KaachSpotValues }) {
  const { t } = useTranslation();
  const s = v.spot;
  const photo: CSSProperties = v.hero ? { backgroundImage: `url("${v.hero}")`, backgroundPosition: 'center' } : heroStyle('mist');

  return (
    <div className="scr scr-kaach-Spot" style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div className="k-screen k-app">
        <div className="k-photo k-place__photo" style={photo} aria-hidden="true" />
        {v.hero && <img src={v.hero} alt="" hidden onError={v.heroFailed} />}
        <div className="k-scrim k-scrim--sheet" aria-hidden="true" />

        <div className="k-app__body k-place__body" data-scroll="">
          <div className="k-app__top">
            <Link to="/explore" onClick={v.back} className="k-tile k-glass" aria-label={t('common.back')}>
              <Icon name="back" size={20} />
            </Link>
          </div>
          <div className="k-place__spacer">{v.heroCredit && <p className="k-small k-muted k-on-photo">{v.heroCredit}</p>}</div>

          <section className="k-glass k-frost k-sheet k-place__sheet" aria-labelledby="k-spot-name">
            {v.loading && <p className="k-muted">{t('common.loading')}</p>}
            {v.message && (
              <div role="alert" style={{ display: 'grid', gap: 'var(--k-2)' }}>
                <h1 id="k-spot-name" className="k-title k-title--sm">
                  {t('spot.sideQuest')}
                </h1>
                <p className="k-muted">{v.message}</p>
              </div>
            )}
            {s && (
              <>
                <span className="k-pill k-glass k-warn" style={{ justifySelf: 'start' }}>
                  <Icon name="star" size={16} />
                  {`${sentence(t('spot.kicker'))}${s.type ? ` · ${s.type}` : ''}`}
                </span>
                <h1 id="k-spot-name" className="k-title k-title--sm">
                  {s.name}
                </h1>
                {(v.rating || v.status) && (
                  <p className="k-small" style={{ fontWeight: 500 }}>
                    {v.rating && <span className="k-warn">{v.rating}</span>}
                    {v.rating && v.status && <i className="k-sep" aria-hidden="true" />}
                    {v.status && <span style={{ color: v.closed ? 'var(--k-paper-2)' : 'var(--k-ok-soft)' }}>{v.status}</span>}
                  </p>
                )}
                {s.address && <p className="k-small k-muted">{s.address}</p>}

                {s.hours.length > 0 && (
                  <div className="k-row k-row--plain" style={{ alignItems: 'flex-start' }}>
                    <span className="k-icon" aria-hidden="true">
                      <Icon name="clock" size={18} />
                    </span>
                    <span className="k-row__text">
                      <b>{sentence(t('spot.hours'))}</b>
                      {s.hours.map((h) => (
                        <span key={h} className="k-small k-muted" style={{ display: 'block' }}>
                          {h}
                        </span>
                      ))}
                    </span>
                  </div>
                )}

                {v.visitedOn && (
                  <div className="k-row k-row--plain">
                    <span className="k-icon k-done" aria-hidden="true">
                      <Icon name="check" size={18} />
                    </span>
                    <span className="k-row__text">
                      <b>{t('spot.questDone')}</b>
                      <span className="k-small k-muted">{v.visitedOn}</span>
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 'var(--k-2)' }}>
                  {v.directions && (
                    <a href={v.directions} target="_blank" rel="noreferrer" className="k-btn k-glass">
                      <Icon name="nav" size={18} />
                      {t('common.directions')}
                    </a>
                  )}
                  {s.mapsUri && (
                    <a href={s.mapsUri} target="_blank" rel="noreferrer" className="k-btn k-glass">
                      {t('place.openInGoogle')}
                    </a>
                  )}
                </div>
                <p className="k-small k-muted">{t('spot.attribution')}</p>
              </>
            )}
          </section>
        </div>

        {s && !v.visitedOn && (
          <div className="k-app__cta">
            <Button icon="check" onClick={v.markVisited} disabled={v.visitPending}>
              {v.visitPending ? t('common.saving') : t('spot.markQuest', { xp: s.xp })}
            </Button>
          </div>
        )}
        {v.showToast && <Toast>{v.toastText}</Toast>}
        <KaachSos />
      </div>
    </div>
  );
}
