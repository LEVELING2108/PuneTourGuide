import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { when } from '../lib/format';
import { inboxText } from '../lib/inboxText';
import { useTopLayer } from '../lib/layers';
import { markAllRead, useInbox } from '../lib/inbox';
import type { InboxGroup } from '../lib/types';
import { Icon } from './Icons';
import { Seg } from './ui';

const WIDTH = 440;
const TABS: { value: 'all' | InboxGroup; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'safety', label: 'Safety' },
  { value: 'system', label: 'System' },
  { value: 'data', label: 'Data' },
];

/** The bell in each page header, with its panel (kit screen 21). */
export function Bell() {
  const inbox = useInbox();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const [tab, setTab] = useState<'all' | InboxGroup>('all');
  const [marking, setMarking] = useState(false);
  const isTop = useTopLayer(!!at);

  const close = (focusBack = true) => {
    setAt(null);
    if (focusBack) button.current?.focus();
  };
  const toggle = () => {
    if (at) return close();
    const r = button.current!.getBoundingClientRect();
    setAt({
      left: Math.max(8, Math.min(r.right - WIDTH, window.innerWidth - WIDTH - 8)),
      top: r.bottom + 8,
    });
  };

  useEffect(() => {
    if (!at) return;
    panel.current?.querySelector<HTMLElement>('.seg button[aria-pressed="true"]')?.focus({ preventScroll: true });
    const away = (e: Event) => {
      const t = e.target;
      if (t instanceof Node && (panel.current?.contains(t) || button.current?.contains(t))) return;
      setAt(null);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && isTop()) close();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', away);
    };
    // isTop reads a ref; the panel only needs wiring when it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  // Tab past the last row leaves the panel, like a menu
  const onPanelKey = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const items = [...panel.current!.querySelectorAll<HTMLElement>('button, a[href]')];
    if (!e.shiftKey && document.activeElement === items[items.length - 1]) close(false);
  };

  const unread = inbox?.unread.all ?? 0;
  const items = (inbox?.items ?? []).filter((i) => tab === 'all' || i.group === tab);
  const markAll = async () => {
    setMarking(true);
    try {
      await markAllRead();
    } finally {
      setMarking(false);
    }
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className="icon-b bell"
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        aria-expanded={!!at}
        aria-haspopup="dialog"
        title="Notifications"
        onClick={toggle}
      >
        <Icon name="bell" />
        {unread > 0 && <span className="ping" aria-hidden="true" />}
      </button>
      {at && (
        <div
          ref={panel}
          className="notif"
          role="dialog"
          aria-label="Notifications"
          style={{
            position: 'fixed',
            left: at.left,
            top: at.top,
            right: 'auto',
          }}
          onKeyDown={onPanelKey}
        >
          <div className="notif-h">
            <h2>Notifications</h2>
            {inbox && inbox.unread.all > inbox.items.filter((i) => i.ongoing && i.unread).length && (
              <button type="button" className="link" onClick={markAll} disabled={marking}>
                Mark all read
              </button>
            )}
          </div>
          <div className="notif-tabs">
            <Seg
              value={tab}
              onChange={setTab}
              label="Show"
              options={TABS.map((t) => ({
                value: t.value,
                label: t.value !== 'all' && inbox?.unread[t.value] ? `${t.label} (${inbox.unread[t.value]})` : t.label,
              }))}
            />
          </div>
          {!inbox ? (
            <p className="mut sm notif-empty" role="status">
              Loading…
            </p>
          ) : items.length ? (
            <ul aria-label="Latest">
              {items.map((i) => {
                const t = inboxText(i);
                return (
                  <li key={i.id} className={i.unread ? 'unread' : undefined}>
                    <span className={`tl-ic ${t.tone}`}>
                      <Icon name={t.icon} size={16} />
                    </span>
                    <span>
                      <Link to={i.link} onClick={() => close(false)}>
                        <b>{t.title}</b>
                      </Link>
                      <small>{t.detail}</small>
                    </span>
                    <time dateTime={i.at ?? undefined}>{i.ongoing ? 'Now' : when(i.at)}</time>
                    {i.unread && <span className="sr">New.</span>}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mut sm notif-empty">Nothing here in the last {inbox.days} days.</p>
          )}
          <div className="notif-f">
            <small className="mut">SOS alerts, texts, jobs and reports from the last {inbox?.days ?? 7} days</small>
          </div>
        </div>
      )}
    </>
  );
}
