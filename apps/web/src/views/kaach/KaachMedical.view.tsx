import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, Icon, Switch, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KaachScreen } from './shell';
import { sentence } from './text';

type Group = { key: string; label: string; pressed: string; pick: () => void };

/**
 * Kaach Medical info (design-kit/kaach reference 4-6). No Marathi line (SPEC §3). Leaves out `medical.intro`
 * ("Stays on this phone"): the details are stored encrypted on the server (TECH_DESIGN §9.8). Save sits at the end
 * of the form with its result right above it.
 */
export default function KaachMedicalView({ v }: ViewProps) {
  const { t } = useTranslation();
  const fields = [
    { key: 'allergies', value: v.allergies, onChange: v.onAllergies, max: 300, hint: t('medical.allergiesHint') },
    { key: 'medicines', value: v.medicines, onChange: v.onMedicines, max: 300, hint: t('medical.optional') },
    { key: 'notes', value: v.notes, onChange: v.onNotes, max: 500, hint: t('medical.optional') },
  ] as const;

  return (
    <KaachScreen name="Medical" photo="garden" tabs={false}>
      <div className="k-app__top">
        <Link to="/profile" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <Title>{`${t('medical.title1')} ${t('medical.title2')}`}</Title>

      <div className="k-glass k-smoke k-card k-form">
        <div className="k-field" role="group" aria-labelledby="k-blood">
          <span id="k-blood">{sentence(t('medical.bloodGroup'))}</span>
          <div className="k-safe__blood" dir="ltr">
            {(v.groups as Group[]).map((g) => (
              <button key={g.key} type="button" className="k-chip k-glass" aria-pressed={g.pressed === 'true'} onClick={g.pick}>
                {g.label}
              </button>
            ))}
          </div>
        </div>
        {fields.map((f) => (
          <label key={f.key} className="k-field">
            <span>{t(`medical.${f.key}`)}</span>
            <span className="k-input k-glass k-smoke">
              <input value={f.value} onChange={f.onChange} maxLength={f.max} placeholder={f.hint} />
            </span>
          </label>
        ))}
        <div className="k-safe__switch">
          <span>
            <b>{t('medical.share')}</b>
            <span className="k-small k-muted">{v.lockText}</span>
          </span>
          <Switch checked={v.lockPressed === 'true'} onChange={v.toggleLock} label={t('medical.share')} />
        </div>
      </div>

      <div className="k-safe__foot">
        {v.status && (
          <p role="status" className={`k-glass k-smoke k-card ${v.statusOk ? 'k-safe__ok' : 'k-safe__error'}`}>
            {v.statusOk && <Icon name="lock" size={16} />}
            {v.status}
          </p>
        )}
        <Button onClick={v.save} disabled={v.saving}>
          {v.saveLabel}
        </Button>
      </div>
    </KaachScreen>
  );
}
