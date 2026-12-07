import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { PlanDay, Stop } from '../../api/itinerary';
import i18n, { loadLanguage } from '../../i18n';
import { namesText } from '../../features/live';
import { closedNote, travelGuess } from '../../features/tripLogic';
import { durText } from '../../lib/geo';
import { useAuthStore } from '../../stores/auth';
import { usePlanStore } from '../../stores/plan';
import { useThemeStore } from '../../stores/theme';
import PlanScreen from './PlanScreen';

const stop = (id: number, name: string, done: boolean): Stop => ({
  id, time: '10:00 AM', order: id, done,
  place: { id, name, nameMr: null, category: 'Fort', kind: null, area: 'Haveli', lat: 18.36, lng: 73.76, weakSignal: false, xp: 30, visitMinutes: 60, hours: null, opensAt: null, closesAt: null, hospital: null } as Stop['place'],
});
const days: PlanDay[] = [
  { id: 11, day: 1, label: 'Day 1 · Mon', date: '2000-01-03', weekday: 'Monday', stops: [stop(1, 'Sinhagad Fort', true), stop(2, 'Shaniwar Wada', false)] },
  { id: 12, day: 2, label: 'Day 2 · Tue', date: '2000-01-04', weekday: 'Tuesday', stops: [] },
];

vi.mock('../../features/places', async (orig) => ({
  ...(await orig<typeof import('../../features/places')>()),
  usePlan: () => ({ data: days, isLoading: false, isError: false }),
}));

async function use(lang: string) {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
}

afterAll(() => i18n.changeLanguage('en'));

const CASES = [
  ['en', 'Day 1 · Mon', '2 stops · 1 left', 'Start Day 1', '2 places', 'Optimise', 'Share live trip'],
  ['mr', 'दिवस 1 · सोम', '2 थांबे · 1 बाकी', 'दिवस 1 सुरू करा', '2 ठिकाणे', 'क्रम लावा', 'लाइव्ह प्रवास शेअर करा'],
  ['hi', 'दिन 1 · सोम', '2 पड़ाव · 1 बाकी', 'दिन 1 शुरू करें', '2 जगहें', 'क्रम सुधारें', 'लाइव यात्रा शेयर करें'],
  ['gu', 'દિવસ 1 · સોમ', '2 સ્ટોપ · 1 બાકી', 'દિવસ 1 શરૂ કરો', '2 સ્થળો', 'ક્રમ ગોઠવો', 'લાઇવ યાત્રા શેર કરો'],
] as const;

describe('Plan in each language', () => {
  it.each(CASES)('%s', async (lang, tab, _count, start, meta, optimise, share) => {
    await use(lang);
    useThemeStore.getState().setTheme('classic');
    useAuthStore.setState({ ready: true, user: { id: 1, name: 'Asha' } as never });
    usePlanStore.setState({ dayId: 11 });
    const router = createMemoryRouter([{ path: '/plan', element: <PlanScreen /> }], { initialEntries: ['/plan'] });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    );
    expect(await screen.findByRole('button', { name: tab })).toBeInTheDocument();
    expect(screen.getByText(start)).toBeInTheDocument();
    expect(screen.getByText(meta)).toBeInTheDocument();
    expect(screen.getByText(optimise)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: share })).toBeInTheDocument();
  });

  it.each(CASES)('%s (Deccan: count line, Marathi decoration kept)', async (lang, _tab, count) => {
    await use(lang);
    useThemeStore.getState().setTheme('deccan');
    useAuthStore.setState({ ready: true, user: { id: 1, name: 'Asha' } as never });
    usePlanStore.setState({ dayId: 11 });
    const router = createMemoryRouter([{ path: '/plan', element: <PlanScreen /> }], { initialEntries: ['/plan'] });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    );
    expect(await screen.findByText(count)).toBeInTheDocument();
    expect(screen.getByText('आजचा प्रवास')).toBeInTheDocument();
  });
});

describe('Trip and Map wording in each language', () => {
  it.each([
    ['en', '1 hr 5 min', 'Asha, Ravi and 2 more', '650 m · about 9 min walk', 'Usually closed now · opens 9 AM'],
    ['mr', '1 तास 5 मि.', 'Asha, Ravi आणि आणखी 2', '650 m · सुमारे 9 मि. चालत', 'सहसा आत्ता बंद · 9 AM ला उघडतं'],
    ['hi', '1 घंटे 5 मिनट', 'Asha, Ravi और 2 अन्य', '650 m · लगभग 9 मिनट पैदल', 'आमतौर पर अभी बंद · 9 AM पर खुलता है'],
    ['gu', '1 કલાક 5 મિનિટ', 'Asha, Ravi અને બીજા 2', '650 m · આશરે 9 મિનિટ ચાલીને', 'સામાન્ય રીતે હમણાં બંધ · 9 AM એ ખૂલે છે'],
  ])('%s', async (lang, dur, names, travel, closed) => {
    await use(lang);
    expect(durText(3900)).toBe(dur);
    expect(namesText(['Asha', 'Ravi', 'Meera', 'Om'])).toBe(names);
    expect(travelGuess(650)).toBe(travel);
    expect(closedNote({ opensAt: 540, closesAt: 1080 }, 300)).toBe(closed);
  });
});
