import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Chip, Icon, photoBackground, type PhotoKey } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KaachSos } from './shell';

type ModeV = { key: string; label: string; pressed: string; pick: () => void };

/** Kaach Directions (design-kit/kaach reference 3-3): white turn card, dark map with the blue route, a glass card at the bottom. */
export default function KaachNavigationView({ v }: ViewProps) {
  const { t } = useTranslation();
  const modes = v.modes as ModeV[];
  const facts = (v.kFacts as string[]).filter(Boolean);

  return (
    <div className="scr scr-kaach-Navigation" style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div className="k-screen k-app">
        {v.mapNode}

        <div className="k-nav__turn" role="status" aria-live="polite">
          <span className="k-nav__arrow" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {((v.arrow ?? []) as string[]).map((d) => (
                <path key={d} d={d} />
              ))}
            </svg>
          </span>
          <span className="k-nav__words">
            {v.nextDist && <b className="k-nav__dist">{v.nextDist}</b>}
            <span>{v.instruction}</span>
            {v.hasThen && <span className="k-small k-nav__then">{v.thenText}</span>}
          </span>
        </div>

        <section className="k-glass k-frost k-nav__card" aria-label={v.destName || t('directions.routeMap')}>
          {/* Sits on top of the card, so it stays clear however tall the card grows */}
          <button type="button" className="k-tile k-glass k-nav__recentre" onClick={v.recenter} aria-label={t('directions.recentre')}>
            <Icon name="pin" size={20} />
          </button>
          <div className="k-nav__dest">
            <div className="k-thumb" aria-hidden="true" style={{ width: 52, height: 52, backgroundImage: photoBackground(v.destPhoto as PhotoKey) }} />
            <span className="k-row__text">
              <b>{v.destName || v.instruction}</b>
              <span className="k-small k-muted">{facts.length ? facts.join(' · ') : v.meta}</span>
            </span>
            <Link to={v.endHref} className="k-btn k-glass k-nav__end">
              {v.endLabel}
            </Link>
          </div>
          <div style={{ display: 'flex', gap: 'var(--k-2)', alignItems: 'center', flexWrap: 'wrap' }}>
            {modes.map((m) => (
              <Chip key={m.key} selected={m.pressed === 'true'} onClick={m.pick}>
                {m.label}
              </Chip>
            ))}
          </div>
          <p className="k-small k-muted" style={{ display: 'flex', gap: 'var(--k-2)', alignItems: 'center' }}>
            <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 4, flexShrink: 0, background: v.kLive ? 'var(--k-ok)' : 'var(--k-paper-3)' }} />
            {v.infoText}
          </p>
          {v.googleHref && (
            <a href={v.googleHref} target="_blank" rel="noreferrer" className="k-link k-small" style={{ padding: 0 }}>
              {t('directions.openGoogle')}
            </a>
          )}
        </section>

        <KaachSos />
      </div>
    </div>
  );
}
