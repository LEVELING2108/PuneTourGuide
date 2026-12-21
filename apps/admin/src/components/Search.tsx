import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { api, ApiError, errorText } from '../lib/api';
import { ACTIONS, actionsMatching } from '../lib/auditWords';
import { date, when } from '../lib/format';
import { useCan } from '../lib/hooks';
import { useTopLayer } from '../lib/layers';
import { SearchOpen, useOpenSearch } from '../lib/searchOpen';
import { STATUS_PILL } from '../lib/places';
import type { Permission, SearchReply } from '../lib/types';
import { Icon, type IconName } from './Icons';
import { Avatar } from './ui';


const PAUSE_MS = 200;

type Row = {
  key: string;
  group: string;
  to: string;
  title: string;
  sub?: string;
  icon?: IconName;
  avatar?: string | null;
};

const PAGES: {
  to: string;
  title: string;
  sub: string;
  icon: IconName;
  perm: Permission;
  words: string;
}[] = [
  {
    to: '/',
    title: 'Overview',
    sub: 'Totals, charts and what needs attention',
    icon: 'overview',
    perm: 'dashboards.view',
    words: 'overview home dashboard',
  },
  {
    to: '/users',
    title: 'Users',
    sub: 'Find and help people',
    icon: 'users',
    perm: 'users.view',
    words: 'users people accounts',
  },
  {
    to: '/safety',
    title: 'Safety & SOS',
    sub: 'SOS alerts, live shares and texts',
    icon: 'shield',
    perm: 'dashboards.view',
    words: 'safety sos alerts live shares texts sms',
  },
  {
    to: '/system',
    title: 'System',
    sub: 'Services, jobs and traffic',
    icon: 'server',
    perm: 'dashboards.view',
    words: 'system server services jobs traffic health',
  },
  {
    to: '/places',
    title: 'Places & data',
    sub: 'Edit places and fix reports',
    icon: 'pin',
    perm: 'places.edit',
    words: 'places data reports catalogue',
  },
  {
    to: '/audit',
    title: 'Audit & roles',
    sub: 'Everything admins did',
    icon: 'list',
    perm: 'dashboards.view',
    words: 'audit log roles admins history',
  },
  {
    to: '/audit/invite',
    title: 'Invite an admin',
    sub: 'Send a one-time setup link',
    icon: 'plus',
    perm: 'admins.manage',
    words: 'invite admin add new team',
  },
  {
    to: '/places/new',
    title: 'Add a place',
    sub: 'Starts as a draft',
    icon: 'plus',
    perm: 'places.manage',
    words: 'add new place create',
  },
];

