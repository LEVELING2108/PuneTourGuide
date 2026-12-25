import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ButtonLink, Facts, GlassPanel, Icon, Title, photoBackground, type PhotoKey } from '../../components/kaach';
import type { HomeStatus, RouteDots } from '../../screens/home/HomeParts';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { KaachSkeleton } from './KaachState';

type Collection = { label: string; photo: PhotoKey; countText: string; progressText: string | null; collected?: number; pct: number; open: () => void };

/** Kaach Home (design-kit/kaach reference 2-1): greeting over Shaniwar Wada, today's next stop, collections. */
export default function KaachHomeView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Home');
  const status = v.status as HomeStatus;
  const route = v.route as RouteDots;
  const stopOf = route && route.current >= 0 ? t('home.stopOf', { n: route.current + 1, total: route.done.length }) : null;
  const collections = (v.collections ?? []) as Collection[];

  return (
    <KaachScreen name="Home" photo="wada">
      <div className="k-app__top">
        <label className="k-search k-glass k-smoke">
          <Icon name="search" size={20} />
          <input
            type="search"
            enterKeyHint="search"
            aria-label={t('home.searchLabel')}
            placeholder={t('home.searchPlaceholder')}
            value={v.q}
            onChange={v.onQuery}
            onKeyDown={v.onSearch}
          />
        </label>
      </div>

      <div style={{ marginTop: 'var(--k-3)' }}>
        <p className="k-small k-muted k-on-photo" style={{ marginBottom: 'var(--k-1)' }}>
          {v.greeting}
        </p>
        <Title mr={mr.title('home.headline')}>{t('home.headline')}</Title>
      </div>

      {v.notReady ? (
        <Link to="/permissions" className="k-row k-glass k-smoke" style={{ minHeight: 56 }}>
          <Icon name="shield" size={20} />
          <span className="k-row__text">
            <b className="k-warn">{t('home.notSetUp')}</b>
            <span className="k-small k-muted">{v.setupText}</span>
          </span>
          <span className="k-pill" style={{ border: '1px solid var(--k-glass-edge)', flex: 'none' }}>
            {t('home.setUp')}
          </span>
        </Link>
      ) : (
        status.safety && (
          <Link to={status.safety.href} className="k-row k-glass k-done" style={{ minHeight: 44 }}>
            <Icon name="shield" size={18} />
            <span className="k-row__text k-small" style={{ fontWeight: 600 }}>
              {t('home.safetyReady')}
              {status.safety.detail ? `: ${status.safety.detail}` : ''}
            </span>
          </Link>
        )
      )}

      {v.planLoading ? (
        <div role="status" aria-label={t('common.loading')}>
          <KaachSkeleton />
        </div>
      ) : (
      <GlassPanel kind="frost" as="section" aria-label={v.nextKicker}>
        <div className="k-head">
          <span className="k-label">{v.nextKicker}</span>
          {stopOf && <span className="k-small k-muted">{stopOf}</span>}
        </div>
        <div style={{ display: 'flex', gap: 'var(--k-3)', alignItems: 'center', marginTop: 'var(--k-2)' }}>
          <div className="k-thumb" style={{ width: 56, height: 56, backgroundImage: photoBackground(v.nextPhoto) }} aria-hidden="true" />
          <div style={{ minWidth: 0 }}>
            <b style={{ display: 'block', fontSize: 'var(--k-t-l)', lineHeight: 1.15, overflowWrap: 'anywhere' }}>{v.nextName}</b>
            {v.nextMeta.length > 0 && <Facts items={v.nextMeta} />}
          </div>
        </div>
        <ButtonLink to={v.nextHref} className="k-next-cta">
          {t(v.hasPlan ? 'map.openPlan' : 'savedPage.explore')}
        </ButtonLink>
      </GlassPanel>
      )}

      <section aria-labelledby="k-collect">
        <div className="k-head">
          <b id="k-collect" className="k-on-photo">
            {t('home.collectCity')}
          </b>
          <Link to="/explore">{t('home.seeAll')}</Link>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 'var(--k-2)', marginTop: 'var(--k-1)' }}>
          {collections.map((c) => {
            const line = mr.title(c.label);
            return (
              <Link key={c.label} to="/explore" onClick={c.open} className="k-row k-glass" style={{ padding: 'var(--k-2)', alignItems: 'center' }}>
                <div className="k-thumb" style={{ width: 42, height: 42, backgroundImage: photoBackground(c.photo) }} aria-hidden="true" />
                <span className="k-row__text">
                  <b>{t(c.label)}</b>
                  {line && (
                    <span className="k-small k-muted" lang="mr" style={{ display: 'block' }}>
                      {line}
                    </span>
                  )}
                  <span className="k-small k-muted">{c.progressText ?? c.countText}</span>
                  {c.collected !== undefined && (
                    <span className="k-bar" aria-hidden="true" style={{ display: 'block' }}>
                      <i style={{ width: `${c.pct}%` }} />
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {status.progress && (
        <Link to="/profile" className="k-row k-glass">
          <Icon name="star" size={20} />
          <span className="k-row__text">
            <b>{status.progress.title}</b>
            <span className="k-small k-muted">{status.progress.detail}</span>
          </span>
          <Icon name="chev" size={18} />
        </Link>
      )}
    </KaachScreen>
  );
}
