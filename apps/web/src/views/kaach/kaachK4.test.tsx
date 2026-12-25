import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { loadLanguage } from '../../i18n';
import AppErrorScreen from '../../screens/AppErrorScreen';
import { useKaachStore } from '../../stores/kaach';
import { useThemeStore } from '../../stores/theme';
import KaachExploreView from './KaachExplore.view';
import KaachListView from './KaachList.view';
import { KaachLoading, KaachStateScreen } from './KaachState';

async function show(el: ReactElement, lang = 'en') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme('kaach');
  const router = createMemoryRouter([{ path: '*', element: el }], { initialEntries: ['/x'] });
  return render(<RouterProvider router={router} />);
}
const mains = (root: HTMLElement) => root.querySelectorAll('.k-main').length;

beforeEach(() => useKaachStore.setState({ marathiNames: true }));
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

describe('Kaach loading', () => {
  it('shows a status with an empty glass card and keeps SOS', async () => {
    const { container } = await show(<KaachLoading />);
    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(container.querySelectorAll('.k-skeleton').length).toBeGreaterThan(2);
    expect(container.querySelector('a.k-app__sos')).toHaveAttribute('href', '/sos');
  });
});

describe('Kaach Something went wrong', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => undefined));
  it('Reload, Go to Home and the 112 link, as a glass card', async () => {
    await loadLanguage('en');
    await i18n.changeLanguage('en');
    useThemeStore.getState().setTheme('kaach');
    function Boom(): never {
      throw new Error('kaboom');
    }
    const { container } = render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <Boom />, errorElement: <AppErrorScreen /> }])} />);
    expect(container.querySelector('.k-crash')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Emergency? Call 112' })).toHaveAttribute('href', 'tel:112');
    expect(screen.getByRole('link', { name: 'Emergency? Call 112' })).toHaveClass('k-sos');
    expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('button', { name: 'Reload' })).toHaveClass('k-main');
  });
});

describe('Kaach Explore, no results', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    chips: [],
    places: [],
    routes: [],
    q: 'xyz',
    onQuery: vi.fn(),
    heading: 'Nearby',
    sortLabel: 'Popular',
    showToast: false,
    toastText: '',
    empty: true,
    emptyFiltered: true,
    emptyText: 'Nothing matches yet. Try another search or fewer filters.',
    activeFilters: [
      { key: 'open', label: 'Open now', remove: vi.fn() },
      { key: 'free', label: 'Free entry', remove: vi.fn() },
    ],
    clearFilters: vi.fn(),
    ...over,
  });

  it('each filter removable, one white Clear filters, and the Marathi line', async () => {
    const v = values();
    const { container } = await show(<KaachExploreView v={v} />);
    expect(screen.getByRole('heading', { name: 'Nothing matches yet' })).toBeInTheDocument();
    expect(screen.getByText('Try another search or fewer filters.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Free entry' }));
    expect(v.activeFilters[1].remove).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(v.clearFilters).toHaveBeenCalled();
    expect(mains(container)).toBe(1);
    expect(await screen.findByText('अजून काहीच जुळत नाही')).toHaveAttribute('lang', 'mr');
  });

  it('nothing filtered: the plain text and no Clear filters', async () => {
    await show(<KaachExploreView v={values({ emptyFiltered: false, activeFilters: [], emptyText: 'Nothing here yet. Try another category.' })} />);
    expect(screen.getByText('Nothing here yet. Try another category.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });
});

describe('Kaach list, empty', () => {
  it('centred card with its icon, the empty photo and one link', async () => {
    const { container } = await show(
      <KaachListView
        v={{
          name: 'Visited',
          photo: 'temple',
          emptyPhoto: 'wada',
          backHref: '/profile',
          title: 'Places visited',
          groups: [],
          empty: { title: 'No stamps yet', icon: 'star', text: 'Tick places in your plan to collect stamps', href: '/explore', label: 'Open Explore' },
        }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'No stamps yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Explore' })).toHaveClass('k-main');
    expect(container.querySelector('.k-state')).not.toBeNull();
  });
});

describe('Kaach Place not found', () => {
  it('back link, title with its Marathi line and Back to Explore', async () => {
    await show(
      <KaachStateScreen name="PlaceNotFound" photo="caves" backHref="/explore" icon="pin" title="Place not found" titleKey="place.notFound" text="This place may have been removed.">
        <a href="/explore">Back to Explore</a>
      </KaachStateScreen>,
    );
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/explore');
    expect(screen.getByRole('heading', { name: 'Place not found' })).toBeInTheDocument();
    expect(await screen.findByText('ठिकाण सापडलं नाही')).toBeInTheDocument();
  });
});

describe('Kaach live location, sharing ended', () => {
  it('ended card keeps Call 112 and Ambulance 108 (restyle only)', async () => {
    const sockets: { onmessage?: (e: { data: string }) => void; onclose?: (e: { code: number }) => void; close: () => void }[] = [];
    class FakeSocket {
      onmessage?: (e: { data: string }) => void;
      onclose?: (e: { code: number }) => void;
      constructor() {
        sockets.push(this);
      }
      close() {}
    }
    vi.stubGlobal('WebSocket', FakeSocket);
    const { default: TrackScreen } = await import('../../screens/sos/TrackScreen');
    await loadLanguage('en');
    useThemeStore.getState().setTheme('kaach');
    const router = createMemoryRouter([{ path: '/track/:sessionId', element: <TrackScreen /> }], { initialEntries: ['/track/00000000-0000-4000-8000-000000000000'] });
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(sockets.length).toBeGreaterThan(0));
    await act(async () => sockets[0].onmessage?.({ data: JSON.stringify({ type: 'ended' }) }));
    expect(container.querySelector('.k-track-end')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Sharing has ended' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112');
    expect(screen.getByRole('link', { name: 'Ambulance 108' })).toHaveAttribute('href', 'tel:108');
    vi.unstubAllGlobals();
  });
});
