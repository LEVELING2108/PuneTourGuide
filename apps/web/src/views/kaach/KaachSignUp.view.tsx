import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { GoogleButton } from '../../components/GoogleButton';
import { GoogleG } from '../../components/GoogleG';
import { Button, Icon, Segmented, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KaachScreen } from './shell';
import { sentence } from './text';

/**
 * Kaach Sign up (design-kit/kaach reference 1-5). No Marathi line (SPEC §3). Keeps Sign up with Google, the
 * password strength bars and the Terms tick box (the kit shows a sentence only: agreeing has to be the person's own act).
 */
export default function KaachSignUpView({ v }: ViewProps) {
  const { t } = useTranslation();

  return (
    <KaachScreen
      name="SignUp"
      photo="night"
      tabs={false}
      footer={
        <div className="k-app__cta k-auth__foot">
          <Link to="/login" className="k-link">
            {t('signUp.haveAccount')} {t('auth.logIn')}
          </Link>
        </div>
      }
    >
      <div className="k-app__top" />
      <Title>
        <span className="k-on-photo">{`${t('signUp.title1')} ${t('signUp.title2')}`}</span>
      </Title>

      <div className="k-glass k-card k-form">
        <GoogleButton context="signup" onToken={v.googleToken} onUnavailable={v.googleUnavailable}>
          <Link to="/first-contact" className="k-btn k-glass k-auth__google">
            <GoogleG />
            {t('auth.googleSignUp')}
          </Link>
        </GoogleButton>
        <p className="k-small k-muted k-auth__or">{t('auth.or')}</p>

        {v.phoneLogin && (
          <Segmented
            label={t('signUp.with')}
            value={v.isEmail ? 'email' : 'phone'}
            onChange={(m) => (m === 'email' ? v.pickEmail() : v.pickPhone())}
            options={[
              { value: 'email', label: t('auth.emailTab') },
              { value: 'phone', label: t('auth.mobileTab') },
            ]}
          />
        )}

        <label className="k-field">
          <span>{sentence(t('signUp.nameLabel'))}</span>
          <span className="k-input k-glass k-smoke">
            <Icon name="user" size={18} />
            <input placeholder={t('auth.yourName')} autoComplete="name" maxLength={60} value={v.name} onChange={v.onName} />
          </span>
        </label>

        {v.isEmail ? (
          <>
            <label className="k-field">
              <span>{sentence(t('auth.emailLabel'))}</span>
              <span className="k-input k-glass k-smoke">
                <Icon name="mail" size={18} />
                <input type="email" placeholder="you@example.com" autoComplete="email" value={v.email} onChange={v.onEmail} />
              </span>
            </label>
            <label className="k-field">
              <span>{sentence(t('auth.passwordLabel'))}</span>
              <span className="k-input k-glass k-smoke">
                <Icon name="lock" size={18} />
                <input type="password" placeholder={t('signUp.pwHint')} autoComplete="new-password" value={v.pw} onChange={v.onPw} />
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
          </>
        ) : (
          <>
            <label className="k-field">
              <span>{sentence(t('auth.mobileLabel'))}</span>
              <span className="k-input k-glass k-smoke" dir="ltr">
                <Icon name="phone" size={18} />
                <span className="k-muted">+91</span>
                <input type="tel" inputMode="numeric" autoComplete="tel-national" aria-label={t('auth.mobileTab')} placeholder="98XXX XXXXX" value={v.phone} onChange={v.onPhone} />
              </span>
            </label>
            <p className="k-small k-muted k-auth__note">{t('signUp.phoneNote')}</p>
          </>
        )}

        <div className="k-agree">
          <button type="button" className="k-agree__box k-glass" role="checkbox" aria-checked={v.agreeChecked} aria-labelledby="k-agree-text" onClick={v.toggleAgree}>
            {v.agreeChecked === 'true' && <Icon name="check" size={16} strokeWidth={3} />}
          </button>
          <span id="k-agree-text" className="k-small" onClick={v.agreeTextClick}>
            <Trans i18nKey="auth.agree" components={{ terms: <Link to="/terms" className="k-link" />, privacy: <Link to="/privacy" className="k-link" /> }} />
          </span>
        </div>
        {v.error && (
          <p role="alert" className="k-small k-start__error">
            {v.error}
          </p>
        )}
        <Button onClick={v.submit} aria-disabled={v.ctaDisabled}>
          {v.ctaLabel}
        </Button>
      </div>
    </KaachScreen>
  );
}
