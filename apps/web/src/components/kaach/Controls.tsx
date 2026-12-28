/* Kaach controls. Class names come from src/styles/kaach.css. */
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { Icon, type IconName } from './icons';
import { KAACH_TABS, type TabItem } from './tabs';

/** Done or not, as a round tick box: a shape and not only a colour. Put it inside the button that toggles it. */
export function Tick({ on }: { on: boolean }) {
  return (
    <span className={cx('k-tick', on && 'k-tick--on')} aria-hidden="true">
      {on && <Icon name="check" size={14} strokeWidth={2.5} />}
    </span>
  );
}

/** main = solid white (ONE per screen) · second = clear glass · sos = red (SOS flow only) · done = green · onSos = white on red */
export type ButtonVariant = 'main' | 'second' | 'sos' | 'done' | 'onSos';

const VARIANT: Record<ButtonVariant, string> = {
  main: 'k-glass k-main',
  second: 'k-glass',
  sos: 'k-glass k-sos',
  done: 'k-glass k-done',
  onSos: 'k-glass k-on-sos',
};

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: IconName;
}

export function Button({ variant = 'main', icon, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={cx('k-btn', VARIANT[variant], className)} {...rest}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

export interface ButtonLinkProps {
  to: string;
  variant?: ButtonVariant;
  icon?: IconName;
  /** Animate with the View Transitions API (place photo grows from its thumbnail). */
  viewTransition?: boolean;
  className?: string;
  children: ReactNode;
}

export function ButtonLink({ to, variant = 'main', icon, viewTransition, className, children }: ButtonLinkProps) {
  return (
    <Link to={to} viewTransition={viewTransition} className={cx('k-btn', VARIANT[variant], className)}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </Link>
  );
}

/** Top-right SOS, same size and place on every screen except the SOS flow itself. Restyle only: keep the app's own onClick. */
export function SosButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" className={cx('k-sos-btn k-glass k-sos', className)} onClick={onClick} aria-label="SOS: get help now">
      <Icon name="shield" size={16} strokeWidth={2.4} />
      SOS
    </button>
  );
}

export function IconTile({ icon, label, onClick, main }: { icon: IconName; label: string; onClick?: () => void; main?: boolean }) {
  return (
    <button type="button" className={cx('k-tile k-glass', main && 'k-main')} onClick={onClick} aria-label={label}>
      <Icon name={icon} />
    </button>
  );
}

export function Chip({ selected, children, onClick, icon }: { selected?: boolean; children: ReactNode; onClick?: () => void; icon?: IconName }) {
  return (
    <button type="button" className="k-chip k-glass" aria-pressed={selected ?? false} onClick={onClick}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  id: string;
  hint?: ReactNode;
}

export function Field({ label, id, hint, className, ...input }: FieldProps) {
  return (
    <div className="k-field">
      <label htmlFor={id} className="k-label">
        {label}
      </label>
      <input id={id} className={cx('k-input k-glass k-smoke', className)} {...input} />
      {hint && <span className="k-small k-muted">{hint}</span>}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="k-switch" onClick={() => onChange(!checked)}>
      <i aria-hidden="true" />
    </button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="k-seg k-glass k-smoke" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function TabBar({ items = KAACH_TABS }: { items?: TabItem[] }) {
  return (
    <nav className="k-tabs k-glass k-frost" aria-label="Main">
      {items.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end}>
          <Icon name={t.icon} size={22} />
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
