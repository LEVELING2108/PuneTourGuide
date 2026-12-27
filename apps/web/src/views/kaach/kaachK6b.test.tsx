import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sosApi } from '../../api/sos';
import i18n, { loadLanguage } from '../../i18n';
import SosScreen from '../../screens/sos/SosScreen';
import TrackScreen from '../../screens/sos/TrackScreen';
import { useThemeStore } from '../../stores/theme';
import KaachSOSView from './KaachSOS.view';

const cached = vi.hoisted(() => ({ list: [] as { name: string; phone: string; isPrimary: boolean }[] }));
const stopped = vi.hoisted(() => vi.fn());
vi.mock('../../api/safety', () => ({
  trackingApi: { create: vi.fn(async () => ({ session_id: 'sess-1', publish_token: 't' })), close: vi.fn(), socketUrl: (id: string) => `wss://example.test/track/${id}` },
}));
vi.mock('../../api/sos', () => ({ sosApi: { alert: vi.fn(async () => ({ contactsAlerted: 0 })), cancel: vi.fn(async () => undefined) } }));
vi.mock('../../features/live', () => ({
  LivePublisher: class {
    start() {}
    stop = stopped;
  },
}));
vi.mock('../../features/contacts', () => ({ useContacts: () => ({ data: undefined }), cachedContacts: () => cached.list }));
vi.mock('../../features/location', () => ({ useCurrentPosition: () => ({ lat: 0, lng: 0, known: false }) }));
vi.mock('../../features/help', () => ({
  useHelpNearby: (p: unknown) => ({ data: p ? [{ id: 1, name: 'Sassoon', category: 'hospital', lat: 18.52, lng: 73.87, km: 2.1 }] : [] }),
  isMedical: () => true,
}));
vi.mock('../../features/permissions', () => ({
  getPosition: vi.fn(async () => ({ coords: { latitude: 18.5195, longitude: 73.8553, accuracy: 10 } })),
  rememberPosition: vi.fn(),
  lastPosition: () => ({ lat: 0, lng: 0, known: false }),
}));
vi.mock('../../components/map/MapCanvas', () => ({
  default: ({ markers }: { markers: { html: string }[] }) => <div data-testid="map" dangerouslySetInnerHTML={{ __html: markers[0].html }} />,
}));

const href = { value: '' }; // nothing is dialled in tests: the address is only recorded

function show(el: ReactElement, start = '/sos', path = '/sos') {
  useThemeStore.getState().setTheme('kaach');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[start]}>
        <Routes>
          <Route path="/" element={<p>Home</p>} />
          <Route path={path} element={el} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}
const footer = (root: HTMLElement) => [...root.querySelectorAll('.k-help__foot > a')].map((a) => a.textContent);

