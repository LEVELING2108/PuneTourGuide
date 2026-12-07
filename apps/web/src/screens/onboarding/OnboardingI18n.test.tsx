import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, describe, expect, it } from 'vitest';
import en from '../../i18n/locales/en.json';
import gu from '../../i18n/locales/gu.json';
import hi from '../../i18n/locales/hi.json';
import mr from '../../i18n/locales/mr.json';
import i18n, { loadLanguage } from '../../i18n';
import { useAuthStore } from '../../stores/auth';
import { useThemeStore } from '../../stores/theme';
import OnboardScreen from '../account/OnboardScreen';
import IntroScreen from './IntroScreen';
import PermissionsScreen from './PermissionsScreen';
import SplashScreen from './SplashScreen';

const FILES = { en, mr, hi, gu } as const;
type Lang = keyof typeof FILES;
const LANGS: Lang[] = ['en', 'mr', 'hi', 'gu'];

async function use(lang: Lang, theme: 'classic' | 'deccan') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  useAuthStore.setState({ ready: true, user: { id: 1, name: 'Asha Patil', email: null, phone: '+919800004521' } as never });
}

function show(path: string, element: ReactNode) {
  const router = createMemoryRouter([{ path, element }], { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

afterAll(() => i18n.changeLanguage('en'));

describe.each(['classic', 'deccan'] as const)('First-run screens in each language (%s)', (theme) => {
  it.each(LANGS)('%s splash and intro', async (lang) => {
    const f = FILES[lang];
    if (lang !== 'en') expect(f.intro.p3).not.toBe(en.intro.p3);
    await use(lang, theme);
    show('/splash', <SplashScreen />);
    expect(await screen.findByText(f.splash.tagline)).toBeInTheDocument();
  });

  it.each(LANGS)('%s intro slides', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme);
    show('/intro', <IntroScreen />);
    expect(await screen.findByText(f.intro.p1)).toBeInTheDocument();
    expect(screen.getByText(f.intro.p3)).toBeInTheDocument();
    // The language chips always show each language in its own script
    expect(screen.getByText('ગુજરાતી')).toBeInTheDocument();
  });

  it.each(LANGS)('%s permissions', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme);
    show('/permissions', <PermissionsScreen />);
    expect(await screen.findByText(f.perm.locWhy)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: f.perm.allow })).toHaveLength(2);
  });

  it.each(LANGS)('%s first contact', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme);
    show('/first-contact', <OnboardScreen />);
    expect(await screen.findByText(f.onboard.intro)).toBeInTheDocument();
    expect(screen.getByText(f.relation.Parent)).toBeInTheDocument();
    // The SMS preview is the real English text with this account's first name, not a sample
    expect(screen.getByText(/^SOS from Asha: needs help now\./)).toBeInTheDocument();
    expect(screen.queryByText(/Sourav/)).toBeNull();
  });
});
