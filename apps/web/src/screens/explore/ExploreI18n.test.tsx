import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { PlaceDetail } from '../../api/places';
import i18n, { loadLanguage, weekdayText } from '../../i18n';
import { useAuthStore } from '../../stores/auth';
import { usePermissionStore } from '../../stores/permissions';
import { useThemeStore } from '../../stores/theme';
import PlaceScreen from '../place/PlaceScreen';
import ExploreScreen from './ExploreScreen';
import FiltersScreen from './FiltersScreen';

const fort: PlaceDetail = {
  id: 1, name: 'Sinhagad Fort', nameMr: 'सिंहगड', category: 'Fort', kind: null, area: 'Haveli', km: 12, hospital: { name: 'Rural Hospital', km: 2 },
  weakSignal: false, free: true, accessible: false, xp: 30, hours: null, openNow: null, entryFee: null, visitMinutes: 180, lat: 18.36, lng: 73.76,
  curated: true, isSaved: false, planStopId: null, visitedAt: null,
  description: 'A hill fort south-west of Pune.', descriptionMr: 'पुण्याच्या नैऋत्येकडील डोंगरी किल्ला.', address: 'Sinhagad', estYear: null,
};

vi.mock('../../api/places', async (orig) => ({
  ...(await orig<typeof import('../../api/places')>()),
  placesApi: {
    list: async () => ({ data: [fort], meta: { nextCursor: null } }),
    count: async () => 3,
    get: async () => fort,
    nearby: async () => ({ places: [], food: [] }),
    categories: async () => ({}),
  },
}));
vi.mock('../../api/itinerary', async (orig) => ({
  ...(await orig<typeof import('../../api/itinerary')>()),
  itineraryApi: { routes: async () => [], plan: async () => [] },
}));
vi.mock('../../features/googlePlaces', async (orig) => {
  const off = { data: { available: false, reason: 'not-configured' }, isPending: false, isLoading: false };
  return { ...(await orig<typeof import('../../features/googlePlaces')>()), useGooglePlace: () => off, useGoogleNearby: () => off };
});

async function show(lang: string, path: string, theme: 'classic' | 'deccan' = 'classic') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  useAuthStore.setState({ ready: true, user: null });
  usePermissionStore.setState({ location: false, motion: true });
  const router = createMemoryRouter(
    [
      { path: '/explore', element: <ExploreScreen /> },
      { path: '/explore/filters', element: <FiltersScreen /> },
      { path: '/place/:id', element: <PlaceScreen /> },
    ],
    { initialEntries: [path] }
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

afterAll(() => i18n.changeLanguage('en'));

const CASES = [
  ['en', 'Explore', 'Forts', 'Fort · Haveli · 12 km', 'Hospital 2 km', 'Show 3 places', 'Add to plan', 'Mark as visited · +30 XP', 'A hill fort south-west of Pune.', 'Monday'],
  ['mr', 'शोधा', 'किल्ले', 'किल्ला · Haveli · 12 km', 'रुग्णालय 2 km', '3 ठिकाणे दाखवा', 'योजनेत जोडा', 'भेट दिली म्हणून नोंदवा · +30 XP', 'पुण्याच्या नैऋत्येकडील डोंगरी किल्ला.', 'सोमवार'],
  ['hi', 'खोजें', 'किले', 'किला · Haveli · 12 km', 'अस्पताल 2 km', '3 जगहें दिखाएँ', 'योजना में जोड़ें', 'घूम लिया, दर्ज करें · +30 XP', 'A hill fort south-west of Pune.', 'सोमवार'],
  ['gu', 'શોધો', 'કિલ્લા', 'કિલ્લો · Haveli · 12 km', 'હોસ્પિટલ 2 km', '3 સ્થળો બતાવો', 'યોજનામાં ઉમેરો', 'મુલાકાત લીધી તરીકે નોંધો · +30 XP', 'A hill fort south-west of Pune.', 'સોમવાર'],
] as const;

describe('Explore, Filters and Place in each language', () => {
  it.each(CASES)('%s: Explore', async (lang, title, chip, meta, help) => {
    await show(lang, '/explore');
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: chip })).toBeInTheDocument();
    expect(await screen.findByText(meta)).toBeInTheDocument();
    expect(screen.getByText(help)).toBeInTheDocument();
  });

  it.each(CASES)('%s: Filters', async (lang, ...rest) => {
    await show(lang, '/explore/filters');
    expect(await screen.findByRole('link', { name: rest[4] })).toHaveAttribute('href', '/explore');
  });

  it.each(CASES)('%s: Place (Marathi description only in Marathi)', async (lang, ...rest) => {
    await show(lang, '/place/1');
    expect(await screen.findByText(rest[7])).toBeInTheDocument();
    expect(screen.getAllByText(rest[5]).length).toBeGreaterThan(0);
    expect(screen.getByText(rest[6])).toBeInTheDocument();
  });

  it.each(CASES)('%s: plan day names', async (lang, ...rest) => {
    await i18n.changeLanguage(lang);
    expect(weekdayText('Monday')).toBe(rest[8]);
    expect(i18n.t('common.day', { n: 1, weekday: weekdayText('Monday') })).toContain(rest[8]);
  });

  it('keeps the Deccan Marathi decoration in Hindi', async () => {
    await show('hi', '/explore', 'deccan');
    expect(await screen.findByText('शोधा')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'खोजें पुणे' })).toBeInTheDocument();
  });
});
