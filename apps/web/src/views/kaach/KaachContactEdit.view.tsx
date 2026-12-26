import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, Icon, Switch, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KaachScreen } from './shell';
import { sentence } from './text';

type Relation = { key: string; label: string; checked: string; pick: () => void };

/**
 * Kaach Add / Edit contact (design-kit/kaach reference 4-5). No Marathi line (SPEC §3). Save sits at the end of the
 * form, not pinned over it, so an error is always next to the button that caused it, on small phones too.
 */
export default function KaachContactEditView({ v }: ViewProps) {
  const { t } = useTranslation();

  return (
    <KaachScreen name="ContactEdit" photo="lake" tabs={false}>
      <div className="k-app__top">
        <Link to="/settings/contacts" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <Title>{v.title}</Title>

      <div className="k-glass k-smoke k-card k-form">
        {v.canPick && (
          <Button variant="second" icon="user" onClick={v.pickContact}>
            {v.pickLabel}
          </Button>
        )}
        <label className="k-field">
          <span>{sentence(t('contactEdit.nameLabel'))}</span>
          <span className="k-input k-glass k-smoke">
            <Icon name="user" size={18} />
            <input value={v.name} onChange={v.onName} placeholder={t('contactEdit.name')} autoComplete="name" maxLength={60} />
          </span>
        </label>
        <div className="k-field">
          <span aria-hidden="true">{sentence(t('contactEdit.relationLabel'))}</span>
          <div className="k-start__chips" role="radiogroup" aria-label={t('contactEdit.relation')}>
            {(v.rels as Relation[]).map((r) => (
              <button key={r.key} type="button" className="k-chip k-glass" role="radio" aria-checked={r.checked === 'true'} onClick={r.pick}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <label className="k-field">
          <span>{sentence(t('contactEdit.mobileLabel'))}</span>
          <span className="k-input k-glass k-smoke" dir="ltr">
            <Icon name="phone" size={18} />
            <span className="k-muted">+91</span>
            <input type="tel" inputMode="numeric" value={v.phone} placeholder="98XXX XXXXX" onChange={v.onPhone} autoComplete="tel" aria-label={t('contactEdit.mobile')} />
          </span>
        </label>
        <div className="k-safe__switch">
          <span>
            <b>{t('contactEdit.primary')}</b>
            <span className="k-small k-muted">{t('contactEdit.primarySub')}</span>
          </span>
          <Switch checked={v.primaryPressed === 'true'} onChange={v.togglePrimary} label={t('contactEdit.primary')} />
        </div>
      </div>

      <div className="k-safe__foot">
        {v.error && (
          <p role="alert" className="k-glass k-smoke k-card k-safe__error">
            {v.error}
          </p>
        )}
        <Button onClick={v.save} disabled={v.saving} aria-disabled={v.saveDisabled}>
          {v.ctaLabel}
        </Button>
        {v.canRemove && v.notConfirming && (
          <button type="button" className="k-link k-on-photo k-safe__remove" onClick={v.askRemove}>
            {t('contactEdit.remove')}
          </button>
        )}
        {v.canRemove && v.confirming && (
          <div className="k-glass k-smoke k-card k-form" role="group" aria-labelledby="k-remove-ask">
            <p id="k-remove-ask">{t('contactEdit.removeAsk', { name: v.name })}</p>
            <div className="k-safe__pair">
              <Button variant="second" onClick={v.cancelRemove}>
                {t('contactEdit.keep')}
              </Button>
              <Button variant="second" className="k-safe__danger" onClick={v.remove}>
                {t('contactEdit.removeBtn')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </KaachScreen>
  );
}