/** The typed words, marked where they appear (case ignored). */
function Marked({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function SearchWindow({ onClose }: { onClose: () => void }) {
  const can = useCan();
  const navigate = useNavigate();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const isTop = useTopLayer();
  const [q, setQ] = useState('');
  const [reply, setReply] = useState<SearchReply | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hl, setHl] = useState(0);
  const term = q.trim();
  const searchable = term.length >= 2 || /^\d$/.test(term);

  // Focus in on open; back where it was on close
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => before?.focus?.();
  }, []);

  // Asks after a short pause in typing; an older answer never replaces a newer one
  useEffect(() => {
    if (!searchable) {
      setReply(null);
      setError(null);
      setBusy(false);
      return;
    }
    let live = true;
    setBusy(true);
    const t = window.setTimeout(() => {
      const actions = actionsMatching(term);
      api<SearchReply>(`/search?q=${encodeURIComponent(term)}${actions.length ? `&actions=${actions.join(',')}` : ''}`).then(
        (r) => {
          if (!live) return;
          setReply(r);
          setError(null);
          setBusy(false);
        },
        (e: unknown) => {
          if (!live) return;
          setError(e instanceof ApiError && e.status === 429 ? 'Too many searches in a minute. Wait a moment and type again.' : errorText(e));
          setBusy(false);
        }
      );
    }, PAUSE_MS);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [term, searchable]);

  const rows = useMemo(() => {
    const out: Row[] = [];
    const fresh = reply && reply.q === term ? reply : null;
    for (const u of fresh?.users ?? []) {
      out.push({
        key: `u${u.id}`,
        group: 'Users',
        to: `/users/${u.id}`,
        title: u.name ?? 'No name',
        sub: [`U-${u.id}`, u.email ?? u.phone, `joined ${date(u.createdAt)}`].filter(Boolean).join(', '),
        avatar: u.name,
      });
    }
    for (const p of fresh?.places ?? []) {
      out.push({
        key: `p${p.id}`,
        group: 'Places',
        to: `/places/${p.id}`,
        title: p.name,
        sub: [p.nameMr, p.area, STATUS_PILL[p.status].text].filter(Boolean).join(', '),
        icon: 'pin',
      });
    }
    for (const a of fresh?.audit ?? []) {
      out.push({
        key: `a${a.id}`,
        group: 'Audit log',
        to: `/audit/${a.id}`,
        title: `${ACTIONS[a.action] ?? a.action}${a.targetId ? ` (${a.targetType} ${a.targetId})` : ''}`,
        sub: `${a.admin ?? 'An admin'}, ${when(a.at)}`,
        icon: 'list',
      });
    }
    const lower = term.toLowerCase();
    if (fresh?.contact && can('users.view')) {
      out.push({
        key: 'contact',
        group: 'Go to',
        to: `/users?q=${encodeURIComponent(term)}`,
        title: `Find the user with this ${fresh.contact === 'email' ? 'email' : 'phone number'}`,
        sub: 'Opens Users. Looking someone up by contact is written to the audit log.',
        icon: 'users',
      });
    } else if (term && can('users.view')) {
      out.push({
        key: 'users-q',
        group: 'Go to',
        to: `/users?q=${encodeURIComponent(term)}`,
        title: 'Users',
        sub: `Open the users list filtered by “${term}”`,
        icon: 'users',
      });
    }
    for (const p of PAGES) {
      if (!can(p.perm)) continue;
      if (term && !p.title.toLowerCase().includes(lower) && !p.words.includes(lower)) continue;
      out.push({
        key: `go${p.to}`,
        group: 'Go to',
        to: p.to,
        title: p.title,
        sub: p.sub,
        icon: p.icon,
      });
    }
    return out;
  }, [reply, term, can]);

  useEffect(() => setHl(0), [rows]);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [hl]);

  const open = (r: Row | undefined) => {
    if (!r) return;
    onClose();
    navigate(r.to);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isTop()) {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (rows.length) setHl((h) => (h + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(rows[hl]);
    } else if (e.key === 'Tab') {
      // One field: Tab stays in the window
      e.preventDefault();
    }
  };

  const groups: { name: string; rows: { row: Row; index: number }[] }[] = [];
  rows.forEach((row, index) => {
    const g = groups.find((x) => x.name === row.group) ?? groups[groups.push({ name: row.group, rows: [] }) - 1];
    g.rows.push({ row, index });
  });
  const nothing = searchable && !busy && !error && reply?.q === term && !reply.contact && !rows.some((r) => r.group !== 'Go to');

  return createPortal(
    <div className="view overlay search-ov">
      <div className="ov" onClick={onClose} />
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Search" onKeyDown={onKey}>
        <div className="cmdk-in">
          <Icon name="search" size={20} />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={rows[hl] ? `${listId}-${hl}` : undefined}
            aria-autocomplete="list"
            aria-label="Search users, places and the audit log"
            placeholder="Search users, places, the audit log"
            maxLength={120}
            spellCheck={false}
            autoComplete="off"
          />
          <button type="button" className="kbd-b" onClick={onClose} aria-label="Close search">
            <kbd>Esc</kbd>
          </button>
        </div>
        <div ref={list} className="cmdk-b" id={listId} role="listbox" aria-label="Results">
          {groups.map((g) => (
            <div key={g.name} role="group" aria-label={g.name}>
              <div className="cmdk-g" aria-hidden="true">
                {g.name}
              </div>
              {g.rows.map(({ row, index }) => (
                <div
                  key={row.key}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === hl}
                  className={`cmdk-r${index === hl ? ' hl' : ''}`}
                  onMouseMove={() => index !== hl && setHl(index)}
                  onClick={() => open(row)}
                >
                  {row.icon ? (
                    <span className="tl-ic">
                      <Icon name={row.icon} size={16} />
                    </span>
                  ) : (
                    <Avatar name={row.avatar} />
                  )}
                  <span>
                    <b>
                      <Marked text={row.title} q={row.group === 'Go to' ? '' : term} />
                    </b>
                    {row.sub && (
                      <small>
                        <Marked text={row.sub} q={row.group === 'Go to' ? '' : term} />
                      </small>
                    )}
                  </span>
                  {index === hl ? <kbd aria-hidden="true">Enter</kbd> : <span />}
                </div>
              ))}
            </div>
          ))}
          {(busy || error || nothing || (!searchable && term)) && (
            <p className={`mut sm cmdk-note${error ? ' bad' : ''}`} role="status" aria-live="polite">
              {error ?? (busy ? 'Searching…' : nothing ? `Nothing found for “${term}”.` : 'Type at least 2 characters.')}
            </p>
          )}
        </div>
        <div className="cmdk-f" aria-hidden="true">
          <span>
            <kbd>
              <Icon name="arrowUp" size={12} />
            </kbd>{' '}
            <kbd>
              <Icon name="arrowDown" size={12} />
            </kbd>{' '}
            move
          </span>
          <span>
            <kbd>Enter</kbd> open
          </span>
          <span>
            <kbd>/</kbd> search from anywhere
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Keys and state for the search window; Layout wraps the console in it once. */
export function SearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
      const k = e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey;
      const slash = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !typing;
      if (!k && !slash) return;
      // Not over a dialog: a half-written reason stays where it is
      if (!k && document.querySelector('.dlg-wrap')) return;
      e.preventDefault();
      setOpen(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <SearchOpen.Provider value={() => setOpen(true)}>
      {children}
      {open && <SearchWindow onClose={() => setOpen(false)} />}
    </SearchOpen.Provider>
  );
}

/** The search box in each page header: opens the window. */
export function SearchBox() {
  const openSearch = useOpenSearch();
  if (!openSearch) return null;
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <button type="button" className="search" onClick={openSearch} aria-label={`Search (/ or ${mac ? '⌘' : 'Ctrl+'}K)`} aria-haspopup="dialog">
      <Icon name="search" size={16} />
      <span>Search users, places, the audit log</span>
      <kbd>/</kbd>
    </button>
  );
}
