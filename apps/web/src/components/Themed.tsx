import type { ComponentType, ReactNode } from 'react';
import { useTheme } from '../stores/theme';
import type { ViewProps, ViewValues } from '../views/types';

type Props = {
  classic: ComponentType<ViewProps>;
  deccan: ComponentType<ViewProps>;
  /** The Kaach view; until a screen has one, Kaach shows the Classic view in Kaach's dark colours. */
  kaach?: ComponentType<ViewProps>;
  v: ViewValues;
};

/** Renders the Classic, Deccan or Kaach view of a screen with the same values. */
export function Themed({ classic: Classic, deccan: Deccan, kaach: Kaach, v }: Props) {
  const theme = useTheme();
  if (theme === 'deccan') return <Deccan v={v} />;
  if (theme === 'kaach' && Kaach) return <Kaach v={v} />;
  return <Classic v={v} />;
}

/** Deccan-only decorations (zari border, skyline, Marathi kicker, stamps). */
export function DeccanOnly({ children }: { children: ReactNode }) {
  return useTheme() === 'deccan' ? <>{children}</> : null;
}
