import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Facts, Icon, Switch, Title, Toast } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KRow } from './kaachRows';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { sentence } from './text';

type Contact = { key: number; name: string; initial: string; isPrimary: boolean; meta: string; tel: string; callLabel: string; editHref: string; editLabel: string };

/** "Sibling · +91 ••••• •0010" as facts; the number stays left to right in Urdu, Sindhi and Kashmiri. */
const facts = (meta: string) => {
  const [relation, ...number] = meta.split(' · ');
  return [
    relation,
    <bdi key="n" dir="ltr" className="k-safe__num">
      {number.join(' · ')}
    </bdi>,
  ];
};

/**
 * Kaach Emergency contacts (design-kit/kaach reference 4-4). Each row keeps Call next to Edit (the kit shows
 * Edit only) and the numbers stay masked, as in the other themes.
 */
export default function KaachContactsView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Contacts');

  return (
    <KaachScreen name="Contacts" photo="lake" tabs={false} footer={v.showToast ? <Toast key={v.toastKey}>{v.toastText}</Toast> : null}>
      <div className="k-app__top">
        <Link to="/profile" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <Title mr={mr.fixed('deccan.contacts')}>{`${t('contacts.title1')} ${t('contacts.title2')}`}</Title>
      <p className="k-small k-on-photo">{v.countText}</p>

      <div className="k-safe__list">
        {(v.contacts as Contact[]).map((c) => (
          <div key={c.key} className="k-row k-glass k-smoke k-safe__row">
            <span className="k-icon k-safe__initial" aria-hidden="true">
              {c.initial}
            </span>
            <span className="k-row__text">
              <span className="k-safe__name">
                <b>{c.name}</b>
                {c.isPrimary && <span className="k-pill k-safe__primary">{sentence(t('contacts.primary'))}</span>}
              </span>
              <Facts items={facts(c.meta)} />
            </span>
            <a href={c.tel} className="k-safe__act" aria-label={c.callLabel}>
              <Icon name="phone" size={20} />
            </a>
            <Link to={c.editHref} className="k-safe__act" aria-label={c.editLabel}>
              <Icon name="chev" size={20} />
            </Link>
          </div>
        ))}
        {v.empty && <p className="k-glass k-smoke k-card">{t('contacts.empty')}</p>}
        {v.canAdd && (
          <Link to="/settings/contacts/new" className="k-row k-glass k-smoke k-safe__row k-safe__add">
            <span className="k-icon" aria-hidden="true">
              <Icon name="plus" size={20} />
            </span>
            <b>{t('contacts.add')}</b>
          </Link>
        )}
      </div>

      <div className="k-glass k-smoke k-set">
        <KRow
          icon="bell"
          title={t('contacts.testTitle')}
          sub={t('contacts.testSub')}
          end={
            <button type="button" className="k-chip k-glass k-safe__test" onClick={v.sendTest} disabled={v.testBusy}>
              {v.testLabel}
            </button>
          }
        />
        <KRow icon="msg" title={t('contacts.textFromPhone')} sub={v.smsText} end={<Switch checked={v.smsPressed === 'true'} onChange={v.toggleSms} label={t('contacts.textFromPhone')} />} />
      </div>
    </KaachScreen>
  );
}
