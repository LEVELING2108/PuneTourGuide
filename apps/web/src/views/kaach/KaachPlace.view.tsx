import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ButtonLink, Icon, Toast, heroStyle, placePhotoName, type PhotoKey } from '../../components/kaach';
import { NearbyPlaces } from '../../components/NearbyPlaces';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachSos } from './shell';
import { sentence } from './text';

const toNearby = () => document.getElementById('k-nearby')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/**
 * Kaach Place (design-kit/kaach reference 2-6): the place's photo (Google's when there is one, else its kit photo or
 * a general one of Pune) with a frosted sheet: name with its Marathi line, hours, entry and visit, help nearby and the two actions.
 */
export default function KaachPlaceView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Place');
  const photo = v.kaachPhoto as PhotoKey;
  const names = { name: v.name ?? '', nameMr: v.nameMr };
  const title = v.name ? mr.placeTitle(names) : v.name;
  const second = v.name ? mr.place(names) : null;
  // The photo that grew from the tapped thumbnail (Explore, Map) lands here
  const hero: CSSProperties = {
    ...heroStyle(photo),
    ...(v.heroPhoto ? { backgroundImage: `url("${v.heroPhoto}")`, backgroundPosition: 'center' } : {}),
    ...(v.placeId ? ({ viewTransitionName: placePhotoName(v.placeId) } as CSSProperties) : {}),
  };

  return (
    <div className="scr scr-kaach-Place" style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div className="k-screen k-app">
        <div className="k-photo k-place__photo" style={hero} aria-hidden="true" />
        {/* Hidden probe: if Google's photo fails, fall back to the kit photo */}
        {v.heroPhoto && <img src={v.heroPhoto} alt="" hidden onError={v.heroPhotoFailed} />}
        <div className="k-scrim k-scrim--sheet" aria-hidden="true" />

        <div className="k-app__body k-place__body" data-scroll="">
          <div className="k-app__top" style={{ justifyContent: 'space-between' }}>
            <Link to="/explore" onClick={v.back} className="k-tile k-glass" aria-label={t('common.back')}>
              <Icon name="back" size={20} />
            </Link>
            <button
              type="button"
              className={`k-tile k-glass${v.savePressed === 'true' ? ' k-main' : ''}`}
              onClick={v.toggleSave}
              aria-label={v.saveLabel}
              aria-pressed={v.savePressed === 'true'}
            >
              <Icon name="bookmark" size={20} />
            </button>
          </div>
          <div className="k-place__spacer">{v.heroCredit && <p className="k-small k-muted k-on-photo">{v.heroCredit}</p>}</div>

          <section className="k-glass k-frost k-sheet k-place__sheet" aria-labelledby="k-place-name">
            <div aria-hidden="true" className="k-place__handle" />
            {v.kickerText && <p className="k-small k-muted">{v.kickerText}</p>}
            <div>
              <h1 id="k-place-name" className="k-title k-title--sm" lang={title === v.name ? undefined : 'mr'}>
                {title}
              </h1>
              {second && (
                <p className="k-mr" lang={second === v.name ? 'en' : 'mr'}>
                  {second}
                </p>
              )}
            </div>
            {v.ratingLine && <p className="k-small k-muted">{v.ratingLine}</p>}

            <div className="k-place__facts">
              <div className="k-fact">
                <b>{v.hours}</b>
                <span className="k-small k-muted">{sentence(t('place.open'))}</span>
              </div>
              <div className="k-fact">
                <b>{v.fee}</b>
                <span className="k-small k-muted">{sentence(t('place.entry'))}</span>
              </div>
              <div className="k-fact">
                <b>{v.visit}</b>
                <span className="k-small k-muted">{sentence(t('place.visit'))}</span>
              </div>
            </div>

            {v.description && (
              <p dir="auto" style={{ lineHeight: 1.5 }}>
                {v.description}
              </p>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--k-2)' }}>
              {v.questCount > 0 && (
                <button type="button" className="k-chip k-glass" onClick={toNearby} style={{ height: 44 }}>
                  {t('place.sideQuests')} {v.questCount}
                </button>
              )}
              {v.foodCount > 0 && (
                <button type="button" className="k-chip k-glass" onClick={toNearby} style={{ height: 44 }}>
                  {t('place.foodNearby')} {v.foodCount}
                </button>
              )}
              <Link to={v.helpHref} className="k-chip k-glass k-done" style={{ height: 44 }}>
                <Icon name="hosp" size={16} />
                {v.hospitalLine}
              </Link>
            </div>

            {v.visited && (
              <div className="k-row k-row--plain">
                <span className="k-icon k-done" aria-hidden="true">
                  <Icon name="check" size={18} />
                </span>
                <span className="k-row__text">
                  <b>{t('place.visited')}</b>
                  <span className="k-small k-muted">{v.visitedText}</span>
                </span>
              </div>
            )}
            {v.notVisited && (
              <button
                type="button"
                className="k-row k-row--plain"
                onClick={v.markVisited}
                style={{
                  width: '100%',
                  textAlign: 'start',
                  font: 'inherit',
                  color: 'inherit',
                  background: 'none',
                  borderInline: 0,
                  borderBottom: 0,
                  cursor: 'pointer',
                }}
              >
                <span className="k-icon" aria-hidden="true">
                  <Icon name="flag" size={18} />
                </span>
                <span className="k-row__text">
                  <b>{v.visitTitle}</b>
                  <span className="k-small k-muted">{v.visitText}</span>
                </span>
              </button>
            )}

            <div id="k-nearby" className="k-place__nearby">
              <NearbyPlaces sections={v.nearbySections} loading={v.nearbyLoading} emptyText={v.nearbyEmpty} mapHref={v.nearbyMapHref} gutter={0} />
              <NearbyPlaces
                sections={v.googleSections}
                loading={v.googleLoading}
                loadingTitle={t('place.sideQuests')}
                emptyText={null}
                attribution={t('place.googleAttribution')}
                label={t('place.questsAndFood')}
                gutter={0}
              />
            </div>

            <div style={{ display: 'grid', gap: 'var(--k-1)' }}>
              {v.googleHref && (
                <a href={v.googleHref} target="_blank" rel="noreferrer" className="k-link">
                  {t('place.reviews')}
                </a>
              )}
              {v.reportNote && (
                <p role="status" className="k-small k-muted" style={{ textAlign: 'center' }}>
                  {v.reportNote}
                </p>
              )}
              {v.canReport && (
                <button
                  type="button"
                  className="k-link"
                  onClick={v.openReport}
                  style={{ background: 'none', border: 0, width: '100%', cursor: 'pointer', font: 'inherit' }}
                >
                  {v.reportLabel}
                </button>
              )}
            </div>
          </section>
        </div>

        <div className="k-app__cta k-place__cta">
          <ButtonLink to={v.directionsHref} variant="second" icon="nav">
            {t('common.directions')}
          </ButtonLink>
          <Link to="/plan" onClick={v.addToPlan} className="k-btn k-glass k-main">
            <Icon name={v.inPlan ? 'check' : 'plus'} size={18} />
            {v.ctaLabel}
          </Link>
        </div>
        {v.showToast && <Toast>{v.toastText}</Toast>}
        <KaachSos />
      </div>
    </div>
  );
}
