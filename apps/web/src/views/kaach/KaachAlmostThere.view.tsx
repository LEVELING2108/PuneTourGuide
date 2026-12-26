import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, Icon, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { sentence } from './text';

/**
 * Kaach "Almost there" (design-kit/kaach reference 1-7): name, optional email and the Terms tick box for a new
 * mobile account. The tick box stays (the kit shows a sentence only): agreeing has to be the person's own act.
 */
export default function KaachAlmostThereView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('AlmostThere');

  return (
    <KaachScreen
      name="AlmostThere"
      photo="parvati"
      tabs={false}
      footer={
        <div className="k-app__cta">
          <Button onClick={v.submit} aria-disabled={v.ctaDisabled}>
            {t('phoneName.continue')}
          </Button>
        </div>
      }
    >
      <div className="k-app__top" />
      <Title mr={mr.fixed('deccan.almost')}>
        <span className="k-on-photo">{`${t('phoneName.title1')} ${t('phoneName.title2')}`}</span>
      </Title>
      {v.phoneMasked && <p className="k-start__text k-on-photo">{t('phoneName.verified', { phone: v.phoneMasked })}</p>}

      <div className="k-glass k-card k-form">
        <label className="k-field">
          <span>{sentence(t('phoneName.whatCall'))}</span>
          <span className="k-input k-glass k-smoke">
            <Icon name="user" size={18} />
            <input placeholder={t('auth.yourName')} autoComplete="name" maxLength={60} value={v.name} onChange={v.onName} />
          </span>
        </label>
        <label className="k-field">
          <span>
            {sentence(t('auth.emailLabel'))}
            <i className="k-sep" aria-hidden="true" />
            {t('phoneName.optional').toLocaleLowerCase()}
          </span>
          <span className="k-input k-glass k-smoke">
            <Icon name="mail" size={18} />
            <input type="email" placeholder="you@example.com" autoComplete="email" aria-label={t('phoneName.emailAria')} maxLength={254} value={v.email} onChange={v.onEmail} />
          </span>
          <span className="k-small k-muted">{t('phoneName.emailHint')}</span>
        </label>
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
      </div>
      <p className="k-small k-start__note">{t('phoneName.nextNote')}</p>
    </KaachScreen>
  );
}
