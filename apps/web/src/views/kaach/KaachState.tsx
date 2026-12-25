import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, type IconName, type PhotoKey } from '../../components/kaach';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';

/**
 * The centred glass card for empty and error states (design-kit/kaach references 6-3 to 6-9):
 * icon tile, title, its Marathi line, one line of text, then whatever the state offers (chips, links, one main button).
 */
export function KaachStateCard({
  icon,
  title,
  titleKey,
  screen,
  text,
  children,
  tone,
}: {
  icon: IconName;
  title: string;
  /** Translation key of the title, for the Marathi line under it */
  titleKey?: string;
  /** Screen name, for SPEC §3's list of screens without a Marathi line */
  screen?: string;
  text?: string;
  children?: ReactNode;
  tone?: 'ok';
}) {
  const mr = useMarathiLine(screen);
  const line = titleKey ? mr.title(titleKey) : null;
  return (
    <section className="k-glass k-frost k-state" aria-labelledby={`k-state-${icon}`}>
      <span className={`k-tile k-glass k-state__icon${tone === 'ok' ? ' k-state__icon--ok' : ''}`} aria-hidden="true">
        <Icon name={icon} size={26} />
      </span>
      <div style={{ display: 'grid', gap: 2 }}>
        <h2 id={`k-state-${icon}`} className="k-title k-title--sm">
          {title}
        </h2>
        {line && (
          <span className="k-mr" lang="mr">
            {line}
          </span>
        )}
      </div>
      {text && <p className="k-muted">{text}</p>}
      {children}
    </section>
  );
}

/** A whole screen that is only a state card over a photo (Place not found). */
export function KaachStateScreen({
  name,
  photo,
  backHref,
  tabs = false,
  ...card
}: Parameters<typeof KaachStateCard>[0] & { name: string; photo: PhotoKey; backHref?: string; tabs?: boolean }) {
  const { t } = useTranslation();
  return (
    <KaachScreen name={name} photo={photo} tabs={tabs}>
      {backHref && (
        <div className="k-app__top">
          <Link to={backHref} className="k-tile k-glass" aria-label={t('common.back')}>
            <Icon name="back" size={20} />
          </Link>
        </div>
      )}
      <div className="k-state-wrap">
        <KaachStateCard screen={name} {...card} />
      </div>
    </KaachScreen>
  );
}

/** Route loading (reference 6-1): the photo, SOS and an empty glass card while a screen's code arrives. No made-up text. */
export function KaachLoading() {
  const { t } = useTranslation();
  return (
    <KaachScreen name="Loading" photo="wada" tabs={false}>
      <div className="k-state-wrap" role="status" aria-label={t('common.loading')}>
        <KaachSkeleton />
      </div>
    </KaachScreen>
  );
}

/** A glass card of shimmering lines in place of content that is still loading. */
export function KaachSkeleton() {
  return (
    <div className="k-glass k-card k-skel" aria-hidden="true">
      <i className="k-skeleton" style={{ width: '40%', height: 14 }} />
      <div style={{ display: 'flex', gap: 'var(--k-3)', alignItems: 'center' }}>
        <i className="k-skeleton" style={{ width: 56, height: 56, flexShrink: 0 }} />
        <div style={{ display: 'grid', gap: 'var(--k-2)', flex: 1 }}>
          <i className="k-skeleton" style={{ width: '75%', height: 16 }} />
          <i className="k-skeleton" style={{ width: '45%', height: 12 }} />
        </div>
      </div>
      <i className="k-skeleton" style={{ height: 48 }} />
    </div>
  );
}
