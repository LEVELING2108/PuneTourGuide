import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ButtonLink, Icon, Segmented, Title, photoBackground, type PhotoKey } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachSos, KaachTabs } from './shell';
import { growFrom } from './text';

type PlaceRowV = { key: number; name: string; href: string; meta: string; photo: PhotoKey };
type HelpRowV = { key: string; name: string; meta: string; medical: boolean; callHref: string; callLabel: string; isCall: boolean };
type Layer = 'places' | 'route' | 'help';

/** Kaach Map (design-kit/kaach references 2-4 and 2-5): dark map, Places / My route / Help, a frosted sheet. */
export default function KaachMapView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Map');
  const layer: Layer = v.sheetHelp ? 'help' : v.sheetRoute ? 'route' : 'places';
  const pick = (l: Layer) => (l === 'places' ? v.pickPlaces() : l === 'route' ? v.pickRoute() : v.showHelp());
  const placeRows = v.placeRows as PlaceRowV[];
  const helpRows = v.helpRows as HelpRowV[];

  return (
    <div className="scr scr-kaach-Map" style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div className="k-screen k-app">
        {v.mapNode}
        <div className="k-map__top">
          <div className="k-app__top" style={{ padding: 0, paddingInlineEnd: 96 }}>
            <label className="k-search k-glass k-smoke">
              <Icon name="search" size={20} />
              <input
                type="search"
                enterKeyHint="search"
                aria-label={t('map.search')}
                placeholder={t('map.search')}
                value={v.q}
                onChange={v.onQuery}
                onKeyDown={v.onSearch}
              />
            </label>
          </div>
          <Segmented<Layer>
            label={t('map.mapLabel')}
            value={layer}
            onChange={pick}
            options={[
              { value: 'places', label: t('map.places') },
              { value: 'route', label: t('map.myRoute') },
              { value: 'help', label: t('common.helpNearby') },
            ]}
          />
        </div>

        <section
          className="k-glass k-frost k-map__sheet"
          aria-label={layer === 'help' ? t('map.helpNear') : layer === 'route' ? t('map.todaysRoute') : t('map.placesNear')}
        >
          {layer === 'places' && (
            <>
              <div className="k-head">
                <Title as="h2" small mr={mr.title('map.placesNear')}>
                  {t('map.placesNear')}
                </Title>
                {v.placesCount && <span className="k-small k-muted">{v.placesCount}</span>}
              </div>
              {v.noPlaces && <p className="k-muted">{t('map.noPlaces')}</p>}
              {placeRows.map((r) => (
                <Link key={r.key} to={r.href} viewTransition onClick={growFrom(r.key)} className="k-row k-row--plain">
                  <div className="k-thumb" style={{ width: 46, height: 46, backgroundImage: photoBackground(r.photo) }} aria-hidden="true" />
                  <span className="k-row__text">
                    <b>{r.name}</b>
                    <span className="k-small k-muted">{r.meta}</span>
                  </span>
                  <Icon name="chev" size={18} />
                </Link>
              ))}
            </>
          )}

          {layer === 'route' && (
            <>
              <Title as="h2" small mr={mr.title('map.todaysRoute')}>
                {t('map.todaysRoute')}
              </Title>
              {v.routeNeedsLogin && (
                <>
                  <p className="k-muted">{t('map.loginToSee')}</p>
                  <ButtonLink to={v.loginHref}>{t('map.logIn')}</ButtonLink>
                </>
              )}
              {v.routeEmpty && (
                <>
                  <p className="k-muted">{t('map.nothingPlanned')}</p>
                  <ButtonLink to="/explore">{t('plan.openExplore')}</ButtonLink>
                </>
              )}
              {v.routeDone && (
                <>
                  <p className="k-muted">{t('map.allVisited')}</p>
                  <ButtonLink to="/plan">{t('map.openPlan')}</ButtonLink>
                </>
              )}
              {v.routeReady && (
                <>
                  <div className="k-row k-row--plain" style={{ alignItems: 'flex-start' }}>
                    <span className="k-icon" style={{ fontWeight: 800 }} aria-hidden="true">
                      {v.nextNo}
                    </span>
                    <span className="k-row__text">
                      <span className="k-label">{v.nextKicker}</span>
                      <b>{v.nextName}</b>
                      {v.nextMeta && (
                        <span className="k-small k-muted" style={{ display: 'block' }}>
                          {v.nextMeta}
                        </span>
                      )}
                      {v.hasAfter && (
                        <span className={`k-small ${v.afterWeak ? 'k-warn' : 'k-muted'}`} style={{ display: 'block' }}>
                          {v.afterText}
                        </span>
                      )}
                    </span>
                  </div>
                  {v.routeCount && <p className="k-small k-muted">{v.routeCount}</p>}
                  {v.liveSharing && (
                    <span className="k-pill k-glass k-done" style={{ alignSelf: 'flex-start' }}>
                      {t('map.liveSharing')}
                    </span>
                  )}
                  <ButtonLink to={v.directionsHref} icon="nav">
                    {t('map.startDirections')}
                  </ButtonLink>
                </>
              )}
            </>
          )}

          {layer === 'help' && (
            <>
              <div className="k-head">
                <Title as="h2" small mr={mr.title('map.helpNear')}>
                  {t('map.helpNear')}
                </Title>
                <span className="k-small k-muted">{t('map.traumaFirst')}</span>
              </div>
              {v.helpLoading && <p className="k-muted">{t('map.findingHelp')}</p>}
              {!v.helpLoading && v.helpError && <p className="k-muted">{t('map.helpError')}</p>}
              {helpRows.map((h) => (
                <div key={h.key} className="k-row k-row--plain">
                  <span className="k-icon" aria-hidden="true">
                    <Icon name={h.medical ? 'hosp' : 'police'} size={20} />
                  </span>
                  <span className="k-row__text">
                    <b>{h.name}</b>
                    <span className="k-small k-muted">{h.meta}</span>
                  </span>
                  {h.isCall ? (
                    <a href={h.callHref} className="k-tile k-glass k-done" aria-label={h.callLabel}>
                      <Icon name="phone" size={20} />
                    </a>
                  ) : (
                    <Link to={h.callHref} className="k-tile k-glass" aria-label={h.callLabel}>
                      <Icon name="nav" size={20} />
                    </Link>
                  )}
                </div>
              ))}
              {/* Same tel:112 link as the other themes' help sheet; the phone dials it */}
              <a href="tel:112" className="k-btn k-glass k-sos" style={{ marginTop: 'var(--k-3)' }}>
                <Icon name="phone" size={18} />
                {t('map.call112')}
              </a>
            </>
          )}
        </section>

        <KaachSos />
        <KaachTabs />
      </div>
    </div>
  );
}
