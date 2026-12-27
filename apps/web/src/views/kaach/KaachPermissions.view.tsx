import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';

type Perm = { key: string; title: string; why: string; isLoc: boolean; granted: boolean; allow: () => void };

/**
 * Kaach Permissions (design-kit/kaach reference 1-3): Location and Motion cards with Allow / Allowed.
 * The same requests as the other themes, still made inside the tap (iOS only asks on a user gesture).
 */
export default function KaachPermissionsView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Permissions');
  const perms = (v.perms ?? []) as Perm[];

  return (
    <KaachScreen
      name="Permissions"
      photo="monsoon"
      tabs={false}
      focusable
      footer={
        <div className="k-app__cta k-start__foot">
          <Link to="/signup" className="k-btn k-glass k-main" onClick={v.done}>
            {v.ctaLabel}
          </Link>
          <div className="k-start__links">
            <Link to="/signup" className="k-link" onClick={v.done}>
              {t('perm.notNow')}
            </Link>
            <i className="k-sep" aria-hidden="true" />
            <Link to="/login" className="k-link" onClick={v.done}>
              {t('auth.logIn')}
            </Link>
          </div>
        </div>
      }
    >
      <div className="k-app__top" />
      <Title mr={mr.fixed('deccan.safetyOn')}>
        <span className="k-on-photo">{`${t('perm.t1')} ${t('perm.t2')}`}</span>
      </Title>
      <p className="k-start__text k-on-photo">{t('perm.intro')}</p>

      <div className="k-start__cards">
        {perms.map((p) => (
          <div key={p.key} className="k-glass k-card k-perm">
            <span className="k-tile k-glass" aria-hidden="true">
              <Icon name={p.isLoc ? 'pin' : 'vibrate'} size={20} />
            </span>
            <span className="k-perm__text">
              <b>{p.title}</b>
              <span className="k-small">{p.why}</span>
            </span>
            {p.granted ? (
              <span className="k-pill k-glass k-done k-perm__state">
                <Icon name="check" size={16} />
                {t('perm.allowed')}
              </span>
            ) : (
              <button type="button" className="k-chip k-glass k-perm__allow" aria-label={`${t('perm.allow')}: ${p.title}`} onClick={p.allow}>
                {t('perm.allow')}
              </button>
            )}
          </div>
        ))}
      </div>
      <p className="k-small k-start__note">
        <Icon name="lock" size={16} />
        <span>{t('perm.note')}</span>
      </p>
    </KaachScreen>
  );
}
