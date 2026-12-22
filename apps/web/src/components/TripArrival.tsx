import { useEffect, useRef } from 'react';
import type { Stop } from '../api/itinerary';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../stores/theme';
import { Icon, photoBackground, photoForKind } from './kaach';
import { Sheet } from './Sheet';

/** "You've arrived at Shaniwar Wada. Mark visited (+40 XP)?" The sheet's Cancel means "not yet". */
export function ArrivalSheet({ stop, onVisit, onLater }: { stop: Stop; onVisit: () => void; onLater: () => void }) {
  const { t } = useTranslation();
  if (useTheme() === 'kaach') return <KaachArrival stop={stop} onVisit={onVisit} onLater={onLater} />;
  return (
    <Sheet title={t('trip.arrivedTitle', { name: stop.place.name })} detail={t('trip.arrivedDetail', { xp: stop.place.xp })} onClose={onLater}>
      <button
        className="sheet-option"
        onClick={onVisit}
        style={{ height: '56px', marginTop: '4px', borderRadius: '28px', border: 'none', background: 'var(--primary)', color: 'var(--surface)', fontFamily: 'var(--font-body)', fontSize: '15px', fontWeight: 600, cursor: 'pointer' }}
      >
        {t('trip.markVisited')}
      </button>
    </Sheet>
  );
}

/** Kaach (reference 3-5): a centred glass card with the place's photo, a green yes and "Not now". Same two answers. */
function KaachArrival({ stop, onVisit, onLater }: { stop: Stop; onVisit: () => void; onLater: () => void }) {
  const { t } = useTranslation();
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    yes.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onLater();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onLater]);
  return (
    <div className="k-sheet-backdrop k-sheet-backdrop--center" onClick={onLater}>
      <div className="k-glass k-frost k-arrive" role="dialog" aria-modal="true" aria-labelledby="arrive-title" onClick={(e) => e.stopPropagation()}>
        <div className="k-thumb" aria-hidden="true" style={{ width: 84, height: 84, borderRadius: 22, backgroundImage: photoBackground(photoForKind(stop.place.kind, stop.place.category)) }} />
        <h2 id="arrive-title" className="k-title k-title--sm" style={{ margin: 0 }}>
          {t('trip.arrivedTitle', { name: stop.place.name })}
        </h2>
        <p className="k-muted">{t('trip.arrivedDetail', { xp: stop.place.xp })}</p>
        <button ref={yes} type="button" className="k-btn k-glass k-done" onClick={onVisit}>
          <Icon name="check" size={18} />
          {t('trip.markVisited')}
        </button>
        <button type="button" className="k-btn k-glass" onClick={onLater}>
          {t('perm.notNow')}
        </button>
      </div>
    </div>
  );
}
