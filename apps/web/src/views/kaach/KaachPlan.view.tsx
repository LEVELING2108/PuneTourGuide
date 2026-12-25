import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, ButtonLink, Chip, Icon, Title, Toast, photoBackground, type PhotoKey } from '../../components/kaach';
import { DayPacksLine } from '../../components/DayPacksLine';
import type { ViewProps } from '../types';
import { useMarathiLine } from './marathiLine';
import { KaachStateCard } from './KaachState';
import { KaachScreen } from './shell';
import { growFrom } from './text';

type StopV = {
  key: number;
  placeId: number | null;
  name: string;
  href?: string;
  photo: PhotoKey;
  time: string;
  stopText: string;
  kLine: string;
  done: boolean;
  next: boolean;
  pressed: string;
  tickLabel: string;
  toggle: () => void;
  moveAria: string;
  move: () => void;
};

/** Kaach Plan (design-kit/kaach reference 3-1): the day's stops on glass over a photo, Optimise and live sharing. */
export default function KaachPlanView({ v }: ViewProps) {
  const { t } = useTranslation();
  const mr = useMarathiLine('Plan');
  const stops = v.stops as StopV[];
  const dayTitle = (s: string | null) => s?.replace(/\s*·\s*$/, '') ?? null;

  return (
    <KaachScreen name="Plan" photo={v.empty ? 'parvati' : 'temple'} footer={v.showToast ? <Toast>{v.toastText}</Toast> : null}>
      <div className="k-app__top" style={{ alignItems: 'flex-end', minHeight: 96 }}>
        {v.dayNo ? (
          <Title mr={dayTitle(mr.title('common.day', { n: v.dayNo, weekday: '' }))}>{v.dayTitle}</Title>
        ) : (
          <Title mr={mr.title('common.nothingPlanned')}>{t('common.nothingPlanned')}</Title>
        )}
      </div>

      {(v.twoDays || v.earned > 0) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--k-2)', flexWrap: 'wrap' }}>
          {v.twoDays && (
            <>
              <Chip selected={v.day1Pressed === 'true'} onClick={v.pickDay1}>
                {v.day1Label}
              </Chip>
              <Chip selected={v.day2Pressed === 'true'} onClick={v.pickDay2}>
                {v.day2Label}
              </Chip>
            </>
          )}
          {v.earned > 0 && (
            <span className="k-pill k-glass" style={{ marginInlineStart: 'auto', color: 'var(--k-xp)' }}>
              {v.xpTodayText}
            </span>
          )}
        </div>
      )}

      {v.loading && <p className="k-muted k-on-photo">{t('common.loading')}</p>}

      {stops.length > 0 && (
        <ol className="k-plan" aria-label={v.dayTitle}>
          {stops.map((s) => (
            <li key={s.key} className={`k-row k-glass k-plan__stop${s.next ? ' k-plan__stop--next' : ''}${s.done ? ' k-plan__stop--done' : ''}`}>
              {s.href ? (
                <Link to={s.href} viewTransition onClick={s.placeId ? growFrom(s.placeId) : undefined} className="k-plan__main">
                  <StopText s={s} />
                </Link>
              ) : (
                <div className="k-plan__main">
                  <StopText s={s} />
                </div>
              )}
              {s.moveAria && (
                <button type="button" className="k-tile k-glass" aria-label={s.moveAria} onClick={s.move}>
                  <Icon name="cal" size={18} />
                </button>
              )}
              <button type="button" className={`k-tile k-glass${s.done ? ' k-done' : ''}`} aria-pressed={s.pressed === 'true'} aria-label={s.tickLabel} onClick={s.toggle}>
                <Icon name="check" size={18} />
              </button>
            </li>
          ))}
        </ol>
      )}

      {v.empty && (
        <div className="k-state-wrap" style={{ minHeight: 0 }}>
          <KaachStateCard icon="cal" title={v.emptyTitle} titleKey="common.nothingPlanned" screen="Plan" text={v.emptyText}>
            {v.firstRoute && (
              <button type="button" className="k-link" onClick={v.loadFirstRoute} aria-busy={v.routeBusy} style={{ minHeight: 44, border: 0, background: 'none', cursor: 'pointer' }}>
                {v.firstRoute}
              </button>
            )}
            <ButtonLink to="/explore">{t('plan.openExplore')}</ButtonLink>
          </KaachStateCard>
        </div>
      )}

      {stops.length > 0 && (
        <div className="k-plan__actions">
          <Button variant="second" icon="route" onClick={v.optimise} aria-busy={v.optBusy}>
            {v.optLabel}
          </Button>
          <Button variant={v.sharing === 'true' ? 'done' : 'second'} icon="share" onClick={v.toggleShare} aria-pressed={v.sharing === 'true'}>
            {t('plan.shareLive')}
          </Button>
        </div>
      )}
      {stops.length > 0 && (
        <p className="k-small k-muted k-on-photo" role="status">
          {v.shareText}
        </p>
      )}

      {v.showStart && (
        <>
          {v.dayPacks && <DayPacksLine packs={v.dayPacks} radius="var(--k-r-control)" onSave={v.saveDayPacks} />}
          <button type="button" className="k-btn k-glass k-main k-plan__start" onClick={v.startDay} aria-busy={v.startBusy}>
            <span>
              <b>{v.startLabel}</b>
              {v.startMeta && <span className="k-small">{v.startMeta}</span>}
            </span>
            <Icon name="nav" size={18} />
          </button>
        </>
      )}
    </KaachScreen>
  );
}

function StopText({ s }: { s: StopV }) {
  return (
    <>
      <div className="k-thumb" style={{ width: 46, height: 46, backgroundImage: photoBackground(s.photo) }} aria-hidden="true" />
      <span className="k-row__text">
        <b>{s.name}</b>
        <span className="k-small k-plan__time">
          <b dir="ltr">{s.time}</b>
          <i className="k-sep" aria-hidden="true" />
          <span className="k-muted">{s.stopText}</span>
        </span>
        <span className="k-small k-muted">{s.kLine}</span>
      </span>
    </>
  );
}
