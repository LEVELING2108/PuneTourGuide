import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ButtonLink, Icon, Title, PlaceThumb, type IconName, type PhotoKey } from '../../components/kaach';
import { KaachStateCard } from './KaachState';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { growFrom } from './text';

export type KaachRow = {
  key: string | number;
  href?: string;
  /** Place id: the thumbnail grows into the place photo (view transition) */
  placeId?: number;
  /** A ready thumbnail (e.g. the place's Google photo), else the kit photo, else `lead` */
  thumb?: ReactNode;
  photo?: PhotoKey | null;
  /** Shown when the place has no kit photo of its own (`photo: null`) */
  icon?: IconName;
  lead?: ReactNode;
  name: string;
  lines: string[];
  end?: string;
  action?: ReactNode;
};
export type KaachGroup = { key: string; heading?: string; rows: KaachRow[]; ordered?: boolean };

/** Values for every Kaach list screen (Places visited, Saved, Your trips, one trip). */
export type KaachListValues = {
  name: string;
  photo: PhotoKey;
  backHref: string;
  title: string;
  /** Translation key of the title, for its Marathi line */
  titleKey?: string;
  subtitle?: string;
  summary?: ReactNode;
  status?: string;
  error?: boolean;
  /** Empty state card (references 6-5, 6-6); titleKey gives its Marathi line */
  empty?: { title: string; titleKey?: string; icon?: IconName; text: string; href: string; label: string } | null;
  /** Photo while empty, when the kit gives the empty state its own */
  emptyPhoto?: PhotoKey;
  groups: KaachGroup[];
  after?: ReactNode;
  footer?: ReactNode;
};

/** Kaach list screens (design-kit/kaach references 5-2 and 5-3): title over a photo and glass rows. */
export default function KaachListView({ v }: { v: KaachListValues }) {
  const { t } = useTranslation();
  const mr = useMarathiLine(v.name);

  return (
    <KaachScreen name={v.name} photo={v.empty && v.emptyPhoto ? v.emptyPhoto : v.photo} tabs={false} footer={v.footer}>
      <div className="k-app__top">
        <Link to={v.backHref} className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <div style={{ display: 'grid', gap: 'var(--k-1)' }}>
        <Title mr={v.titleKey ? mr.title(v.titleKey) : null}>{v.title}</Title>
        {v.subtitle && <p className="k-on-photo">{v.subtitle}</p>}
      </div>

      {v.summary}
      {v.status && (
        <p className="k-muted k-on-photo" role={v.error ? 'alert' : 'status'}>
          {v.status}
        </p>
      )}
      {v.empty && (
        <div className="k-state-wrap" style={{ minHeight: 'calc(100% - 200px)' }}>
          <KaachStateCard icon={v.empty.icon ?? 'pin'} title={v.empty.title} titleKey={v.empty.titleKey} screen={v.name} text={v.empty.text}>
            <ButtonLink to={v.empty.href}>{v.empty.label}</ButtonLink>
          </KaachStateCard>
        </div>
      )}

      {v.groups.map((g) => {
        const List = g.ordered ? 'ol' : 'ul';
        return (
          <section key={g.key} aria-label={g.heading} style={{ display: 'grid', gap: 'var(--k-2)' }}>
            {g.heading && <h2 className="k-small k-on-photo k-list__head">{g.heading}</h2>}
            <List className="k-glass k-rows k-list">
              {g.rows.map((r) => {
                const body = (
                  <>
                    {r.thumb ?? (r.photo !== undefined ? <PlaceThumb photo={r.photo} icon={r.icon} /> : r.lead)}
                    <span className="k-row__text">
                      <b>{r.name}</b>
                      {r.lines.filter(Boolean).map((l, i) => (
                        <span key={i} className="k-small k-muted">
                          {l}
                        </span>
                      ))}
                    </span>
                    {r.end && (
                      <b className="k-small" dir="ltr" style={{ color: 'var(--k-xp)', flexShrink: 0 }}>
                        {r.end}
                      </b>
                    )}
                  </>
                );
                return (
                  <li key={r.key} className={`k-row${r.action ? ' k-list__act' : ''}`}>
                    {r.href ? (
                      <Link to={r.href} viewTransition={!!r.placeId} onClick={r.placeId ? growFrom(r.placeId) : undefined} className="k-plan__main">
                        {body}
                      </Link>
                    ) : (
                      <div className="k-plan__main">{body}</div>
                    )}
                    {r.action}
                  </li>
                );
              })}
            </List>
          </section>
        );
      })}
      {v.after}
    </KaachScreen>
  );
}
