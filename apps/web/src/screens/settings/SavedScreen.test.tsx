import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import type { PlaceSummary } from '../../api/places';
import { useAuthStore } from '../../stores/auth';
import { useThemeStore } from '../../stores/theme';
import SavedScreen from './SavedScreen';

const place = (id: number, name: string, extra: Partial<PlaceSummary> = {}): PlaceSummary => ({
  id, name, nameMr: null, category: 'Heritage', kind: null, area: 'Kasba Peth', km: null, hospital: null, weakSignal: false, free: true, accessible: false,
  xp: 30, hours: null, openNow: null, entryFee: null, visitMinutes: null, lat: null, lng: null, curated: true, isSaved: true, planStopId: null, visitedAt: null, ...extra,
});

// The server's saved list: what is saved right now, newest first
let saved: PlaceSummary[] = [];
const api = vi.hoisted(() => ({ list: vi.fn(), save: vi.fn(), unsave: vi.fn() }));
vi.mock('../../api/places', async (orig) => ({
  ...(await orig<typeof import('../../api/places')>()),
  placesApi: api,
}));
vi.mock('../../features/googlePlaces', () => ({ useGooglePlace: () => ({ data: undefined }) }));
vi.mock('../../features/location', () => ({ useCurrentPosition: () => ({ lat: 0, lng: 0, known: false }), nearParam: () => '0,0' }));

function show(theme: 'classic' | 'deccan' = 'classic', loggedIn = true) {
  useThemeStore.getState().setTheme(theme);
  useAuthStore.setState({ ready: true, user: loggedIn ? ({ id: 1, name: 'Sourav' } as never) : null });
  const router = createMemoryRouter(
    [
      { path: '/profile/saved', element: <SavedScreen /> },
      { path: '/login', element: <div>Login page</div> },
      { path: '/place/:id', element: <div>Place page</div> },
    ],
    { initialEntries: ['/profile/saved'] }
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  return router;
}

beforeEach(() => {
  saved = [place(1, 'Shaniwar Wada', { nameMr: 'शनिवार वाडा', kind: 'Wada' }), place(14, 'Sinhagad Fort', { category: 'Fort', area: 'Sahyadri', nameMr: 'सिंहगड' })];
  api.list.mockReset().mockImplementation(async () => ({ data: saved.map((p) => ({ ...p })), meta: { nextCursor: null } }));
  api.unsave.mockReset().mockImplementation(async (id: number) => {
    saved = saved.filter((p) => p.id !== id);
    return { isSaved: false };
  });
  api.save.mockReset().mockImplementation(async (id: number) => {
    saved = [place(id, id === 1 ? 'Shaniwar Wada' : 'Sinhagad Fort'), ...saved];
    return { isSaved: true };
  });
});

describe('Saved places', () => {
  it('lists saved places, newest first, and asks the server for saved ones only', async () => {
    show();
    const rows = await screen.findAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual([expect.stringContaining('Shaniwar Wada'), expect.stringContaining('Sinhagad Fort')]);
    expect(screen.getByText('2 saved · newest first')).toBeInTheDocument();
    expect(screen.getByText('Heritage · Kasba Peth')).toBeInTheDocument();
    expect(screen.getByText('Fort · Sahyadri')).toBeInTheDocument();
    expect(api.list).toHaveBeenCalledWith(expect.objectContaining({ saved: true }));
    expect(screen.getByRole('link', { name: /Shaniwar Wada/ })).toHaveAttribute('href', '/place/1');
  });

  it('shows Marathi names and the Marathi kicker in Deccan', async () => {
    show('deccan');
    expect(await screen.findByText('शनिवार वाडा')).toBeInTheDocument();
    expect(screen.getByText('माझी ठिकाणे')).toBeInTheDocument();
  });

  it('removes a place at once, and Undo brings it back', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Sinhagad Fort from saved' }));
    await waitFor(() => expect(screen.queryByText('Sinhagad Fort')).toBeNull());
    expect(api.unsave).toHaveBeenCalledWith(14);
    expect(await screen.findByText('Removed Sinhagad Fort')).toBeInTheDocument();

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
    expect(api.save).toHaveBeenCalledWith(14);
    expect(await screen.findByText('Sinhagad Fort')).toBeInTheDocument();
  });

  it('explains how to save when nothing is saved', async () => {
    saved = [];
    show('deccan');
    expect(await screen.findByText('Nothing saved yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore places' })).toHaveAttribute('href', '/explore');
  });

  it('sends guests to log in and back', async () => {
    const router = show('classic', false);
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe('?next=%2Fprofile%2Fsaved');
    expect(api.list).not.toHaveBeenCalled();
  });
});
