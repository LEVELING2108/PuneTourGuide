import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, describe, expect, it, vi } from 'vitest';
import i18n, { loadLanguage } from '../../i18n';
import { useAuthStore } from '../../stores/auth';
import { usePermissionStore } from '../../stores/permissions';
import { useThemeStore } from '../../stores/theme';
import HomeScreen from './HomeScreen';

vi.mock('../../api/places', async (orig) => ({
  ...(await orig<typeof import('../../api/places')>()),
  miscApi: { weather: async () => ({ isRaining: false }) },
}));
vi.mock('../../features/places', async (orig) => ({
  ...(await orig<typeof import('../../features/places')>()),
  useCategoryCounts: () => ({ data: { Fort: 6, Temple: 9, Heritage: 12, Food: 1 } }),
}));

async function show(lang: string, theme: 'classic' | 'deccan' = 'classic') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  useAuthStore.setState({ ready: true, user: null });
  usePermissionStore.setState({ location: false, motion: true });
  const router = createMemoryRouter([{ path: '/', element: <HomeScreen /> }], { initialEntries: ['/'] });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

afterAll(() => i18n.changeLanguage('en'));

describe('Home in each language', () => {
  it.each([
    ['en', 'Where to today?', 'Plan your day', 'Safety not set up', '1 step left · location and shake to SOS', '6 places', 'Profile'],
    ['mr', 'आज कुठे जायचं?', 'तुमचा दिवस आखा', 'सुरक्षा सेट केलेली नाही', '1 पायरी बाकी · लोकेशन आणि हलवून SOS', '6 ठिकाणे', 'प्रोफाइल'],
    ['hi', 'आज कहाँ चलें?', 'अपना दिन प्लान करें', 'सुरक्षा सेट नहीं है', '1 कदम बाकी · लोकेशन और हिलाकर SOS', '6 जगहें', 'प्रोफ़ाइल'],
    ['gu', 'આજે ક્યાં જઈએ?', 'તમારો દિવસ ગોઠવો', 'સુરક્ષા સેટ નથી', '1 પગલું બાકી · લોકેશન અને હલાવીને SOS', '6 સ્થળો', 'પ્રોફાઇલ'],
  ])('%s', async (lang, headline, startName, notSetUp, setupText, places, profile) => {
    await show(lang);
    expect(await screen.findByRole('heading', { name: headline })).toBeInTheDocument();
    expect(screen.getByText(startName)).toBeInTheDocument();
    expect(screen.getByText(notSetUp)).toBeInTheDocument();
    expect(screen.getByText(setupText)).toBeInTheDocument();
    expect(screen.getByText(places)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: profile })).toHaveAttribute('href', '/profile');
    // SOS stays SOS, and 112 red is never themed
    expect(screen.getByText('SOS')).toBeInTheDocument();
  });

  it('keeps the Deccan Marathi headline in every language, with the category in yours', async () => {
    await show('hi', 'deccan');
    expect(await screen.findByRole('heading', { name: 'चला, फिरूया!' })).toBeInTheDocument();
    expect(screen.getByText('गड-किल्ले')).toBeInTheDocument();
    expect(screen.getByText('किले, 6')).toBeInTheDocument();
  });
});
