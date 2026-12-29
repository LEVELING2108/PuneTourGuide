import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Facts, Icon, PlaceThumb, Switch, Title, type IconName, type PhotoKey } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { sentence } from './text';

type Saved = { key: string; kept: boolean; warn: boolean; name: string; meta: string; removeLabel: string; remove: () => void; undo: () => void; goneText: string };
type Pack = { key: string; name: string; status: string; busy: boolean; prog: string; downloadLabel: string; download: () => void };
type Group = { key: string; title: string; items: Pack[] };

/** Pack ids come from the Tour API (offline.service.ts); an area we have no photo of gets an icon. */
const PACK_PHOTO: Record<string, PhotoKey> = { 'old-pune': 'wada', shivajinagar: 'caves', sinhagad: 'fort' };
const PACK_ICON: Record<string, IconName> = { rajgad: 'fort', torna: 'fort', lohagad: 'fort' };

function Thumb({ id }: { id: string }) {
  return <PlaceThumb photo={PACK_PHOTO[id]} icon={PACK_ICON[id] ?? 'map'} />;
}

/**
 * Kaach Offline packs (design-kit/kaach reference 4-7). Keeps the storage bar, Delete with Undo and the one
 * auto-download switch the app has ("On Wi-Fi only" is how it always works, not a second setting).
 */
export default function KaachOfflineView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Offline');

  return (
    <KaachScreen name="Offline" photo="monsoon" tabs={false}>
      <div className="k-app__top">
        <Link to="/profile" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <Title mr={mr.fixed('deccan.offline')}>{`${t('offline.title1')} ${t('offline.title2')}`}</Title>
      <p className="k-on-photo k-safe__intro">{t('offline.intro')}</p>

      <section className="k-safe__list" aria-labelledby="k-saved">
        <h2 id="k-saved" className="k-small k-on-photo k-list__head">
          {sentence(t('offline.onPhone'))}
        </h2>
        {(v.saved as Saved[]).length > 0 && (
          <div className="k-glass k-smoke k-rows">
            {(v.saved as Saved[]).map((x) =>
              x.kept ? (
                <div key={x.key} className="k-row k-safe__row">
                  <Thumb id={x.key} />
                  <span className="k-row__text">
                    <b>{x.name}</b>
                    <Facts items={x.meta.split(' · ')} />
                  </span>
                  <button type="button" className="k-safe__act" onClick={x.remove} aria-label={x.removeLabel}>
                    <Icon name="trash" size={20} />
                  </button>
                </div>
              ) : (
                <div key={x.key} className="k-row k-safe__row">
                  <span role="status" className={`k-row__text k-small${x.warn ? ' k-warn' : ''}`}>
                    {x.goneText}
                  </span>
                  <button type="button" className="k-chip k-glass" onClick={x.undo}>
                    {t('common.undo')}
                  </button>
                </div>
              )
            )}
          </div>
        )}
        {v.noneSaved && <p className="k-glass k-smoke k-card">{t('offline.none')}</p>}
        <div className="k-safe__storage">
          <span className="k-small k-on-photo">
            {v.usedText} {v.quotaText}
          </span>
          <div className="k-bar" aria-hidden="true">
            <i style={{ width: v.usedPct }} />
          </div>
        </div>
      </section>

      {(v.groups as Group[]).map((g) =>
        g.items.length ? (
          <section key={g.key} className="k-safe__list" aria-labelledby={`k-packs-${g.key}`}>
            <h2 id={`k-packs-${g.key}`} className="k-small k-on-photo k-list__head">
              {sentence(g.title)}
            </h2>
            <div className="k-glass k-smoke k-rows">
              {g.items.map((x) => (
                <div key={x.key} className="k-row k-safe__row">
                  <Thumb id={x.key} />
                  <span className="k-row__text">
                    <b>{x.name}</b>
                    {x.busy ? (
                      <>
                        <span className="k-small k-muted">
                          {x.status} <bdi dir="ltr">{x.prog}</bdi>
                        </span>
                        <span className="k-bar" aria-hidden="true">
                          <i style={{ width: x.prog }} />
                        </span>
                      </>
                    ) : (
                      <Facts items={x.status.split(' · ')} />
                    )}
                  </span>
                  <button type="button" className="k-safe__act" onClick={x.download} disabled={x.busy} aria-label={x.downloadLabel}>
                    <Icon name="download" size={20} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : (
          // You're offline, or a download that failed
          <p key={g.key} role={g.key === 'err' ? 'alert' : 'status'} className={`k-glass k-smoke k-card${g.key === 'err' ? ' k-safe__error' : ''}`}>
            {sentence(g.title)}
          </p>
        )
      )}

      <div className="k-glass k-smoke k-card">
        <div className="k-safe__switch">
          <span>
            <b>{t('offline.auto')}</b>
            <span className="k-small k-muted">{v.autoText}</span>
          </span>
          <Switch checked={v.autoPressed === 'true'} onChange={v.toggleAuto} label={t('offline.autoShort')} />
        </div>
      </div>
    </KaachScreen>
  );
}
