import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';

/** Kaach Sign out (design-kit/kaach reference 5-8): a centred glass card. SOS stays on screen. */
export default function KaachSignOutView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('SignOut');
  const line = mr.title('signOut.title');

  return (
    <KaachScreen name="SignOut" photo="night" tabs={false}>
      <div className="k-signout">
        <section className="k-glass k-frost k-arrive" role="dialog" aria-labelledby="k-signout-title">
          <span className="k-tile k-glass" aria-hidden="true">
            <Icon name="out" size={22} />
          </span>
          <div style={{ display: 'grid', gap: 2 }}>
            <h1 id="k-signout-title" className="k-title k-title--sm" style={{ margin: 0 }}>
              {t('signOut.title')}
            </h1>
            {line && (
              <span className="k-mr" lang="mr">
                {line}
              </span>
            )}
          </div>
          <p className="k-muted" style={{ margin: 0 }}>
            {t('signOut.text')}
          </p>
          <p className="k-small k-signout__sos">
            <Icon name="shield" size={16} />
            <span>{t('signOut.sosNote')}</span>
          </p>
          <Link to="/login" onClick={v.signOut} className="k-btn k-glass k-main">
            {t('signOut.confirm')}
          </Link>
          <Link to="/profile" className="k-btn k-glass">
            {t('common.cancel')}
          </Link>
          <Link to="/settings/delete-account" className="k-link k-signout__delete">
            {t('signOut.deleteLink')}
          </Link>
        </section>
      </div>
    </KaachScreen>
  );
}
