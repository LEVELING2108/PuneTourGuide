import type { IconName } from './icons';

/** Bottom tabs. Labels are translated when the tab bar is wired in (K1). */
export interface TabItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

export const KAACH_TABS: TabItem[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/explore', label: 'Explore', icon: 'compass' },
  { to: '/map', label: 'Map', icon: 'map' },
  { to: '/plan', label: 'Plan', icon: 'cal' },
  { to: '/profile', label: 'Profile', icon: 'user' },
];
