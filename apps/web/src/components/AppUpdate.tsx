import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useAppUpdate, type UpdateState } from '../features/appUpdate';
import { Sheet } from './Sheet';

/** Opens the APK download in the phone's browser; Android then installs it over this app. */
const download = (url: string) => {
  window.location.href = url;
};

const button = { height: '56px', borderRadius: '28px', border: 'none', fontFamily: 'var(--font-body)', fontSize: '15px', fontWeight: 600, cursor: 'pointer' } as const;

/** Android app only: "Update available" sheet, or a "Please update" screen that keeps SOS one tap away. */
export function AppUpdate({ initial }: { initial?: UpdateState }) {
  const [checked, later] = useAppUpdate();
  const state = initial ?? checked;
  const { t } = useTranslation();
  const { pathname } = useLocation();

  if (state.kind === 'available') {
    return (
      <Sheet title={t('update.title')} detail={t('update.detail', { version: state.name, size: state.sizeMb })} cancel={t('update.later')} onClose={later}>
        <button className="sheet-option" onClick={() => download(state.url)} style={{ ...button, marginTop: '4px', background: 'var(--primary)', color: 'var(--surface)' }}>
          {t('update.now')}
        </button>
      </Sheet>
    );
  }

  // Never cover the SOS screen
  if (state.kind !== 'required' || pathname.startsWith('/sos')) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="update-title" style={{ position: 'fixed', inset: 0, zIndex: 30, background: 'var(--bg)', color: 'var(--ink)', fontFamily: 'var(--font-body)', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '14px', padding: '24px calc(24px + env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) calc(24px + env(safe-area-inset-left))' }}>
      <h1 id="update-title" style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '34px', fontWeight: 400, lineHeight: 1.05 }}>{t('update.required')}</h1>
      <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.45, color: 'var(--muted)' }}>{t('update.requiredText')}</p>
      <button onClick={() => download(state.url)} style={{ ...button, marginTop: '10px', background: 'var(--primary)', color: 'var(--surface)' }}>
        {t('update.now')}
      </button>
      <Link to="/sos" style={{ ...button, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', background: 'var(--sos)', color: '#fff' }}>
        {t('update.sos')}
      </Link>
    </div>
  );
}
