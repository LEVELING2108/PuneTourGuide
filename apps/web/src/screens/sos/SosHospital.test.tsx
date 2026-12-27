import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { useThemeStore, type ThemeName } from '../../stores/theme';
import SosScreen from './SosScreen';

type P = { lat: number; lng: number };
const FIX = { lat: 18.5195, lng: 73.8553 };
const saved = vi.hoisted(() => ({ pos: { lat: 0, lng: 0, known: false } }));
const searched = vi.hoisted(() => [] as (string | null)[]);

vi.mock('../../api/safety', () => ({ trackingApi: { create: vi.fn(async () => ({ session_id: 'sess-1', publish_token: 't' })), close: vi.fn() } }));
vi.mock('../../api/sos', () => ({ sosApi: { alert: vi.fn(async () => ({ contactsAlerted: 1 })), cancel: vi.fn(async () => undefined) } }));
vi.mock('../../features/live', () => ({
  LivePublisher: class {
    start() {}
    stop() {}
  },
}));
vi.mock('../../features/contacts', () => ({ useContacts: () => ({ data: undefined }), cachedContacts: () => [{ name: 'Asha', phone: '+919800000010', isPrimary: true }] }));
vi.mock('../../features/location', () => ({ useCurrentPosition: () => saved.pos }));
// One hospital right beside whatever point is searched
vi.mock('../../features/help', () => ({
  useHelpNearby: (p: P | null) => {
    searched.push(p ? `${p.lat},${p.lng}` : null);
    return { data: p ? [{ key: 'h', name: p.lat > 18.9 ? 'Mumbai Hospital' : 'Sassoon Hospital', category: 'hospital', lat: p.lat, lng: p.lng, km: 0 }] : undefined };
  },
  isMedical: () => true,
}));
vi.mock('../../features/permissions', () => ({
  getPosition: vi.fn(async () => ({ coords: { latitude: 18.5195, longitude: 73.8553, accuracy: 10 } })),
  rememberPosition: vi.fn(),
  lastPosition: () => ({ lat: 0, lng: 0, known: false }),
}));

const href = { value: '' }; // nothing is dialled: the address is only recorded
const startSos = (theme: ThemeName) => {
  useThemeStore.getState().setTheme(theme);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/sos']}>
        <SosScreen />
      </MemoryRouter>
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole('link', { name: /Call 112 now/ }));
  expect(href.value).toBe('tel:112');
};

beforeEach(() => {
  sessionStorage.clear();
  searched.length = 0;
  saved.pos = { lat: 0, lng: 0, known: false };
  href.value = '';
  vi.stubGlobal('location', {
    origin: 'https://example.test',
    get href() {
      return href.value;
    },
    set href(v: string) {
      href.value = v;
    },
  });
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => useThemeStore.getState().setTheme('classic'));

describe('SOS nearest hospital', () => {
  it.each(['classic', 'deccan', 'kaach'] as const)('first SOS with no saved position finds one near the fix (%s)', async (theme) => {
    startSos(theme);
    expect(await screen.findByText(/Sassoon Hospital/)).toBeInTheDocument();
    expect(screen.queryByText(/Finding the nearest hospital/)).toBeNull();
    expect(searched[0]).toBeNull(); // nothing to search around until the fix arrives
  });

  it('a saved position in another city gives way to the fix, on screen and in the text to contacts', async () => {
    saved.pos = { lat: 19.076, lng: 72.8777, known: true };
    startSos('classic');
    expect(await screen.findByText(/Sassoon Hospital/)).toBeInTheDocument();
    expect(screen.queryByText(/Mumbai Hospital/)).toBeNull();
    fireEvent.click(await screen.findByRole('link', { name: /Text my contacts/ }));
    expect(decodeURIComponent(href.value)).toContain('Sassoon Hospital');
  });

  it('a saved position close to the fix is searched once, not again', async () => {
    saved.pos = { lat: FIX.lat + 0.001, lng: FIX.lng, known: true };
    startSos('classic');
    await waitFor(() => expect(screen.getByRole('link', { name: /Text my contacts/ })).toBeInTheDocument());
    expect(new Set(searched)).toEqual(new Set([`${saved.pos.lat},${saved.pos.lng}`]));
  });
});
