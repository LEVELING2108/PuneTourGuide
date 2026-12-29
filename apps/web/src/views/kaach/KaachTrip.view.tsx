import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ltrUnits } from '../../i18n';
import { Button, ButtonLink, Icon, Title, Toast, type PhotoKey } from '../../components/kaach';
import { useMarathiLine } from './marathiLine';
import { KaachScreen } from './shell';

type StopRowV = { key: number; name: string; sub: string; done: boolean; skipped: boolean; next: boolean; undo?: () => void };
type ContactV = { name: string; status: string; failed: boolean };
type StampV = { key: number; name: string; mr: boolean; date: string };

/** Values from TripScreen: same handlers as the Classic and Deccan trip screen, only drawn the Kaach way. */
export type KaachTripValues = {
  state: 'loading' | 'trip' | 'done';
  loadingText: string;
  showToast: boolean;
  toastText: string;
  overlays: ReactNode;
  photo: PhotoKey;
  // Trip under way (reference 3-4)
  kicker?: string;
  nextName?: string;
  nextNameMr?: string | null;
  nextHref?: string;
  facts?: string;
  notes?: { text: string; endDay?: boolean; weak?: boolean }[];
  helpFirst?: { sub: string } | null;
  progressText?: string;
  xpText?: string;
  pct?: number;
  hasNext?: boolean;
  directionsHref?: string | null;
  googleHref?: string | null;
  imHereText?: string;
  visitNext?: () => void;
  skipNext?: () => void;
  liveOn?: boolean;
  shareBusy?: boolean;
  liveText?: string;
  toggleShare?: () => void;
  contacts?: ContactV[];
  someFailed?: boolean;
  sendYourself?: () => void;
  sendLabel?: string;
  todayLabel?: string;
  stops?: StopRowV[];
  dayLink?: { url: string; label: string } | null;
  allDoneText?: string;
  busy?: boolean;
  finishDay?: () => void;
  endDay?: () => void;
  // Day done (reference 3-6)
  statsLine?: string;
  endedAuto?: boolean;
  xpEarned?: number;
  rankLine?: string;
  stamps?: StampV[];
  following?: { label: string; start: () => void } | null;
  leave?: () => void;
  seeAll?: boolean;
};

