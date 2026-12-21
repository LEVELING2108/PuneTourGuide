import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { signOut } from '../lib/api';
import { ROLE_NAMES } from '../lib/format';
import { useCan, useSession } from '../lib/hooks';
import { useInbox, useInboxPolling } from '../lib/inbox';
import type { InboxGroup, Permission } from '../lib/types';
import { Icon, type IconName } from './Icons';
import { Bell } from './Bell';
import { SearchBox, SearchProvider } from './Search';
import { Avatar, Toaster } from './ui';
import wada from '../assets/photos/01-shaniwar-wada.webp';
import lal from '../assets/photos/04-lal-mahal.webp';
import parvati from '../assets/photos/03-parvati.webp';
import lake from '../assets/photos/09-katraj-lake.webp';
import caves from '../assets/photos/11-pataleshwar.webp';
import garden from '../assets/photos/08-sarasbaug.webp';

/** Photo band per page, as in the kit (photos owned by the project). */
export const PHOTOS = { wada, lal, parvati, lake, caves, garden } as const;

/** Items a role can't use are hidden rather than shown disabled (ADMIN.md §4). */
const NAV: { to: string; label: string; icon: IconName; perm: Permission; end?: boolean; group?: InboxGroup }[] = [
  { to: '/', label: 'Overview', icon: 'overview', perm: 'dashboards.view', end: true },
  { to: '/users', label: 'Users', icon: 'users', perm: 'users.view' },
  { to: '/safety', label: 'Safety & SOS', icon: 'shield', perm: 'dashboards.view', group: 'safety' },
  { to: '/system', label: 'System', icon: 'server', perm: 'dashboards.view', group: 'system' },
  { to: '/places', label: 'Places & data', icon: 'pin', perm: 'places.edit', group: 'data' },
  { to: '/audit', label: 'Audit & roles', icon: 'list', perm: 'dashboards.view' },
];

function Sidebar() {
  const session = useSession();
  const can = useCan();
  const inbox = useInbox();
  const navigate = useNavigate();
  const location = useLocation();
  const nav = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ y: number; on: boolean }>({ y: 0, on: false });
  const [leaving, setLeaving] = useState(false);

  // One pill that slides to the current item (admin-motion.css); items come and go when the Owner changes this role
  useLayoutEffect(() => {
    const on = nav.current?.querySelector<HTMLElement>('.nav-i.on');
    setPill(on ? { y: on.offsetTop, on: true } : (p) => ({ ...p, on: false }));
  }, [location.pathname, session]);

  const leave = async () => {
    setLeaving(true);
    try {
      await signOut();
    } finally {
      navigate('/signin', { replace: true });
    }
  };

  const local = /^(localhost|127\.)/.test(window.location.hostname);
  return (
    <aside className="side">
      <div className="brand">
        <span className="logo">PE</span>
        <span>
          <b>Pune Explorer</b>
          <small>Admin console</small>
        </span>
      </div>
      <nav ref={nav} aria-label="Admin">
        {pill.on && <span className="nav-pill" style={{ transform: `translateY(${pill.y}px)` }} aria-hidden="true" />}
        {NAV.filter((n) => can(n.perm)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav-i${isActive ? ' on' : ''}`}>
            <Icon name={n.icon} />
            <span>{n.label}</span>
            {n.group && !!inbox?.unread[n.group] && (
              <span className={`count${n.group === 'safety' && inbox.items.some((i) => i.unread && i.type === 'sos' && !i.markedSafeAt) ? ' sos-c' : ''}`}>
                {inbox.unread[n.group]}
                <span className="sr"> new</span>
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="side-foot">
        <div className="env">
          <span>{local ? 'Local' : 'Production'}</span>
          <small>{window.location.hostname}</small>
        </div>
        {session && (
          <div className="me">
            <Avatar name={session.admin.name} />
            <span>
              <b>{session.admin.name}</b>
              <small>{ROLE_NAMES[session.admin.role]}</small>
            </span>
            <button type="button" className="icon-b sm signout" aria-label="Sign out" title="Sign out" onClick={leave} disabled={leaving}>
              <Icon name="out" size={16} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

export function Page({ photo, title, sub, actions, children }: { photo: keyof typeof PHOTOS; title: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = `${typeof title === 'string' ? title : 'Admin'} · Pune Explorer admin`;
  }, [title]);
  return (
    <>
      <div className="band" style={{ backgroundImage: `url(${PHOTOS[photo]})` }} aria-hidden="true" />
      <header className="top">
        <div>
          <h1>{title}</h1>
          {sub && <p>{sub}</p>}
        </div>
        <div className="top-r">
          <SearchBox />
          {actions}
          <Bell />
        </div>
      </header>
      <div className="content">{children}</div>
    </>
  );
}

/** Signed-in frame. The main area remounts per page so the kit's enter motion plays each time. */
export function Layout() {
  const location = useLocation();
  const page = location.pathname.split('/')[1] ?? '';
  useInboxPolling();
  return (
    <SearchProvider>
      <div className="app view">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Sidebar />
        <main id="main" className="main view enter" key={page}>
          <Outlet />
        </main>
        <Toaster />
      </div>
    </SearchProvider>
  );
}
