import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '../lib/api';
import { initials, num } from '../lib/format';
import { useCountUp } from '../lib/hooks';
import { Sparkline } from './Charts';
import { Icon } from './Icons';

/** Status always in words; the dot only repeats it (ADMIN.md §8). */
export function Pill({ tone = 'mute', children }: { tone?: 'ok' | 'warn' | 'bad' | 'sos' | 'blue' | 'mute'; children: ReactNode }) {
  return (
    <span className={`pill ${tone}`}>
      <i />
      {children}
    </span>
  );
}

export const Avatar = ({ name, size }: { name: string | null | undefined; size?: 'xl' }) => <span className={`av${size ? ` ${size}` : ''}`}>{initials(name)}</span>;

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Kpi({
  label,
  value,
  format = num,
  foot,
  spark,
  sparkColor = 'var(--blue)',
  sos,
  live,
  className = '',
}: {
  label: string;
  value: number | null;
  format?: (n: number | null) => string;
  foot?: ReactNode;
  spark?: (number | null)[];
  sparkColor?: string;
  sos?: boolean;
  live?: boolean;
  className?: string;
}) {
  const shown = useCountUp(value);
  return (
    <div className={`card kpi${sos ? ' k-sos' : ''}${live ? ' live' : ''} ${className}`}>
      <span className="lbl">{label}</span>
      <b className="val">{format(shown)}</b>
      {foot && <div className="kpi-b">{foot}</div>}
      {spark && spark.filter((v) => v !== null).length > 1 && (
        <div className="spk">
          <Sparkline values={spark} color={sparkColor} />
        </div>
      )}
    </div>
  );
}

export function Card({ title, aside, className = '', flush, children }: { title?: ReactNode; aside?: ReactNode; className?: string; flush?: boolean; children: ReactNode }) {
  return (
    <section className={`card ${className}${flush ? ' flush' : ''}`}>
      {title && (
        <div className="card-h" style={flush ? { padding: '20px 20px 0' } : undefined}>
          <h2>{title}</h2>
          {aside && <div>{aside}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kv({ rows, className = '' }: { rows: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={`kv ${className}`}>
      {rows.map(([k, v], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Note({ tone, icon = 'info', children }: { tone?: 'warn' | 'bad' | 'blue'; icon?: 'info' | 'warn' | 'lock'; children: ReactNode }) {
  return (
    <p className={`note${tone ? ` ${tone}` : ''}`}>
      <Icon name={icon} size={16} />
      <span>{children}</span>
    </p>
  );
}

/** Loading, failed and empty states for one block of data. */
export function Loadable({ loading, error, onRetry, children }: { loading: boolean; error: Error | null; onRetry?: () => void; children: ReactNode }) {
  if (error) {
    const denied = error instanceof ApiError && error.status === 403;
    return (
      <div className="lockcard" role="alert">
        <b>{denied ? 'Your role cannot see this' : 'Could not load this'}</b>
        <span className="sm">{denied ? 'Ask the Owner if you need it.' : error.message}</span>
        {!denied && onRetry && (
          <button type="button" className="btn sm" onClick={onRetry}>
            <Icon name="refresh" size={14} />
            Try again
          </button>
        )}
      </div>
    );
  }
  if (loading) {
    return (
      <p className="mut sm" role="status" aria-live="polite">
        Loading…
      </p>
    );
  }
  return <>{children}</>;
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="mut sm empty">{children}</p>;

/**
 * Right-hand drawer (SOS event, live share, job run, audit entry). Esc or the backdrop closes it,
 * focus moves in on open and back to where it was on close; the close animation plays first.
 */
export function Drawer({ title, sub, onClose, footer, wide, children }: { title: ReactNode; sub?: ReactNode; onClose: () => void; footer?: ReactNode; wide?: boolean; children: ReactNode }) {
  const [closing, setClosing] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(() => {});
  close.current = () => {
    if (closing) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return onClose();
    setClosing(true);
    window.setTimeout(onClose, 200);
  };

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>('.x-btn')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key === 'Tab' && panel.current) {
        // Keep Tab inside the drawer while it is open
        const items = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, []);

  return (
    <div className={`view overlay${closing ? ' closing' : ''}`}>
      <div className="ov" onClick={() => close.current()} />
      <div ref={panel} className={`drawer${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div className="drawer-h">
          <div>
            <h2 id="drawer-title">{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button type="button" className="x-btn" aria-label="Close" onClick={() => close.current()}>
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="drawer-b">{children}</div>
        {footer && <div className="drawer-f">{footer}</div>}
      </div>
    </div>
  );
}

export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="sec">
      <h4>{title}</h4>
      {hint && <p className="hint">{hint}</p>}
      {children}
    </div>
  );
}
