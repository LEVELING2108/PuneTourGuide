import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { GoogleButton } from '../../components/GoogleButton';
import { GoogleG } from '../../components/GoogleG';
import { Button, ButtonLink, Icon, Segmented, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KaachScreen } from './shell';
import { sentence } from './text';

/**
 * Kaach Log in (design-kit/kaach reference 1-4). No Marathi line (SPEC §3). Keeps Continue with Google, which the
 * kit leaves out, and the Email / Mobile switch only while server texts reach every number (v.phoneLogin).
 */
export default function KaachLoginView({ v }: ViewProps) {
  const { t } = useTranslation();

  return (
    <KaachScreen
      name="Login"
      photo="night"
      tabs={false}
      footer={
        <div className="k-app__cta">
          <ButtonLink to="/signup" variant="second">
            {t('auth.createAccount')}
          </ButtonLink>
        </div>
      }
    >
      <div className="k-app__top" />
      <Title>
        <span className="k-on-photo">{`${t('login.title1')} ${t('login.title2')}`}</span>
      </Title>
      <p className="k-start__text k-on-photo">{t('login.intro')}</p>

      <div className="k-glass k-card k-form">
        <GoogleButton context="signin" onToken={v.googleToken} onUnavailable={v.googleUnavailable}>
          <Link to="/" className="k-btn k-glass k-auth__google">
            <GoogleG />
            {t('auth.google')}
          </Link>
        </GoogleButton>
        <p className="k-small k-muted k-auth__or">{t('auth.or')}</p>

        {v.phoneLogin && (
          <Segmented
            label={t('login.with')}
            value={v.isEmail ? 'email' : 'phone'}
            onChange={(m) => (m === 'email' ? v.pickEmail() : v.pickPhone())}
            options={[
              { value: 'email', label: t('auth.emailTab') },
              { value: 'phone', label: t('auth.mobileTab') },
            ]}
          />
        )}

        {v.isEmail ? (
          <>
            <label className="k-field">
              <span>{sentence(t('auth.emailLabel'))}</span>
              <span className="k-input k-glass k-smoke">
                <Icon name="mail" size={18} />
                <input type="email" placeholder="you@example.com" autoComplete="email" value={v.email} onChange={v.onEmail} onKeyDown={v.onEnter} />
              </span>
            </label>
            <div className="k-field">
              {/* Not a <label>: it holds the eye button and the Forgot link */}
              <span id="k-login-pw">{sentence(t('auth.passwordLabel'))}</span>
              <span className="k-input k-glass k-smoke k-auth__pw">
                <Icon name="lock" size={18} />
                <input aria-labelledby="k-login-pw" type={v.pwType} placeholder={t('login.pwHint')} autoComplete="current-password" value={v.password} onChange={v.onPassword} onKeyDown={v.onEnter} />
                <button type="button" className="k-auth__eye" onClick={v.toggleShow} aria-label={v.showLabel}>
                  <Icon name={v.shown ? 'eyeOff' : 'eye'} size={18} />
                </button>
                <Link to="/forgot" className="k-auth__forgot">
                  {t('login.forgot')}
                </Link>
              </span>
            </div>
            {v.error && (
              <p role="alert" className="k-small k-start__error">
                {v.error}
              </p>
            )}
            <Button onClick={v.submitEmail} aria-disabled={v.busy}>
              {v.loginLabel}
            </Button>
          </>
        ) : (
          <>
            <label className="k-field">
              <span>{sentence(t('auth.mobileLabel'))}</span>
              <span className="k-input k-glass k-smoke" dir="ltr">
                <Icon name="phone" size={18} />
                <span className="k-muted">+91</span>
                <input type="tel" inputMode="numeric" autoComplete="tel-national" aria-label={t('auth.mobileTab')} placeholder="98XXX XXXXX" value={v.phone} onChange={v.onPhone} onKeyDown={v.onEnter} />
              </span>
            </label>
            <p className="k-small k-muted k-auth__note">{t('login.codeNote')}</p>
            {v.error && (
              <p role="alert" className="k-small k-start__error">
                {v.error}
              </p>
            )}
            <Button onClick={v.sendCode} aria-disabled={v.busy}>
              {v.sendLabel}
            </Button>
          </>
        )}
      </div>

      <Link to="/" className="k-link k-auth__skip">
        <Icon name="shield" size={16} />
        {t('login.skip')}
      </Link>
    </KaachScreen>
  );
}