export default function KaachTripView({ v }: { v: KaachTripValues }) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Trip');
  const footer = (
    <>
      {v.showToast && <Toast>{v.toastText}</Toast>}
      {v.overlays}
    </>
  );

  if (v.state === 'loading')
    return (
      <KaachScreen name="Trip" photo={v.photo} tabs={false} footer={footer}>
        <p className="k-muted k-on-photo" role="status">
          {v.loadingText}
        </p>
      </KaachScreen>
    );

  if (v.state === 'done')
    return (
      <KaachScreen name="DayDone" photo={v.photo} tabs={false} sos={false} footer={footer}>
        <div className="k-done-day">
          <div className="k-done-day__head">
            <Title mr={mr.title('trip.thatsTheDay')}>{t('trip.thatsTheDay')}</Title>
            {v.statsLine && <p className="k-on-photo">{v.statsLine}</p>}
            {v.endedAuto && <p className="k-small k-muted k-on-photo">{t('trip.endedAutoNote')}</p>}
          </div>
          <section className="k-glass k-done-day__xp" aria-label={t('trip.xpEarned')}>
            <b className="k-done-day__amount">{ltrUnits(`+${v.xpEarned ?? 0} XP`)}</b>
            {v.rankLine && <span className="k-small">{v.rankLine}</span>}
            {!!v.stamps?.length && (
              <ul className="k-stamps">
                {v.stamps.map((s) => (
                  <li key={s.key} className="k-stamp">
                    <b lang={s.mr ? 'mr' : undefined}>{s.name}</b>
                    <span className="k-small">{s.date}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <div className="k-done-day__actions">
            {v.following ? (
              <>
                <Button disabled={v.busy} onClick={v.following.start}>
                  {v.following.label}
                </Button>
                <Link to="/plan" className="k-link k-on-photo" onClick={v.leave}>
                  {t('trip.back')}
                </Link>
              </>
            ) : (
              <Link to="/plan" className="k-btn k-glass k-main" onClick={v.leave}>
                {t('trip.back')}
              </Link>
            )}
            {v.seeAll && (
              <Link to="/profile/trips" className="k-link k-on-photo" onClick={v.leave}>
                {t('trip.seeAll')}
              </Link>
            )}
          </div>
        </div>
      </KaachScreen>
    );

  const second = v.nextName ? mr.place({ name: v.nextName, nameMr: v.nextNameMr }) : null;
  return (
    <KaachScreen name="Trip" photo={v.photo} scrim="head" tabs={false} footer={footer}>
      <div className="k-app__top" style={{ gap: 'var(--k-2)' }}>
        <Link to="/plan" className="k-tile k-glass" aria-label={t('trip.back')}>
          <Icon name="back" size={20} />
        </Link>
        <button type="button" className={`k-pill k-glass${v.liveOn ? ' k-done' : ''}`} onClick={v.toggleShare} disabled={v.shareBusy} aria-pressed={!!v.liveOn} style={{ height: 44 }}>
          <Icon name="route" size={16} />
          {v.shareBusy ? '…' : t('trip.liveTrip')}
        </button>
      </div>

      {v.notes
        ?.filter((n) => n.weak)
        .map((n) => (
          <p key={n.text} className="k-glass k-smoke k-weak k-small" role="note">
            <Icon name="wifi" size={18} />
            <span>{n.text}</span>
          </p>
        ))}

      <div className="k-trip__head">
        <span className="k-small k-on-photo">{v.kicker}</span>
        {v.hasNext ? (
          <>
            <h1 className="k-title k-on-photo">{v.nextHref ? <Link to={v.nextHref}>{v.nextName}</Link> : v.nextName}</h1>
            {second && (
              <p className="k-mr k-on-photo" lang={second === v.nextName ? 'en' : 'mr'}>
                {second}
              </p>
            )}
            {v.facts && <p className="k-on-photo">{v.facts}</p>}
          </>
        ) : (
          <h1 className="k-title k-on-photo">{t('trip.thatsTheDay')}</h1>
        )}
      </div>

      {v.notes
        ?.filter((n) => !n.weak)
        .map((n) => (
        <p key={n.text} className="k-glass k-card k-small k-warn" role="note">
          {n.text}{' '}
          {n.endDay && (
            <button type="button" className="k-link" style={{ display: 'inline', padding: 0, border: 0, background: 'none' }} onClick={v.endDay}>
              {t('trip.endDay')}
            </button>
          )}
        </p>
      ))}

      <section className="k-glass k-frost k-trip__panel" aria-label={v.kicker}>
        <div className="k-trip__progress">
          <span className="k-small">{v.progressText}</span>
          <b className="k-small" style={{ color: 'var(--k-xp)' }}>
            {v.xpText}
          </b>
        </div>
        <div className="k-bar" aria-hidden="true">
          <i style={{ width: `${v.pct ?? 0}%` }} />
        </div>

        {v.hasNext ? (
          <>
            {v.helpFirst && (
              <Link to="/map?layer=help" className="k-row k-row--plain k-set__row">
                <span className="k-icon" aria-hidden="true" style={{ color: 'var(--k-ok-soft)' }}>
                  <Icon name="hosp" size={20} />
                </span>
                <span className="k-row__text">
                  <b>{t('trip.helpFirst')}</b>
                  <span className="k-small k-muted">{v.helpFirst.sub}</span>
                </span>
                <span className="k-set__chev" aria-hidden="true">
                  <Icon name="chev" size={18} />
                </span>
              </Link>
            )}
            {v.directionsHref && (
              <div className="k-trip__pair">
                <ButtonLink to={v.directionsHref} icon="nav">
                  {t('common.directions')}
                </ButtonLink>
                {v.googleHref && (
                  <a href={v.googleHref} target="_blank" rel="noreferrer" className="k-btn k-glass">
                    Google Maps
                  </a>
                )}
              </div>
            )}
            <Button variant="second" icon="check" onClick={v.visitNext}>
              {v.imHereText}
            </Button>
            <div className="k-trip__progress">
              <span className="k-small k-muted">{t('trip.askOnArrival')}</span>
              <button type="button" className="k-link k-small" style={{ padding: 0, border: 0, background: 'none', minHeight: 44 }} onClick={v.skipNext}>
                {t('trip.skip')}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="k-muted">{v.allDoneText}</p>
            <Button disabled={v.busy} onClick={v.finishDay}>
              {t(v.busy ? 'trip.finishing' : 'trip.finishDay')}
            </Button>
          </>
        )}

        <hr className="k-trip__rule" />
        <div className="k-trip__progress">
          <span className="k-small" style={{ display: 'flex', gap: 'var(--k-2)', alignItems: 'center' }}>
            <Icon name="share" size={16} />
            {v.liveText}
          </span>
          <button type="button" className="k-link k-small" style={{ padding: 0, border: 0, background: 'none', minHeight: 44 }} onClick={v.toggleShare} disabled={v.shareBusy} aria-pressed={!!v.liveOn}>
            {v.shareBusy ? '…' : t(v.liveOn ? 'trip.stop' : 'trip.share')}
          </button>
        </div>
        {v.contacts?.map((c) => (
          <div key={c.name} className="k-trip__progress k-small">
            <span>{c.name}</span>
            <b style={{ color: c.failed ? 'var(--k-sos-soft, #FF9A8A)' : undefined }}>{c.status}</b>
          </div>
        ))}
        {v.someFailed && <p className="k-small k-warn">{t('trip.someFailed')}</p>}
        {v.sendYourself && (
          <Button variant="second" icon="share" onClick={v.sendYourself}>
            {v.sendLabel}
          </Button>
        )}
      </section>

      <section aria-labelledby="k-trip-today" style={{ display: 'grid', gap: 'var(--k-2)' }}>
        <b id="k-trip-today" className="k-small k-on-photo">
          {v.todayLabel}
        </b>
        <ol className="k-glass k-rows k-day k-day--trip">
          {v.stops?.map((s, i) => (
            <li key={s.key} className={`k-row${s.next ? ' k-plan__stop--next' : ''}${s.done ? ' k-plan__stop--done' : ''}`}>
              <span className="k-day__no" aria-hidden="true">
                {s.done ? <Icon name="check" size={14} strokeWidth={2.5} /> : i + 1}
              </span>
              <span className={`k-row__text${s.done || s.skipped ? ' k-muted' : ''}`}>
                <b style={{ textDecoration: s.skipped ? 'line-through' : undefined }}>{s.name}</b>
                <span className="k-small k-muted">{s.sub}</span>
              </span>
              {s.undo && (
                <button type="button" className="k-link k-small" style={{ padding: 0, border: 0, background: 'none', minHeight: 44 }} onClick={s.undo}>
                  {t('trip.undo')}
                </button>
              )}
            </li>
          ))}
        </ol>
      </section>

      {v.dayLink && (
        <a href={v.dayLink.url} target="_blank" rel="noreferrer" className="k-btn k-glass">
          {v.dayLink.label}
        </a>
      )}
      <button type="button" className="k-link k-on-photo" style={{ border: 0, background: 'none' }} disabled={v.busy} onClick={v.endDay}>
        {t('trip.endDay')}
      </button>
    </KaachScreen>
  );
}
