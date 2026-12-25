import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../../components/kaach';

/** A settings-style row: icon tile, title and a short line, then a chevron (link) or a control (end). */
export function KRow({ icon, title, sub, href, end, danger }: { icon: IconName; title: string; sub?: string; href?: string; end?: ReactNode; danger?: boolean }) {
  const body = (
    <>
      <span className="k-icon" aria-hidden="true">
        <Icon name={icon} size={20} />
      </span>
      <span className="k-row__text">
        <b style={danger ? { color: 'var(--k-sos-soft, #FF9A8A)' } : undefined}>{title}</b>
        {sub && <span className="k-small k-muted">{sub}</span>}
      </span>
    </>
  );
  if (href)
    return (
      <Link to={href} className="k-row k-row--plain k-set__row">
        {body}
        <span className="k-set__chev" aria-hidden="true">
          <Icon name="chev" size={18} />
        </span>
      </Link>
    );
  return (
    <div className="k-row k-row--plain k-set__row">
      {body}
      {end}
    </div>
  );
}
