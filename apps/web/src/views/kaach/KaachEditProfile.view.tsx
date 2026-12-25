import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, Icon } from '../../components/kaach';
import { Sheet } from '../../components/Sheet';
import type { ViewProps } from '../types';
import { KaachScreen } from './shell';
import { sentence } from './text';

/** Kaach Edit profile (design-kit/kaach reference 5-5): photo, name, email, phone and tastes in one glass card, Save pinned. */
export default function KaachEditProfileView({ v }: ViewProps) {
  const { t } = useTranslation();
  const tastes = (v.tastes ?? []) as { key: string; label: string; selected: boolean; pick: () => void }[];

  return (
    <KaachScreen
      name="EditProfile"
      photo="night"
      tabs={false}
      footer={
        <div className="k-app__cta">
          <Button onClick={v.save} disabled={v.saving}>
            {v.saveLabel}
          </Button>
        </div>
      }
    >
      <div className="k-app__top">
        <Link to="/profile" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <h1 className="k-visually-hidden">{t('profile.editProfile')}</h1>

      <div className="k-edit__photo">
        <span className="k-prof__avatar k-glass k-edit__avatar" aria-hidden={v.avatarUrl ? undefined : 'true'}>
          {v.avatarUrl ? <img src={v.avatarUrl} alt={t('editProfile.photoAlt')} /> : v.avatarText}
        </span>
        <Button variant="second" icon="camera" onClick={v.openPhoto}>
          {t('editProfile.changePhoto')}
        </Button>
      </div>

      <div className="k-glass k-card k-form">
        <label className="k-field">
          <span>{t('editProfile.fullName')}</span>
          <span className="k-input k-glass k-smoke">
            <Icon name="user" size={18} />
            <input value={v.name} onChange={v.onName} autoComplete="name" maxLength={60} />
          </span>
        </label>
        <label className="k-field">
          <span>{t('editProfile.email')}</span>
          <span className="k-input k-glass k-smoke">
            <Icon name="mail" size={18} />
            <input type="email" value={v.email} onChange={v.onEmail} autoComplete="email" maxLength={254} placeholder="you@example.com" />
          </span>
        </label>
        <label className="k-field">
          <span>{v.phone ? t('editProfile.phone') : sentence(t('editProfile.phoneLabel'))}</span>
          <span className="k-input k-glass k-smoke">
            <Icon name="phone" size={18} />
            <input value={v.phone} readOnly placeholder={t('editProfile.phoneHint')} dir="ltr" />
            {v.phone && (
              <span style={{ color: 'var(--k-ok-soft)', display: 'flex' }} aria-hidden="true">
                <Icon name="check" size={18} />
              </span>
            )}
          </span>
        </label>
        <div className="k-field" role="group" aria-labelledby="k-tastes">
          <span id="k-tastes">{sentence(t('editProfile.iLike'))}</span>
          <div className="k-edit__chips">
            {tastes.map((c) => (
              <button key={c.key} type="button" className="k-chip k-glass" aria-pressed={c.selected} onClick={c.pick}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
        {v.status && (
          <p role="status" className="k-small" style={{ margin: 0, color: v.statusOk ? 'var(--k-ok-soft)' : 'var(--k-sos-soft)' }}>
            {v.status}
          </p>
        )}
      </div>
      {v.fileInputs}

      {v.photoOpen && (
        <Sheet title={t('editProfile.photoTitle')} detail={t('editProfile.opensNext')} icon="camera" onClose={v.closePhoto}>
          <div className="k-sheet-list">
            <button type="button" className="k-row k-row--plain" onClick={v.takePhoto}>
              <span className="k-icon" aria-hidden="true">
                <Icon name="camera" size={20} />
              </span>
              <b>{t('editProfile.takePhoto')}</b>
            </button>
            <button type="button" className="k-row k-row--plain" onClick={v.pickGallery}>
              <span className="k-icon" aria-hidden="true">
                <Icon name="download" size={20} />
              </span>
              <b>{t('editProfile.gallery')}</b>
            </button>
            {v.avatarUrl && (
              <button type="button" className="k-row k-row--plain" onClick={v.removePhoto}>
                <span className="k-icon" aria-hidden="true">
                  <Icon name="trash" size={20} />
                </span>
                <b style={{ color: 'var(--k-sos-soft)' }}>{t('editProfile.removePhoto')}</b>
              </button>
            )}
          </div>
        </Sheet>
      )}
    </KaachScreen>
  );
}