beforeEach(async () => {
  sessionStorage.clear();
  vi.clearAllMocks();
  href.value = '';
  cached.list = [
    { name: 'Asha', phone: '+919800000010', isPrimary: true },
    { name: 'Ravi', phone: '+919800000020', isPrimary: false },
  ];
  await loadLanguage('en');
  await i18n.changeLanguage('en');
  vi.stubGlobal('location', {
    origin: 'https://example.test',
    get href() {
      return href.value;
    },
    set href(x: string) {
      href.value = x;
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

describe('Kaach SOS', () => {
  it('counts down from 5 and dials 112 by itself at zero', async () => {
    vi.useFakeTimers();
    const { container } = show(<SosScreen />);
    expect(container.querySelector('.scr-kaach-SOS')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Calling 112 in' })).toBeInTheDocument();
    expect(container.querySelector('.k-help__count')?.textContent).toBe('5');
    for (const n of ['4', '3', '2', '1']) {
      await act(async () => vi.advanceTimersByTime(1000));
      expect(container.querySelector('.k-help__count')?.textContent).toBe(n);
      expect(href.value).toBe('');
    }
    await act(async () => vi.advanceTimersByTime(1000));
    expect(href.value).toBe('tel:112');
    expect(container.querySelector('.k-help__count')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Calling 112' }).closest('[aria-live="assertive"]')).not.toBeNull();
  });

  it("I'm safe during the countdown calls nobody and tells nobody", async () => {
    vi.useFakeTimers();
    show(<SosScreen />);
    fireEvent.click(screen.getByRole('link', { name: "I'm safe, cancel" }));
    await act(async () => vi.advanceTimersByTime(8000));
    expect(href.value).toBe('');
    expect(sosApi.alert).not.toHaveBeenCalled();
    expect(sosApi.cancel).not.toHaveBeenCalled();
  });

  it('Call 112 now dials at once and alerts once; tapping it again does not cancel or alert again', async () => {
    const { container } = show(<SosScreen />);
    const before = footer(container);
    fireEvent.click(screen.getByRole('link', { name: 'Call 112 now' }));
    expect(href.value).toBe('tel:112');
    await waitFor(() => expect(screen.getByRole('link', { name: 'Text my contacts' })).toBeInTheDocument());
    // The late tap: the last button is still "Call 112 now", and "I'm safe" is still just above it
    expect(before).toEqual(["I'm safe, cancel", 'Call 112 now']);
    expect(footer(container)).toEqual(['Text my contacts', ...before]);
    fireEvent.click(screen.getByRole('link', { name: 'Call 112 now' }));
    expect(sosApi.alert).toHaveBeenCalledTimes(1);
    expect(sosApi.cancel).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Calling 112' })).toBeInTheDocument();
    expect(screen.getByText('Live location on')).toBeInTheDocument();
  });

  it('Text my contacts opens the messaging app with everyone in it', async () => {
    show(<SosScreen />);
    fireEvent.click(screen.getByRole('link', { name: 'Call 112 now' }));
    fireEvent.click(await screen.findByRole('link', { name: 'Text my contacts' }));
    expect(href.value.startsWith('sms:+919800000010,+919800000020')).toBe(true);
    expect(decodeURIComponent(href.value)).toContain('/track/sess-1');
  });

  it("I'm safe after the call ends the live location, tells the server and goes home", async () => {
    show(<SosScreen />);
    fireEvent.click(screen.getByRole('link', { name: 'Call 112 now' }));
    await screen.findByRole('link', { name: 'Text my contacts' });
    fireEvent.click(screen.getByRole('link', { name: "I'm safe, cancel" }));
    expect(await screen.findByText('Home')).toBeInTheDocument();
    expect(stopped).toHaveBeenCalledWith(true);
    expect(sosApi.cancel).toHaveBeenCalledTimes(1);
  });

  it('logged out, no contacts and no server: 112, 108, 100 and 1091 are all there', async () => {
    cached.list = [];
    vi.mocked(sosApi.alert).mockRejectedValueOnce(new Error('offline'));
    show(<SosScreen />);
    fireEvent.click(screen.getByRole('link', { name: 'Call 112 now' }));
    expect(href.value).toBe('tel:112');
    await waitFor(() => expect(sosApi.alert).toHaveBeenCalled());
    for (const [name, tel] of [['Call 112 now', 'tel:112'], ['108Ambulance', 'tel:108'], ['100Police', 'tel:100'], ['1091Women', 'tel:1091']])
      expect(screen.getByRole('link', { name: new RegExp(name.replace(/^(\d+)/, '$1\\s*')) })).toHaveAttribute('href', tel);
    expect(screen.queryByRole('link', { name: 'Text my contacts' })).toBeNull();
  });

  it('says when a shake started it; no photo, no blur, no Marathi line, no link inside a link', () => {
    const { container } = show(<SosScreen />, '/sos?via=shake');
    expect(screen.getByText('Shake detected')).toBeInTheDocument();
    expect(container.querySelector('.k-photo, .k-glass, .k-frost, .k-app__sos, [lang="mr"]')).toBeNull();
    expect([...container.querySelectorAll('a a, a button')]).toHaveLength(0);
    expect(container.querySelectorAll('.k-help__btn--safe')).toHaveLength(1);
  });

  it('shows the medical line and the text link only once they apply', () => {
    const v = {
      count: 0, counting: false, calling: true, kicker: 'SOS ACTIVE', headline: 'Calling 112', line1Pre: "Couldn't reach the server · ", line1Bold: 'Text your contacts',
      line1Post: '', line1Href: 'sms:1', hospitalPre: 'Nearest trauma care: ', hospitalBold: 'Sassoon, 2.1 km', medicalText: 'Blood group B+ goes to your contacts',
      ambulanceLabel: 'Ambulance', policeLabel: 'Police', womenLabel: 'Women', callNowLabel: 'Call 112 now', cancelLabel: "I'm safe, cancel", textHref: null, textLabel: '',
    };
    show(<KaachSOSView v={v} />);
    expect(screen.getByText('SOS active')).toBeInTheDocument();
    expect(screen.getByText('Blood group B+ goes to your contacts')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Text your contacts/ })).toHaveAttribute('href', 'sms:1');
  });

  it("uses the app's own SOS red, with no blur or motion in its styles", () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/kaach-app.css'), 'utf8');
    const part = css.slice(css.indexOf('/* ── SOS (references'), css.indexOf('/* ── Live location page'));
    expect(part).toContain('var(--sos)');
    expect(part).not.toMatch(/backdrop-filter|animation|transition|--k-sos/);
  });
});

describe('Kaach live location page', () => {
  type Sock = { onmessage?: (e: { data: string }) => void };
  const open = async () => {
    const sockets: Sock[] = [];
    vi.stubGlobal('WebSocket', class {
      constructor() {
        sockets.push(this as Sock);
      }
      close() {}
    });
    const r = show(<TrackScreen />, '/track/00000000-0000-4000-8000-000000000000', '/track/:sessionId');
    await waitFor(() => expect(sockets.length).toBeGreaterThan(0));
    const send = (m: object) => act(async () => sockets[0].onmessage?.({ data: JSON.stringify(m) }));
    return { ...r, send };
  };

  it('waiting: 112 and 108 are ready before any location arrives', async () => {
    const { container } = await open();
    expect(container.querySelector('.k-track')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Waiting for location…' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112');
    expect(screen.getByRole('link', { name: 'Ambulance 108' })).toHaveAttribute('href', 'tel:108');
  });

  it('live: their pin, the nearest hospital, Call 112 and Directions; then the ended card', async () => {
    const { container, send } = await open();
    await send({ lat: 18.51, lng: 73.85, acc: 12, ts: Date.now() });
    expect(screen.getByRole('heading', { name: 'Live location' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Live.*Updated 0 s ago · ±12 m/);
    expect(await screen.findByTestId('map')).toHaveTextContent('Their location');
    expect(screen.getByText(/Sassoon, /)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112');
    expect(screen.getByRole('link', { name: 'Directions to them' })).toHaveAttribute('href', expect.stringContaining('destination=18.51,73.85'));
    await send({ type: 'ended' });
    expect(container.querySelector('.k-track-end')).not.toBeNull();
  });

  it('says so when the last location is old', async () => {
    const { send } = await open();
    await send({ lat: 18.51, lng: 73.85, ts: Date.now() - 5 * 60_000 });
    expect(screen.getByRole('status')).toHaveTextContent('No recent update');
    expect(screen.getByRole('status')).toHaveTextContent('No update for 5 min. They may have lost signal; this is their last known location.');
  });
});
