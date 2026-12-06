import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanDay, RouteTicket } from '../api/itinerary';
import { DayPacksLine } from '../components/DayPacksLine';
import { useAuthStore } from '../stores/auth';
import { useSettingsStore } from '../stores/settings';
import { useOffline, type PackSummary } from './offline';
import { useDayPacks, useRouteOffer } from './routePacks';

const pack = (id: string, name: string, bbox: PackSummary['bbox'], dataBytes: number): PackSummary => ({
  id, name, nameMr: '', bbox, minZoom: 12, maxZoom: 16, version: 'v1', tileCount: 0, tileBytes: 0, dataBytes,
  places: 1, hospitals: 1, police: 1, weakSignal: true, inPlan: [], planDays: [],
});
const SINHAGAD = pack('sinhagad', 'Sinhagad Fort', { south: 18.345, west: 73.735, north: 18.4, east: 73.79 }, 3_355_443);
const RAJGAD = pack('rajgad', 'Rajgad Fort', { south: 18.225, west: 73.66, north: 18.268, east: 73.705 }, 2_202_009);
const OLD_PUNE = pack('old-pune', 'Old Pune peths', { south: 18.505, west: 73.84, north: 18.532, east: 73.872 }, 3_670_016);

const list = vi.hoisted(() => vi.fn());
vi.mock('./offline', async (orig) => {
  const real = await orig<typeof import('./offline')>();
  return { ...real, offlineApi: { ...real.offlineApi, list }, packStore: { all: async () => [], put: async () => undefined, remove: async () => undefined } };
});

const route = (extra: Partial<RouteTicket>): RouteTicket => ({
  id: 2, slug: 'fort-day', title: 'Fort day trip', mode: 'By car', summary: '', deccanTitle: null, deccanSummary: null, tone: '', stopCount: 2,
  maxHospitalKm: 8.9, weakSignal: true, packs: ['sinhagad', 'rajgad'],
  stops: [
    { placeId: 14, name: 'Sinhagad Fort', nameMr: null, time: '7:00 AM', weakSignal: true },
    { placeId: 15, name: 'Rajgad Fort', nameMr: null, time: '1:00 PM', weakSignal: true },
  ],
  ...extra,
});

const stop = (id: number, lat: number, lng: number, weakSignal: boolean) =>
  ({ id, time: '9:00 AM', order: id, done: false, place: { id, name: `P${id}`, lat, lng, weakSignal } }) as unknown as PlanDay['stops'][number];
const day = (stops: PlanDay['stops']): PlanDay => ({ id: 1, day: 1, label: 'Day 1', date: '2026-12-13', weekday: 'Sat', stops });
const FORT_DAY = day([stop(14, 18.366, 73.755, true), stop(15, 18.246, 73.682, true)]);

let download: ReturnType<typeof vi.fn>;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);
const setConnection = (c: object | undefined) => Object.defineProperty(navigator, 'connection', { value: c, configurable: true });

beforeEach(() => {
  list.mockReset().mockResolvedValue([OLD_PUNE, SINHAGAD, RAJGAD]);
  download = vi.fn(async () => undefined);
  useOffline.setState({ saved: [], loaded: true, progress: {}, download });
  useSettingsStore.setState({ autoDownloadPacks: true });
  useAuthStore.setState({ ready: true, user: { id: 1 } as never });
  setConnection(undefined);
});
afterEach(() => setConnection(undefined));

