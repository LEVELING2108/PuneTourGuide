import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { loadLanguage } from '../../i18n';
import ExploreScreen from '../../screens/explore/ExploreScreen';
import FiltersScreen from '../../screens/explore/FiltersScreen';
import HomeScreen from '../../screens/home/HomeScreen';
import { useAuthStore } from '../../stores/auth';
import { useExploreStore } from '../../stores/explore';
import { useKaachStore } from '../../stores/kaach';
import { usePermissionStore } from '../../stores/permissions';
import { useThemeStore } from '../../stores/theme';

const PLACE = {
  id: 7,
  name: 'Sinhagad Fort',
  nameMr: 'सिंहगड',
  category: 'Fort',
  kind: 'Fort',
  area: 'Sahyadri',
  km: 2.4,
  hospital: null,
  weakSignal: false,
  free: true,
  accessible: false,
  xp: 30,
  hours: null,
  openNow: true,
  entryFee: null,
  visitMinutes: null,
  lat: 18.36,
  lng: 73.75,
  curated: true,
  isSaved: false,
  planStopId: null,
  visitedAt: null,
};

vi.mock('../../api/places', async (orig) => ({
  ...(await orig<typeof import('../../api/places')>()),
  miscApi: { weather: async () => ({ isRaining: false }), geocode: async () => null },
}));
vi.mock('../../features/places', async (orig) => ({
  ...(await orig<typeof import('../../features/places')>()),
  useCategoryCounts: () => ({ data: { Fort: 6, Temple: 9, Heritage: 12, Food: 1 } }),
  usePlaces: () => ({ data: { data: [PLACE] }, isSuccess: true }),
  usePlaceCount: () => ({ data: 24 }),
  useRoutes: () => ({ data: [] }),
}));

async function show(el: ReactElement, path: string, lang = 'en') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme('kaach');
  useAuthStore.setState({ ready: true, user: null });
  usePermissionStore.setState({ location: false, motion: true });
  const router = createMemoryRouter([{ path, element: el }], { initialEntries: [path] });
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

/** Links and buttons must not sit inside other links or buttons (screen readers and taps get confused). */
const nested = (root: HTMLElement) =>
  [...root.querySelectorAll('a, button')].filter((el) => el.parentElement?.closest('a, button')).map((el) => el.outerHTML.slice(0, 80));

beforeEach(() => {
  useKaachStore.setState({ marathiNames: true });
  useExploreStore.getState().reset();
});
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

describe('Kaach Home', () => {
  it('shows the title with its Marathi line, SOS, the tabs and one white main button', async () => {
    const { container } = await show(<HomeScreen />, '/');
    expect(await screen.findByRole('heading', { name: 'Where to today?' })).toBeInTheDocument();
    // Marathi loads on demand for the line under the title
    expect(await screen.findByText('आज कुठे जायचं?')).toHaveAttribute('lang', 'mr');
    expect(container.querySelector('.scr-kaach-Home')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Emergency SOS' })).toHaveAttribute('href', '/sos');
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
    expect(container.querySelectorAll('.k-btn.k-main')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Explore places' })).toHaveAttribute('href', '/explore');
    // Real counts per collection (logged out: no progress bars)
    expect(screen.getByText('6 places')).toBeInTheDocument();
    expect(container.querySelector('.k-bar')).toBeNull();
    expect(screen.getByText('Safety not set up')).toBeInTheDocument();
    expect(nested(container)).toEqual([]);
  });

  it('has no Marathi line when the app is in Marathi, or when the setting is off', async () => {
    const mr = await show(<HomeScreen />, '/', 'mr');
    expect(await screen.findByRole('heading', { name: 'आज कुठे जायचं?' })).toBeInTheDocument();
    expect(mr.container.querySelector('.k-mr')).toBeNull();
    mr.unmount();

    useKaachStore.setState({ marathiNames: false });
    const off = await show(<HomeScreen />, '/');
    expect(await screen.findByRole('heading', { name: 'Where to today?' })).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    expect(off.container.querySelector('.k-mr')).toBeNull();
  });
});

describe('Kaach Explore', () => {
  it('lists places with a kind photo, facts and an add button beside the link', async () => {
    const { container } = await show(<ExploreScreen />, '/explore');
    const link = await screen.findByRole('link', { name: /Sinhagad Fort/ });
    expect(link).toHaveAttribute('href', '/place/7');
    expect(link.querySelector('.k-thumb')?.getAttribute('style')).toContain('/kaach/photos/02-sinhagad.webp');
    expect(screen.getByText('Open now')).toBeInTheDocument();
    const add = screen.getByRole('button', { name: 'Add Sinhagad Fort to plan' });
    expect(add).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('link', { name: 'Filters' })).toHaveAttribute('href', '/explore/filters');
    expect(screen.getByRole('button', { name: 'Forts' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Forts' }));
    expect(useExploreStore.getState().cat).toBe('Forts');
    expect(nested(container)).toEqual([]);
  });
});

describe('Kaach Filters', () => {
  it('switches filters and shows the real count', async () => {
    const { container } = await show(<FiltersScreen />, '/explore/filters');
    expect(await screen.findByRole('link', { name: 'Show 24 places' })).toHaveAttribute('href', '/explore');
    const open = screen.getByRole('switch', { name: 'Open now' });
    expect(open).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(open);
    await waitFor(() => expect(useExploreStore.getState().open).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: '5 km' }));
    expect(useExploreStore.getState().dist).toBe('5 km');
    expect(screen.getAllByRole('switch')).toHaveLength(4);
    expect(container.querySelectorAll('.k-btn.k-main')).toHaveLength(1);
    expect(nested(container)).toEqual([]);
  });
});
