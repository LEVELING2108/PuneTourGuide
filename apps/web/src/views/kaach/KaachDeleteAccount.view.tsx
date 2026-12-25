import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, Title } from '../../components/kaach';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { sentence } from './text';

export type KaachDeleteValues = {
  who: string;
  typed: string;
  onTyped: (s: string) => void;
  armed: boolean;
  busy: boolean;
  error: string;
  remove: () => void;
};

/** Kaach Delete account (design-kit/kaach reference 5-9). Typing DELETE still arms the red button, as in every theme. */
export default function KaachDeleteAccountView({ v }: { v: KaachDeleteValues }) {
  const { t } = useTranslation();
  const mr = useMarathiLine('DeleteAccount');

  return (
    <KaachScreen
      name="DeleteAccount"
      photo="night"
      tabs={false}
      footer={
        <div className="k-app__cta k-delete__cta">
          <button type="button" className="k-btn k-sos" onClick={v.remove} aria-disabled={!v.armed} style={{ opacity: v.armed ? 1 : 0.55 }}>
            {t(v.busy ? 'deleteAccount.deleting' : 'deleteAccount.confirm')}
          </button>
          <Link to="/settings" className="k-btn k-glass">
            {t('deleteAccount.keep')}
          </Link>
        </div>
      }
    >
      <div className="k-app__top">
        <Link to="/settings" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <div style={{ display: 'grid', gap: 'var(--k-1)' }}>
        <Title mr={mr.title('deleteAccount.title')}>{t('deleteAccount.title')}</Title>
        {v.who && <p className="k-on-photo k-small">{v.who}</p>}
      </div>

      <div className="k-glass k-card" style={{ display: 'grid', gap: 'var(--k-3)' }}>
        <b>{t('deleteAccount.removes')}</b>
        <ul className="k-delete__list">
          {(['item1', 'item2', 'item3', 'item4'] as const).map((k) => (
            <li key={k}>
              <Icon name="trash" size={18} />
              <span>{t(`deleteAccount.${k}`)}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="k-delete__note">
        <Icon name="shield" size={18} />
        <span>{t('deleteAccount.warning')}</span>
      </p>

      <label className="k-field">
        <span className="k-on-photo">{sentence(t('deleteAccount.typeToConfirm')).replace(/delete/, 'DELETE')}</span>
        <input
          className="k-input k-glass k-smoke"
          value={v.typed}
          onChange={(e) => v.onTyped(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && v.remove()}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          dir="ltr"
        />
      </label>
      {v.error && (
        <p role="alert" className="k-small" style={{ margin: 0, color: 'var(--k-sos-soft)' }}>
          {v.error}
        </p>
      )}
    </KaachScreen>
  );
}
