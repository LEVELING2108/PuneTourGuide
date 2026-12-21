/* Toasts, banners, loading and empty states. */
import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';
import { PhotoScreen, Title } from './Screen';
import type { PhotoKey } from './photos';

export function Toast({ children, icon = 'check', tone = 'glass' }: { children: ReactNode; icon?: IconName; tone?: 'glass' | 'done' }) {
  return (
    <div className={`k-toast k-glass ${tone === 'done' ? 'k-done' : 'k-frost'}`} role="status" aria-live="polite">
      <Icon name={icon} size={18} />
      {children}
    </div>
  );
}

export function OfflineBanner({ savedAt }: { savedAt?: string }) {
  return (
    <div className="k-glass k-smoke k-card" role="status" style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '12px 16px' }}>
      <Icon name="wifi" size={18} />
      <span>
        <b>Weak signal.</b> <span className="k-muted">Showing what's saved on this phone{savedAt ? `, from ${savedAt}` : ''}.</span>
      </span>
    </div>
  );
}

export function Skeleton({ height = 52, width = '100%' }: { height?: number; width?: number | string }) {
  return <div className="k-skeleton" style={{ height, width }} aria-hidden="true" />;
}

/** Empty and error states keep a photo and one clear next step. */
export function EmptyState({ photo, title, mr, body, action }: { photo: PhotoKey; title: string; mr?: string | null; body: ReactNode; action?: ReactNode }) {
  return (
    <PhotoScreen photo={photo} scrim="flat">
      <div style={{ position: 'absolute', insetInline: 20, bottom: 116, display: 'grid', gap: 16 }}>
        <Title mr={mr}>{title}</Title>
        <p className="k-muted k-on-photo" style={{ margin: 0 }}>
          {body}
        </p>
        {action}
      </div>
    </PhotoScreen>
  );
}
