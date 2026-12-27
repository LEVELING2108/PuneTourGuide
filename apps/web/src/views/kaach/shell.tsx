import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import { Icon, PhotoScreen, type PhotoKey, type Scrim } from '../../components/kaach';

const TABS = [
  { to: '/', key: 'nav.home', icon: 'home', end: true },
  { to: '/explore', key: 'nav.explore', icon: 'compass' },
  { to: '/map', key: 'nav.map', icon: 'map' },
  { to: '/plan', key: 'nav.plan', icon: 'cal' },
  { to: '/profile', key: 'nav.profile', icon: 'user' },
] as const;

/** Bottom tabs as frosted glass. */
export function KaachTabs() {
  const { t } = useTranslation();
  return (
    <nav className="k-tabs k-glass k-frost" aria-label={t('nav.main')}>
      {TABS.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={'end' in tab ? tab.end : undefined}>
          <Icon name={tab.icon} size={22} />
          {t(tab.key)}
        </NavLink>
      ))}
    </nav>
  );
}

/** SOS, top right, same size and place on every Kaach screen (kit rule 7). Same link as the other themes. */
export function KaachSos() {
  const { t } = useTranslation();
  return (
    <Link to="/sos" className="k-sos-btn k-glass k-sos k-app__sos" aria-label={t('nav.sos')}>
      <Icon name="shield" size={16} strokeWidth={2.4} />
      SOS
    </Link>
  );
}

/**
 * A Kaach screen inside the app frame: photo, scrim, a scrolling body, SOS at the top right and the tab bar.
 * `name` gives the root class `scr scr-kaach-<name>`, as the other themes' views do.
 */
export function KaachScreen({
  name,
  photo,
  scrim,
  tabs = true,
  sos = true,
  footer,
  focusable,
  children,
}: {
  name: string;
  photo?: PhotoKey;
  scrim?: Scrim;
  tabs?: boolean;
  sos?: boolean;
  /** Pinned above the tab bar or the bottom edge, outside the scrolling body. */
  footer?: ReactNode;
  /** The body can hold no link or button of its own: lets the keyboard scroll it. */
  focusable?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`scr scr-kaach-${name}`} style={{ width: '100%', height: '100%', position: 'relative' }}>
      <PhotoScreen photo={photo} scrim={scrim} className="k-app">
        <div className={`k-app__body${tabs ? ' k-app__body--tabs' : ''}`} data-scroll="" tabIndex={focusable ? 0 : undefined}>
          {children}
        </div>
        {footer}
        {sos && <KaachSos />}
        {tabs && <KaachTabs />}
      </PhotoScreen>
    </div>
  );
}
