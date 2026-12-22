import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ButtonLink, Icon, Switch, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { sentence } from './text';

type DistV = { key: string; label: string; pressed: string; pick: () => void };
type ToggleV = { key: string; title: string; sub: string; pressed: string; flip: () => void };

/** Kaach Filters (design-kit/kaach reference 2-3): a frosted sheet over Sarasbaug; "Show N places" goes back to Explore. */
export default function KaachFiltersView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Filters');
  const dists = v.dists as DistV[];
  const toggles = v.toggles as ToggleV[];

  return (
    <KaachScreen
      name="Filters"
      photo="garden"
      scrim="flat"
      tabs={false}
      footer={
        <div className="k-app__cta">
          <ButtonLink to="/explore">{v.showText}</ButtonLink>
        </div>
      }
    >
      <section className="k-glass k-frost k-sheet k-filters" aria-labelledby="k-filters-title">
        <div aria-hidden="true" style={{ width: 40, height: 5, borderRadius: 8, background: 'var(--k-paper-3)', margin: '0 auto var(--k-3)' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--k-2)' }}>
          <div id="k-filters-title">
            <Title as="h2" small mr={mr.title('filters.title')}>
              {t('filters.title')}
            </Title>
          </div>
          <div style={{ display: 'flex', gap: 'var(--k-2)' }}>
            <button type="button" className="k-chip k-glass" style={{ height: 44 }} onClick={v.reset}>
              {t('filters.reset')}
            </button>
            <Link to="/explore" className="k-tile k-glass" aria-label={t('filters.close')}>
              <Icon name="x" size={20} />
            </Link>
          </div>
        </div>

        <div className="k-label" id="k-dist" style={{ marginTop: 'var(--k-4)' }}>
          {sentence(t('filters.distance'))}
        </div>
        <div role="group" aria-labelledby="k-dist" style={{ display: 'flex', gap: 'var(--k-2)', marginTop: 'var(--k-2)' }}>
          {dists.map((d) => (
            <button
              key={d.key}
              type="button"
              className="k-chip k-glass"
              aria-pressed={d.pressed === 'true'}
              onClick={d.pick}
              style={{ flex: 1, justifyContent: 'center', height: 44 }}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 'var(--k-2)' }}>
          {toggles.map((x, i) => (
            <div
              key={x.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--k-3)',
                padding: 'var(--k-3) 0',
                borderTop: i ? '1px solid var(--k-glass-edge)' : undefined,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: 'var(--k-t-m)' }}>{x.title}</b>
                <div className="k-small k-muted">{x.sub}</div>
              </div>
              <Switch checked={x.pressed === 'true'} onChange={x.flip} label={x.title} />
            </div>
          ))}
        </div>
      </section>
    </KaachScreen>
  );
}