describe('loading a route offers its offline help', () => {
  it('asks first on an unknown connection, with both forts and their size', async () => {
    const ask = vi.fn(async () => true);
    const { result } = renderHook(() => useRouteOffer(), { wrapper });
    await act(() => result.current(route({}), ask));
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Save offline help for this trip?',
      detail: 'Sinhagad + Rajgad · 5.3 MB. With no signal you still get the nearest hospitals and police, your stops, and 112.',
      confirm: 'Download now',
      cancel: 'Not now',
    }));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(2));
    expect(download.mock.calls.map((c) => c[0].id)).toEqual(['sinhagad', 'rajgad']);
  });

  it('downloads nothing after "Not now"', async () => {
    const { result } = renderHook(() => useRouteOffer(), { wrapper });
    await act(() => result.current(route({}), async () => false));
    expect(download).not.toHaveBeenCalled();
  });

  it('starts straight away on Wi-Fi with Auto-download on, and asks when it is off', async () => {
    setConnection({ type: 'wifi' });
    const ask = vi.fn(async () => false);
    const { result } = renderHook(() => useRouteOffer(), { wrapper });
    await act(() => result.current(route({}), ask));
    expect(ask).not.toHaveBeenCalled();
    await waitFor(() => expect(download).toHaveBeenCalledTimes(2));

    act(() => useSettingsStore.setState({ autoDownloadPacks: false }));
    download.mockClear();
    const again = renderHook(() => useRouteOffer(), { wrapper });
    await act(() => again.result.current(route({}), ask));
    expect(ask).toHaveBeenCalled();
  });

  it('never asks for a city walk, or when the packs are already on the phone', async () => {
    const ask = vi.fn(async () => true);
    const { result } = renderHook(() => useRouteOffer(), { wrapper });
    await act(() => result.current(route({ weakSignal: false, packs: ['old-pune'] }), ask));
    useOffline.setState({ saved: [{ id: 'sinhagad' }, { id: 'rajgad' }] as never });
    await act(() => result.current(route({}), ask));
    expect(ask).not.toHaveBeenCalled();
    expect(download).not.toHaveBeenCalled();
  });

  it('offers only the pack that is missing', async () => {
    useOffline.setState({ saved: [{ id: 'sinhagad' }] as never });
    const ask = vi.fn(async () => true);
    const { result } = renderHook(() => useRouteOffer(), { wrapper });
    await act(() => result.current(route({}), ask));
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.stringMatching(/^Rajgad · 2\.1 MB\./) }));
  });
});

describe('Plan line', () => {
  it('shows nothing for a city day', async () => {
    const { result } = renderHook(() => useDayPacks(day([stop(1, 18.5195, 73.8553, false)])), { wrapper });
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current).toBeNull();
  });

  it('says not saved with the size, then downloading, then saved', async () => {
    const { result } = renderHook(() => useDayPacks(FORT_DAY), { wrapper });
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current).toMatchObject({ title: 'Offline help · Sinhagad, Rajgad', state: 'later', sub: 'Not saved yet · 5.3 MB' });

    act(() => useOffline.setState({ saved: [{ id: 'sinhagad' }] as never, progress: { rajgad: 0.4 } }));
    expect(result.current).toMatchObject({ state: 'busy', sub: 'Downloading · 70%', pct: 70 });

    act(() => useOffline.setState({ saved: [{ id: 'sinhagad' }, { id: 'rajgad' }] as never, progress: {} }));
    expect(result.current).toMatchObject({ state: 'done', sub: 'Saved on this phone · works with no signal' });
  });

  it('Save downloads the missing packs and reports a failure', async () => {
    download.mockImplementation(async (p: PackSummary) => {
      if (p.id === 'rajgad') throw new Error('offline');
    });
    const { result } = renderHook(() => useDayPacks(FORT_DAY), { wrapper });
    await waitFor(() => expect(result.current?.state).toBe('later'));
    let failed = 0;
    await act(async () => {
      failed = await result.current!.save();
    });
    expect(download.mock.calls.map((c) => c[0].id)).toEqual(['sinhagad', 'rajgad']);
    expect(failed).toBe(1);
  });

  it('renders each state, with a Save button only when not saved', () => {
    const onSave = vi.fn();
    const base = { title: 'Offline help · Sinhagad, Rajgad', pct: 40, save: async () => 0 };
    const { rerender } = render(<DayPacksLine packs={{ ...base, state: 'later', sub: 'Not saved yet · 5.3 MB' }} radius="18px" onSave={onSave} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save offline help on this phone' }));
    expect(onSave).toHaveBeenCalled();
    rerender(<DayPacksLine packs={{ ...base, state: 'busy', sub: 'Downloading · 40%' }} radius="18px" onSave={onSave} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<DayPacksLine packs={{ ...base, state: 'done', sub: 'Saved on this phone · works with no signal' }} radius="18px" onSave={onSave} />);
    expect(screen.getByText('Saved on this phone · works with no signal')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});
