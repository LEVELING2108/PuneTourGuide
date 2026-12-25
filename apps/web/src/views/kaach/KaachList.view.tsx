import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ButtonLink, Icon, Title, photoBackground, type PhotoKey } from '../../components/kaach';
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
  photo?: PhotoKey;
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
  empty?: { title: string; text: string; href: string; label: string } | null;
  groups: KaachGroup[];
  after?: ReactNode;
  footer?: ReactNode;
};

/** Kaach list screens (design-kit/kaach references 5-2 and 5-3): title over a photo and glass rows. */
export default function KaachListView({ v }: { v: KaachListValues }) {
  const { t } = useTranslation();
  const mr = useMarathiLine(v.name);

  return (
    <KaachScreen name={v.name} photo={v.photo} tabs={false} footer={v.footer}>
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
        <div className="k-glass k-card" style={{ display: 'grid', gap: 'var(--k-2)' }}>
          <b style={{ fontSize: 'var(--k-t-l)' }}>{v.empty.title}</b>
          <p className="k-muted">{v.empty.text}</p>
          <ButtonLink to={v.empty.href} variant="second">
            {v.empty.label}
          </ButtonLink>
        </div>
      )}

      {v.groups.map((g) => {
        const List = g.ordered ? 'ol' : 'ul';
        return (
          <section key={g.key} aria-label={g.heading} style={{ display: 'grid', gap: 'var(--k-2)' }}>
            {g.heading && <h2 className="k-small k-on-photo k-list__head">{g.heading}</h2>}
            <List className="k-plan k-list">
              {g.rows.map((r) => {
                const body = (
                  <>
                    {r.thumb ?? (r.photo ? <div className="k-thumb" aria-hidden="true" style={{ width: 46, height: 46, backgroundImage: photoBackground(r.photo) }} /> : r.lead)}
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
                  <li key={r.key} className="k-row k-glass k-plan__stop">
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
