import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Chip, Icon, Title, Toast, photoBackground, type PhotoKey } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { growFrom } from './text';
import { KaachStateCard } from './KaachState';

type ChipV = { key: string; label: string; pressed: string; pick: () => void };
type RouteV = { title: string; summary: string; photo: PhotoKey; load: (e: React.MouseEvent) => void };
type PlaceV = {
  key: number;
  name: string;
  href: string;
  photo: PhotoKey;
  facts: string[];
  openText: string | null;
  open: boolean;
  added: boolean;
  pressed: string;
  addLabel: string;
  toggle: () => void;
};

/** Kaach Explore (design-kit/kaach reference 2-2): search, chips, ready-made days, places with + to add. */
export default function KaachExploreView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Explore');
  const chips = v.chips as ChipV[];
  const routes = v.routes as RouteV[];
  const places = v.places as PlaceV[];

  return (
    <KaachScreen name="Explore" photo="garden" footer={v.showToast ? <Toast>{v.toastText}</Toast> : null}>
      <div className="k-app__top" style={{ alignItems: 'flex-end', minHeight: 96 }}>
        <Title mr={mr.title('explore.title')}>{t('explore.title')}</Title>
      </div>

      <div style={{ display: 'flex', gap: 'var(--k-2)' }}>
        <label className="k-search k-glass">
          <Icon name="search" size={20} />
          <input type="search" enterKeyHint="search" aria-label={t('explore.search')} placeholder={t('explore.search')} value={v.q} onChange={v.onQuery} />
        </label>
        <Link to="/explore/filters" className="k-tile k-glass" style={{ width: 48, height: 48 }} aria-label={t('explore.filters')}>
          <Icon name="filter" size={20} />
        </Link>
      </div>

      <div className="k-strip" role="group" aria-label={t('explore.filters')}>
        {chips.map((c) => (
          <Chip key={c.key} selected={c.pressed === 'true'} onClick={c.pick}>
            {c.label}
          </Chip>
        ))}
      </div>

      <div className="k-strip">
        {routes.map((r) => (
          <Link
            key={r.title}
            to="/plan"
            onClick={r.load}
            className="k-glass"
            style={{ width: 236, borderRadius: 'var(--k-r-surface)', textDecoration: 'none' }}
          >
            <div aria-hidden="true" style={{ height: 96, borderRadius: '23px 23px 0 0', backgroundImage: photoBackground(r.photo), backgroundSize: 'cover', backgroundPosition: 'center' }} />
            <div style={{ padding: 'var(--k-2) var(--k-3) var(--k-3)', display: 'grid', gap: 2 }}>
              <b style={{ fontSize: 'var(--k-t-m)', lineHeight: 1.2 }}>{r.title}</b>
              <span className="k-small k-muted">{r.summary}</span>
            </div>
          </Link>
        ))}
      </div>

      <section aria-labelledby="k-places" style={{ display: 'grid', gap: 'var(--k-2)' }}>
        <div className="k-head">
          <b id="k-places" className="k-on-photo">
            {v.heading}
          </b>
          <span className="k-small k-muted k-on-photo">{v.sortLabel}</span>
        </div>
        {places.map((p) => (
          <div key={p.key} className="k-row k-glass" style={{ paddingInlineEnd: 'var(--k-2)' }}>
            <Link
              to={p.href}
              viewTransition
              onClick={growFrom(p.key)}
              style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 'var(--k-3)', textDecoration: 'none', minHeight: 52 }}
            >
              <div className="k-thumb" style={{ width: 46, height: 46, backgroundImage: photoBackground(p.photo) }} aria-hidden="true" />
              <span className="k-row__text">
                <b>{p.name}</b>
                <span className="k-small k-muted">
                  {[...p.facts, p.openText].filter(Boolean).map((f, i) => (
                    <Fragment key={i}>
                      {i > 0 && <i className="k-sep" aria-hidden="true" />}
                      <span style={{ whiteSpace: 'nowrap', color: f === p.openText && p.open ? 'var(--k-ok-soft)' : undefined }}>{f}</span>
                    </Fragment>
                  ))}
                </span>
              </span>
            </Link>
            <button
              type="button"
              className={`k-tile k-glass ${p.added ? 'k-done' : 'k-main'}`}
              aria-pressed={p.pressed === 'true'}
              aria-label={p.addLabel}
              onClick={p.toggle}
            >
              <Icon name={p.added ? 'check' : 'plus'} size={20} />
            </button>
          </div>
        ))}
        {v.empty && (
          <KaachStateCard
            icon="search"
            title={t('states.noResultsTitle')}
            titleKey="states.noResultsTitle"
            screen="Explore"
            text={v.emptyFiltered ? t('states.noResultsText') : v.emptyText}
          >
            {v.activeFilters.length > 0 && (
              <div className="k-state__chips">
                {(v.activeFilters as { key: string; label: string; remove: () => void }[]).map((f) => (
                  <button key={f.key} type="button" className="k-chip k-glass" onClick={f.remove} aria-label={t('states.removeFilter', { name: f.label })}>
                    {f.label}
                    <Icon name="x" size={16} />
                  </button>
                ))}
              </div>
            )}
            {v.emptyFiltered && (
              <button type="button" className="k-btn k-glass k-main" onClick={v.clearFilters}>
                {t('states.clearFilters')}
              </button>
            )}
          </KaachStateCard>
        )}
      </section>
    </KaachScreen>
  );
}
