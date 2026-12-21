import { useTranslation } from 'react-i18next';
import { Themed } from '../../components/Themed';
import { usePlaceCount } from '../../features/places';
import { chipColors, toggleColors, usePalette } from '../../lib/palette';
import { useExploreStore, type Distance } from '../../stores/explore';
import FiltersView from '../../views/classic/Filters.view';
import DeccanFiltersView from '../../views/deccan/DeccanFilters.view';
import KaachFiltersView from '../../views/kaach/KaachFilters.view';
import ExploreScreen, { useExploreQuery } from './ExploreScreen';

const DISTANCES: Distance[] = ['1 km', '5 km', '10 km', 'Any'];
const TOGGLES = ['open', 'free', 'access', 'help'] as const;

/** Filters sheet over Explore; "Show N places" uses GET /places/count with the same filters. */
export default function FiltersScreen() {
  const p = usePalette();
  const { t } = useTranslation();
  const s = useExploreStore();
  const query = useExploreQuery();
  const count = usePlaceCount({ ...query, limit: undefined });

  const v = {
    underlay: <ExploreScreen />,
    dists: DISTANCES.map((d) => ({ label: d === 'Any' ? t('filters.any') : d, key: d, ...chipColors(p, d === s.dist), pick: () => s.set({ dist: d }) })),
    toggles: TOGGLES.map((key) => {
      const on = s[key];
      const c = toggleColors(p, on);
      return { key, title: t(`filters.${key}`), sub: t(`filters.${key}Sub`), pressed: c.pressed, trackBg: c.track, knob: c.knob, flip: () => s.set({ [key]: !on }) };
    }),
    count: count.data ?? '…',
    showText: count.data === undefined ? t('filters.showAny') : t('filters.show', { count: count.data }),
    reset: () => s.reset(),
  };
  return <Themed classic={FiltersView} deccan={DeccanFiltersView} kaach={KaachFiltersView} v={v} />;
}
