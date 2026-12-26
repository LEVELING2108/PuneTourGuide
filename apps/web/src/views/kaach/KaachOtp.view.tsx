import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, Icon, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KaachScreen } from './shell';
import { sentence } from './text';

/** Keep "+91 90••• ••210" left to right inside Urdu and other right-to-left sentences. */
const LRI = '\u2066';
const PDI = '\u2069';

type Cell = { d: string; filled: boolean; caret: boolean };

/**
 * Kaach "Check your messages" (design-kit/kaach reference 1-6). No Marathi line (SPEC §3). One real input sits over
 * the six boxes, so typing, pasting and the phone's own code fill all work as before.
 */
export default function KaachOtpView({ v }: ViewProps) {
  const { t } = useTranslation();

  return (
    <KaachScreen name="Otp" photo="night" tabs={false}>
      <div className="k-app__top">
        <Link to="/login" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <Title>
        <span className="k-on-photo">{`${t('otp.title1')} ${t('otp.title2')}`}</span>
      </Title>
      <p className="k-start__text k-on-photo">
        <Trans i18nKey="otp.sentTo" values={{ phone: `${LRI}${v.phoneMasked}${PDI}` }} components={{ b: <b /> }} />{' '}
        <Link to="/login" className="k-link k-auth__inline">
          {t('otp.changeIt')}
        </Link>
      </p>

      <div className="k-glass k-card k-form">
        <label className="k-field">
          <span>{sentence(t('otp.enterCode'))}</span>
          <span className="k-otp" dir="ltr">
            {(v.cells as Cell[]).map((c, i) => (
              <span key={i} className={`k-otp__cell k-glass k-smoke${c.filled ? ' is-filled' : ''}${c.caret ? ' is-next' : ''}`} aria-hidden="true">
                {c.d}
              </span>
            ))}
            <input aria-label={t('otp.codeAria')} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={v.code} onChange={v.onCode} />
          </span>
        </label>
        <p className="k-small k-muted k-auth__note">{t('otp.autoFill')}</p>
        {v.error && (
          <p role="alert" className="k-small k-start__error">
            {v.error}
          </p>
        )}
        {v.devCode && <p className="k-small k-muted k-auth__note">{t('otp.devCode', { code: v.devCode })}</p>}
        <Button onClick={v.verify} aria-disabled={v.ctaDisabled}>
          {t('otp.verify')}
        </Button>
        <p className="k-small k-auth__resend">
          <span className="k-muted">{t('otp.didntGet')}</span>{' '}
          {v.waiting ? (
            <span className="k-muted">
              <Trans i18nKey="otp.resendIn" values={{ secs: v.secs }} components={{ b: <b /> }} />
            </span>
          ) : (
            <>
              <button type="button" className="k-link" onClick={v.resendSms}>
                {t('otp.resendSms')}
              </button>
              <i className="k-sep" aria-hidden="true" />
              <button type="button" className="k-link" onClick={v.callMe}>
                {t('otp.callMe')}
              </button>
            </>
          )}
        </p>
      </div>
    </KaachScreen>
  );
}
