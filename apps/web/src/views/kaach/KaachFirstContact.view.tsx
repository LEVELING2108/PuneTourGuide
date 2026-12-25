import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, Icon, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { sentence } from './text';

const MARK = '\u2063';

type Rel = { key: string; label: string; checked: string; pick: () => void };

/**
 * Kaach first emergency contact (design-kit/kaach reference 1-8): name, relation, mobile number, then Save or Skip.
 * Kept from the other themes, though the kit leaves them out: Pick from my contacts, and the preview of the real
 * SOS text this person would get.
 */
export default function KaachFirstContactView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('FirstContact');
  const rels = (v.rels ?? []) as Rel[];
  // Sentence case for the label, but the contact's name as typed
  const willGet = v.who ? sentence(t('onboard.willGet', { who: MARK })).replace(MARK, v.who) : sentence(t('onboard.theyWillGet'));

  return (
    <KaachScreen
      name="FirstContact"
      photo="lake"
      tabs={false}
      footer={
        <div className="k-app__cta k-start__foot">
          <Button onClick={v.save} aria-disabled={v.saveDisabled}>
            {t('onboard.save')}
          </Button>
          <div className="k-start__links">
            <Link to="/" className="k-link" onClick={v.skip}>
              {t('onboard.skip')}
            </Link>
          </div>
        </div>
      }
    >
      <div className="k-app__top">
        <span className="k-pill k-glass">{t('onboard.step', { n: 2, total: 2 })}</span>
      </div>
      <Title mr={mr.fixed('deccan.whoAlert')}>
        <span className="k-on-photo">{`${t('onboard.t1')} ${t('onboard.t2')}`}</span>
      </Title>
      <p className="k-start__text k-on-photo">{t('onboard.intro')}</p>

      <div className="k-glass k-card k-form">
        <Button variant="second" icon="user" onClick={v.pickContact}>
          {v.pickLabel}
        </Button>
        <p className="k-small k-muted k-start__or">{t('onboard.manual')}</p>
        <label className="k-field">
          <span>{sentence(t('signUp.nameLabel'))}</span>
          <span className="k-input k-glass k-smoke">
            <Icon name="user" size={18} />
            <input placeholder={t('onboard.nameHint')} aria-label={t('onboard.theirName')} maxLength={60} value={v.name} onChange={v.onName} />
          </span>
        </label>
        <div className="k-field">
          <span id="k-rel">{t('contactEdit.relation')}</span>
          <div className="k-start__chips" role="radiogroup" aria-labelledby="k-rel">
            {rels.map((r) => (
              <button key={r.key} type="button" className="k-chip k-glass" role="radio" aria-checked={r.checked === 'true'} onClick={r.pick}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <label className="k-field">
          <span>{sentence(t('auth.mobileLabel'))}</span>
          <span className="k-input k-glass k-smoke" dir="ltr">
            <Icon name="phone" size={18} />
            <span className="k-muted">+91</span>
            <input type="tel" inputMode="numeric" aria-label={t('onboard.theirMobile')} autoComplete="off" placeholder="98XXX XXXXX" value={v.phone} onChange={v.onPhone} />
          </span>
        </label>
        {v.error && (
          <p role="alert" className="k-small k-start__error">
            {v.error}
          </p>
        )}
      </div>

      <div className="k-glass k-card k-sms">
        <span className="k-small k-muted">{willGet}</span>
        <p dir="ltr" lang="en">
          {v.smsPreview}
        </p>
        <span className="k-small k-muted">{v.smsNote}</span>
      </div>
    </KaachScreen>
  );
}
