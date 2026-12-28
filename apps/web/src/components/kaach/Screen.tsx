/* Photo screens, glass panels and titles. */
import type { CSSProperties, ElementType, ReactNode } from 'react';
import { heroStyle, placePhotoName } from './transition';
import { Icon, type IconName } from './icons';
import { photoBackground, type PhotoKey } from './photos';

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

/** `sheet`: clear photo above a sheet · `head`: the same, with a title at the top · `flat`: evenly dark */
export type Scrim = 'default' | 'sheet' | 'head' | 'flat';

export interface PhotoScreenProps {
  /** Omit for plain night screens. SOS screens use `sos` instead: they never show a photo. */
  photo?: PhotoKey;
  sos?: boolean;
  scrim?: Scrim;
  /** Set on the Place screen so the hero receives the photo that grew from the tapped thumbnail. */
  placeId?: string | number;
  children: ReactNode;
  className?: string;
}

export function PhotoScreen({ photo, sos, scrim = 'default', placeId, children, className }: PhotoScreenProps) {
  const style: CSSProperties | undefined = photo
    ? ({ ...heroStyle(photo), ...(placeId != null ? { viewTransitionName: placePhotoName(placeId) } : {}) } as CSSProperties)
    : undefined;
  return (
    <div className={cx('k-screen', sos && 'k-screen--sos', className)}>
      {photo && !sos && <div className="k-photo" style={style} aria-hidden="true" />}
      {!sos && <div className={cx('k-scrim', scrim !== 'default' && `k-scrim--${scrim}`)} aria-hidden="true" />}
      {children}
    </div>
  );
}

type GlassKind = 'clear' | 'frost' | 'smoke';
const GLASS: Record<GlassKind, string> = { clear: 'k-glass', frost: 'k-glass k-frost', smoke: 'k-glass k-smoke' };

/** A pane of glass. Never nest one inside another (SPEC §1 rule 4): inside a panel use plain rows (`Row plain`). */
export function GlassPanel({
  kind = 'clear',
  as: Tag = 'div',
  className,
  children,
  ...aria
}: {
  kind?: GlassKind;
  as?: ElementType;
  className?: string;
  children: ReactNode;
  'aria-label'?: string;
  role?: string;
}) {
  return (
    <Tag className={cx(GLASS[kind], 'k-card', className)} {...aria}>
      {children}
    </Tag>
  );
}

/** Screen title with the optional Marathi line under it. Decide `mr` with showMarathiLine() from ./marathi. */
export function Title({ children, mr, as: Tag = 'h1', small }: { children: ReactNode; mr?: string | null; as?: 'h1' | 'h2'; small?: boolean }) {
  return (
    <div>
      <Tag className={cx('k-title', small && 'k-title--sm')}>{children}</Tag>
      {mr && (
        <p className="k-mr" lang="mr">
          {mr}
        </p>
      )}
    </div>
  );
}

/** A place in a list: its own photo, or an icon for its kind when we have none of it. */
export function PlaceThumb({ photo, icon = 'heritage', size = 46, style, children }: { photo?: PhotoKey | null; icon?: IconName; size?: number; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={cx('k-thumb', !photo && 'k-thumb--icon')} aria-hidden="true" style={{ width: size, height: size, ...(photo ? { backgroundImage: photoBackground(photo) } : {}), ...style }}>
      {children ?? (!photo && <Icon name={icon} size={Math.round(size * 0.43)} strokeWidth={1.75} />)}
    </div>
  );
}

/** Join short facts with hairlines instead of " · ". A line that wraps never ends or starts with a hairline (kaach-app.css). */
export function Facts({ items }: { items: ReactNode[] }) {
  return (
    <span className="k-facts k-small k-muted">
      <span>
        {items.map((it, i) => (
          <span key={i}>
            {/* "5 KB" and "3 hospitals" each keep their own direction inside Urdu, Sindhi and Kashmiri */}
            <bdi>{it}</bdi>
          </span>
        ))}
      </span>
    </span>
  );
}

export function Row({
  thumb,
  title,
  sub,
  end,
  plain,
  href,
  onClick,
}: {
  thumb?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  end?: ReactNode;
  plain?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      {thumb}
      <span className="k-row__text">
        <b>{title}</b>
        {sub && <span className="k-small k-muted">{sub}</span>}
      </span>
      {end}
    </>
  );
  const cls = cx('k-row', plain ? 'k-row--plain' : 'k-glass');
  if (href)
    return (
      <a className={cls} href={href}>
        {body}
      </a>
    );
  if (onClick)
    return (
      <button type="button" className={cls} onClick={onClick} style={{ width: '100%', textAlign: 'start', font: 'inherit', color: 'inherit' }}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}
