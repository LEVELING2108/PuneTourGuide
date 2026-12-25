import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ButtonLink, Icon, Switch, Title } from '../../components/kaach';
import { useKaachStore } from '../../stores/kaach';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';
import { sentence } from './text';

type Lang = { key: string; native: string; english: string; checked: string; pick: () => void };
type More = { key: string; label: string; on: boolean; disabled: boolean; pick?: () => void };

/** Kaach Language (design-kit/kaach reference 5-6): four main languages as radios, a preview, then switches and the rest. */
export default function KaachLanguageView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Language');
  const marathiNames = useKaachStore((s) => s.marathiNames);
  const setMarathiNames = useKaachStore((s) => s.setMarathiNames);
  const langs = v.langs as Lang[];

  return (
    <KaachScreen
      name="Language"
      photo="temple"
      tabs={false}
      footer={
        <div className="k-app__cta">
          <ButtonLink to="/profile">{t('language.use', { name: v.chosen })}</ButtonLink>
        </div>
      }
    >
      <div className="k-app__top">
        <Link to="/settings" className="k-tile k-glass" aria-label={t('common.back')}>
          <Icon name="back" size={20} />
        </Link>
      </div>
      <Title mr={mr.title('language.title')}>{t('language.title')}</Title>

      <div className="k-glass k-set" role="radiogroup" aria-label={t('language.appLanguage')}>
        {langs.map((l) => (
          <button key={l.key} type="button" role="radio" aria-checked={l.checked === 'true'} className="k-row k-row--plain k-set__row" onClick={l.pick}>
            <span className="k-row__text">
              <b lang={l.key}>{l.native}</b>
              <span className="k-small k-muted">{l.english}</span>
            </span>
            <span className="k-radio" aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className="k-glass k-card" style={{ display: 'grid', gap: 'var(--k-1)' }}>
        <span className="k-small k-muted">{sentence(t('language.preview'))}</span>
        <b style={{ fontSize: 'var(--k-t-l)' }}>{v.preview}</b>
        {v.draftNote && <span className="k-small k-muted">{v.draftNote}</span>}
      </div>

      <div className="k-glass k-set">
        <div className="k-row k-row--plain k-set__row">
          <span className="k-row__text">
            <b>{t('language.matchState')}</b>
            <span className="k-small k-muted">{t('language.matchStateSub')}</span>
          </span>
          <Switch checked={!!v.autoOn} onChange={v.toggleAuto} label={t('language.matchState')} />
        </div>
        <div className="k-row k-row--plain k-set__row">
          <span className="k-row__text">
            <b>{t('language.marathiNames')}</b>
            <span className="k-small k-muted">{t('language.marathiNamesHint')}</span>
          </span>
          <Switch checked={marathiNames} onChange={setMarathiNames} label={t('language.marathiNames')} />
        </div>
      </div>

      <div className="k-glass k-card" style={{ display: 'grid', gap: 'var(--k-3)' }}>
        <button type="button" className="k-row k-row--plain k-lang__more" aria-expanded={v.expanded} onClick={v.toggleMore}>
          <b className="k-row__text">{v.moreLabel}</b>
          <span style={{ display: 'flex', transform: `rotate(${v.expanded ? -90 : 90}deg)` }} aria-hidden="true">
            <Icon name="chev" size={18} />
          </span>
        </button>
        {v.expanded && (
          <>
            <span className="k-small k-muted">{v.moreNote}</span>
            <div className="k-edit__chips">
              {(v.allLangs as More[]).map((a) => (
                <button key={a.key} type="button" className="k-chip k-glass" aria-pressed={a.on} disabled={a.disabled} onClick={a.pick}>
                  {a.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </KaachScreen>
  );
}
