import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, Title } from '../../components/kaach';
import { KRow } from './kaachRows';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';

export type KaachProfileValues = {
  loggedIn: boolean;
  name: string;
  initials: string;
  avatarUrl: string | null;
  levelName: string;
  levelKey: string;
  editHref: string;
  editLabel: string;
  xpText: string;
  levelPct: string;
  toNextText: string;
  stampCount: string;
  stamps: { key: number; name: string; mr: boolean; date: string }[];
  visitedHref: string;
  savedText: string;
  savedHref: string;
  tripsText: string;
  tripsHref: string;
  safetyText: string;
  androidHref?: string;
};

/** Kaach Profile (design-kit/kaach reference 5-1): who you are, the passport card with stamps, and where to go next. */
export default function KaachProfileView({ v }: { v: KaachProfileValues }) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Profile');
  const levelMr = mr.title(`levels.${v.levelKey}`);

  return (
    <KaachScreen name="Profile" photo="wada">
      <div className="k-app__top k-prof__head">
        <span className="k-prof__avatar k-glass" aria-hidden="true">
          {v.avatarUrl ? <img src={v.avatarUrl} alt="" /> : v.initials}
        </span>
        <span style={{ display: 'grid', gap: 2, minWidth: 0 }}>
          <Title>{v.name}</Title>
          <span className="k-on-photo">
            {v.levelName}
            {levelMr && (
              <span className="k-mr" lang="mr">
                {' · '}
                {levelMr}
              </span>
            )}
          </span>
          <Link to={v.editHref} className="k-link k-on-photo k-small" style={{ padding: 0, justifySelf: 'start', minHeight: 44, display: 'flex', alignItems: 'center' }}>
            {v.editLabel}
          </Link>
        </span>
      </div>

      <section className="k-glass k-prof__passport" aria-labelledby="k-passport">
        <div className="k-trip__progress">
          <b id="k-passport">{`${t('profile.passportTitle')} ${t('profile.passportWord')}`}</b>
          <b className="k-prof__xp" dir="ltr">
            {v.xpText}
          </b>
        </div>
        <div className="k-bar" aria-hidden="true">
          <i style={{ width: v.levelPct }} />
        </div>
        <span className="k-small k-muted">{v.toNextText}</span>
        <div className="k-trip__progress" style={{ marginTop: 'var(--k-2)' }}>
          <b>
            {t('profile.stampsCollected')}
            {v.stampCount && <span className="k-muted">{` · ${v.stampCount}`}</span>}
          </b>
          <Link to={v.visitedHref} className="k-link k-small" style={{ padding: 0, minHeight: 44, display: 'flex', alignItems: 'center' }}>
            {t('profile.seeAll')}
          </Link>
        </div>
        {v.stamps.length > 0 ? (
          <ul className="k-stamps" style={{ marginTop: 0 }}>
            {v.stamps.map((s) => (
              <li key={s.key} className="k-stamp">
                <b lang={s.mr ? 'mr' : undefined}>{s.name}</b>
                <span className="k-small">{s.date}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="k-small k-muted">{t(v.loggedIn ? 'profile.tickToCollect' : 'profile.visitedLogin')}</p>
        )}
      </section>

      <div style={{ display: 'grid', gap: 'var(--k-2)' }}>
        <div className="k-glass k-set">
          <KRow icon="bookmark" title={t('profile.savedPlaces')} sub={v.savedText} href={v.savedHref} />
        </div>
        <div className="k-glass k-set">
          <KRow icon="route" title={t('profile.tripHistory')} sub={v.tripsText} href={v.tripsHref} />
        </div>
        <div className="k-glass k-set">
          <KRow icon="shield" title={t('profile.safetySettings')} sub={v.safetyText} href="/settings" />
        </div>
        {v.androidHref && (
          <a href={v.androidHref} className="k-glass k-set k-row k-row--plain k-set__row" style={{ textDecoration: 'none' }}>
            <span className="k-icon" aria-hidden="true">
              <Icon name="download" size={20} />
            </span>
            <span className="k-row__text">
              <b>{t('profile.getApp')}</b>
              <span className="k-small k-muted">{t('profile.getAppText')}</span>
            </span>
          </a>
        )}
      </div>
    </KaachScreen>
  );
}
