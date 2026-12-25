import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, Switch, Title } from '../../components/kaach';
import type { ViewProps } from '../types';
import { KRow } from './kaachRows';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';

/** Kaach Settings (design-kit/kaach reference 5-4): safety profile and settings in glass groups, then Sign out. */
export default function KaachSettingsView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Settings');

  return (
    <KaachScreen name="Settings" photo="wada" tabs={false}>
      <div className="k-app__top">
        <Link to="/profile" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <Title mr={mr.title('profile.settings')}>{t('profile.settings')}</Title>

      <section aria-labelledby="k-safety" style={{ display: 'grid', gap: 'var(--k-2)' }}>
        <div className="k-head">
          <h2 id="k-safety" className="k-small k-on-photo k-list__head" style={{ margin: 0 }}>
            {t('profile.safetyProfile')}
          </h2>
          <span className="k-small k-on-photo" style={{ color: v.safetyComplete ? 'var(--k-ok-soft)' : 'var(--k-xp)' }}>
            {v.safetyStatus}
          </span>
        </div>
        <div className="k-glass k-set">
          <KRow icon="user" title={t('profile.contacts')} sub={v.contactsText} href="/settings/contacts" />
          <KRow icon="heart" title={t('profile.medical')} sub={v.medicalText} href="/settings/medical" />
          <KRow icon="vibrate" title={t('profile.shake')} sub={v.shakeText} end={<Switch checked={!!v.shakeOn} onChange={v.toggleShake} label={t('profile.shake')} />} />
          <KRow icon="download" title={t('profile.offlinePacks')} sub={v.offlineText} href="/settings/offline" />
        </div>
      </section>

      <section aria-labelledby="k-settings" style={{ display: 'grid', gap: 'var(--k-2)' }}>
        <h2 id="k-settings" className="k-small k-on-photo k-list__head">
          {t('profile.settings')}
        </h2>
        <div className="k-glass k-set">
          {v.loggedIn && <KRow icon="user" title={t('profile.editProfile')} href="/settings/profile" />}
          <KRow icon="globe" title={t('profile.language')} sub={v.languageText} href="/settings/language" />
          <KRow icon="palette" title={t('profile.appTheme')} sub={v.themeText} href="/settings/theme" />
          <KRow icon="bell" title={t('profile.tripReminders')} sub={v.notifyNote} end={<Switch checked={!!v.notifyOn} onChange={v.toggleNotify} label={t('profile.tripReminders')} />} />
          {v.notifyAddEmail && (
            <Link to={v.addEmailHref} className="k-link k-small" style={{ padding: 'var(--k-2) 0' }}>
              {t('profile.addEmail')}
            </Link>
          )}
        </div>
      </section>

      <div className="k-glass k-set">
        <KRow icon="out" title={v.signLabel} href={v.signHref} danger={v.loggedIn} />
      </div>
    </KaachScreen>
  );
}
