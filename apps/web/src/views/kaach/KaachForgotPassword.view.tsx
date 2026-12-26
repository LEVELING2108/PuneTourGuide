import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, Icon, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KaachScreen } from './shell';
import { sentence } from './text';

/**
 * Kaach Forgot password (design-kit/kaach reference 1-9). No Marathi line (SPEC §3). "Check your inbox" shows for
 * every email, as in the other themes. "Log in with a code instead" only while phone login is on.
 */
export default function KaachForgotPasswordView({ v }: ViewProps) {
  const { t } = useTranslation();

  return (
    <KaachScreen
      name="ForgotPassword"
      photo="night"
      tabs={false}
      footer={
        <div className="k-app__cta k-auth__foot">
          {v.phoneLogin ? (
            <Link to="/login" className="k-link">
              {t('forgot.codeInstead')}
            </Link>
          ) : (
            <Link to="/login" className="k-link">
              {t('auth.backToLogin')}
            </Link>
          )}
        </div>
      }
    >
      <div className="k-app__top">
        <Link to="/login" className="k-tile k-glass" aria-label={t('auth.backToLogin')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <Title>
        <span className="k-on-photo">{`${t('forgot.title1')} ${t('forgot.title2')}`}</span>
      </Title>
      <p className="k-start__text k-on-photo">{t('forgot.intro')}</p>

      {v.notSent ? (
        <div className="k-glass k-card k-form">
          <label className="k-field">
            <span>{sentence(t('auth.emailLabel'))}</span>
            <span className="k-input k-glass k-smoke">
              <Icon name="mail" size={18} />
              <input type="email" placeholder="you@example.com" autoComplete="email" value={v.email} onChange={v.onEmail} onKeyDown={v.onEnter} />
            </span>
          </label>
          {v.error && (
            <p role="alert" className="k-small k-start__error">
              {v.error}
            </p>
          )}
          <Button onClick={v.send} aria-disabled={v.busy ? 'true' : 'false'}>
            {t('forgot.send')}
          </Button>
        </div>
      ) : (
        <div className="k-glass k-card k-form" role="status">
          <div className="k-auth__sent">
            <span className="k-tile k-glass k-done" aria-hidden="true">
              <Icon name="mail" />
            </span>
            <div>
              <h2 className="k-auth__sentTitle">{t('forgot.checkInbox')}</h2>
              <p className="k-small k-muted">{t('forgot.onItsWay')}</p>
            </div>
          </div>
          <a className="k-btn k-glass k-main" href="mailto:">
            {t('forgot.openEmail')}
          </a>
          {v.devLink && (
            <a className="k-link k-auth__dev" href={v.devLink}>
              {t('forgot.devLink')}
            </a>
          )}
          <button type="button" className="k-link k-auth__again" onClick={v.again}>
            {t('forgot.sendAgain')}
          </button>
        </div>
      )}
    </KaachScreen>
  );
}
