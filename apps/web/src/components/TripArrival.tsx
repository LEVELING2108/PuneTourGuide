import type { Stop } from '../api/itinerary';
import { useTranslation } from 'react-i18next';
import { Sheet } from './Sheet';

/** "You've arrived at Shaniwar Wada. Mark visited (+40 XP)?" The sheet's Cancel means "not yet". */
export function ArrivalSheet({ stop, onVisit, onLater }: { stop: Stop; onVisit: () => void; onLater: () => void }) {
  const { t } = useTranslation();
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
