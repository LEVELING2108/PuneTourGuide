import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { useCan } from '../lib/hooks';
import type { UserRow } from '../lib/types';
import { Icon, type IconName } from './Icons';

const WIDTH = 260;

type Item = { to: string; label: string; icon: IconName; show: boolean; danger?: boolean };

/** The "…" menu of a table row: only what this admin can do. `careful` items sit below a line. */
export function ActionsMenu({ name, everyday, careful }: { name: string; everyday: Item[]; careful: Item[] }) {
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top?: number; bottom?: number } | null>(null);

  const toggle = () => {
    if (at) return setAt(null);
    const r = button.current!.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.right - WIDTH, window.innerWidth - WIDTH - 8));
    // Fixed to the window, so the table's sideways scrolling can't cut it off; opens upwards near the bottom
    setAt(window.innerHeight - r.bottom > 360 ? { left, top: r.bottom + 4 } : { left, bottom: window.innerHeight - r.top + 4 });
  };

  useEffect(() => {
    if (!at) return;
    menu.current?.querySelector('a')?.focus({ preventScroll: true });
    const away = (e: Event) => {
      const t = e.target;
      if (t instanceof Node && (menu.current?.contains(t) || button.current?.contains(t))) return;
      setAt(null);
    };
    document.addEventListener('pointerdown', away);
    window.addEventListener('scroll', away, true);
    window.addEventListener('resize', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('scroll', away, true);
      window.removeEventListener('resize', away);
    };
  }, [at]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      setAt(null);
      button.current?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const links = [...menu.current!.querySelectorAll('a')];
    const i = links.indexOf(document.activeElement as HTMLAnchorElement);
    links[(i + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length]?.focus();
  };

  const links = (items: Item[]) =>
    items
      .filter((i) => i.show)
      .map((i) => (
        <Link key={i.to} to={i.to} role="menuitem" preventScrollReset onClick={() => setAt(null)} className={i.danger ? 'danger' : undefined}>
          <Icon name={i.icon} size={16} />
          {i.label}
        </Link>
      ));

  return (
    <>
      <button ref={button} type="button" className="icon-b sm" aria-haspopup="menu" aria-expanded={!!at} aria-label={`Actions for ${name}`} onClick={toggle}>
        <Icon name="dots" size={16} />
      </button>
      {at && (
        <div ref={menu} className="menu row-menu" role="menu" aria-label={`Actions for ${name}`} style={at} onKeyDown={onKey}>
          <div className="m-h">{name}</div>
          {links(everyday)}
          {careful.some((i) => i.show) && <hr />}
          {links(careful)}
        </div>
      )}
    </>
  );
}

/** Actions on a row of the Users table. */
export function RowMenu({ user }: { user: UserRow }) {
  const can = useCan();
  const base = `/users/${user.id}`;
  const change = can('users.suspend');
  const suspended = user.status === 'suspended';
  return (
    <ActionsMenu
      name={user.name || `User #${user.id}`}
      everyday={[
        { to: base, label: 'View profile', icon: 'user', show: true },
        { to: `${base}/reveal/email`, label: 'Reveal email', icon: 'eye', show: can('users.reveal') && !!user.email },
        { to: `${base}/reveal/phone`, label: 'Reveal phone', icon: 'eye', show: can('users.reveal') && !!user.phone },
        { to: `${base}/reset`, label: 'Send password reset', icon: 'mail', show: change && !!user.email },
        { to: `${base}/sign-out`, label: 'Sign out all sessions', icon: 'out', show: change },
      ]}
      careful={[
        { to: `${base}/suspend`, label: 'Suspend account', icon: 'ban', show: change && !suspended },
        { to: `${base}/restore`, label: 'Restore account', icon: 'check', show: change && suspended },
        { to: `${base}/delete`, label: 'Delete account', icon: 'trash', show: can('users.delete'), danger: true },
      ]}
    />
  );
}
