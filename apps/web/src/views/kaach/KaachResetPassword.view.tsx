import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, ButtonLink, Icon, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KaachScreen } from './shell';
import { sentence } from './text';

/**
 * Kaach Set a new password (design-kit/kaach reference 1-10), opened from the emailed link. No Marathi line (SPEC §3).
 * After a reset every old session is signed out, so it ends on Log in, as in the other themes.
 */
export default function KaachResetPasswordView({ v }: ViewProps) {
  const { t } = useTranslation();

  return (
    <KaachScreen name="ResetPassword" photo="night" tabs={false}>
      <div className="k-app__top" />
      <Title>
        <span className="k-on-photo">{v.done ? t('reset.changed') : `${t('reset.title1')} ${t('reset.title2')}`}</span>
      </Title>

      {v.done ? (
        <div className="k-glass k-card k-form" role="status">
          <p className="k-start__note">
            <Icon name="shield" size={18} />
            {t('reset.signedOut')}
          </p>
          <Button onClick={v.goLogin}>{t('auth.logIn')}</Button>
        </div>
      ) : !v.hasToken ? (
        <div className="k-glass k-card k-form">
          <p className="k-start__note">{t('reset.incomplete')}</p>
          <ButtonLink to="/forgot">{t('reset.newLink')}</ButtonLink>
        </div>
      ) : (
        <form className="k-glass k-card k-form" onSubmit={v.submit} noValidate>
          <label className="k-field">
            <span>{sentence(t('reset.newPwLabel'))}</span>
            <span className="k-input k-glass k-smoke">
              <Icon name="lock" size={18} />
              <input type={v.pwType} autoComplete="new-password" placeholder={t('signUp.pwHint')} aria-label={t('reset.newPw')} value={v.pw} onChange={v.onPw} />
            </span>
          </label>
          {v.pw && (
            <div className="k-auth__strength" data-score={v.score}>
              <span className="k-auth__bars" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <i key={i} className={i < v.score ? 'on' : undefined} />
                ))}
              </span>
              <span className="k-small" aria-live="polite">
                {v.strengthLabel}
              </span>
            </div>
          )}
          <label className="k-field">
            <span>{sentence(t('reset.againLabel'))}</span>
            <span className="k-input k-glass k-smoke">
              <Icon name="lock" size={18} />
              <input type={v.pwType} autoComplete="new-password" placeholder={t('reset.againAria')} aria-label={t('reset.againAria')} value={v.again} onChange={v.onAgain} />
            </span>
          </label>
          <div className="k-agree">
            <button type="button" className="k-agree__box k-glass" role="checkbox" aria-checked={v.show} aria-labelledby="k-show-text" onClick={v.toggleShow}>
              {v.show && <Icon name="check" size={16} strokeWidth={3} />}
            </button>
            <span id="k-show-text" className="k-small" onClick={v.toggleShow}>
              {t('reset.show')}
            </span>
          </div>
          {v.error && (
            <p role="alert" className="k-small k-start__error">
              {v.error}{' '}
              {v.linkBad && (
                <Link to="/forgot" className="k-link k-auth__inline">
                  {t('reset.newLink')}
                </Link>
              )}
            </p>
          )}
          <Button type="submit" aria-disabled={v.busy}>
            {t(v.busy === 'true' ? 'common.saving' : 'reset.save')}
          </Button>
        </form>
      )}
    </KaachScreen>
  );
}
