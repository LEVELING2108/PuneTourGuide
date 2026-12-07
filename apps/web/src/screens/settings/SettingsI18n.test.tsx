import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, describe, expect, it, vi } from 'vitest';
import en from '../../i18n/locales/en.json';
import gu from '../../i18n/locales/gu.json';
import hi from '../../i18n/locales/hi.json';
import mr from '../../i18n/locales/mr.json';
import i18n, { loadLanguage } from '../../i18n';
import { categoryText } from '../../features/visited';
import { useAuthStore } from '../../stores/auth';
import { useThemeStore } from '../../stores/theme';
import DeleteAccountScreen from './DeleteAccountScreen';
import LanguageScreen from './LanguageScreen';
import SettingsScreen from './SettingsScreen';
import ThemeScreen from './ThemeScreen';

vi.mock('../../api/medical', () => ({ medicalApi: { get: async () => ({ saved: false }) } }));

const FILES = { en, mr, hi, gu } as const;
type Lang = keyof typeof FILES;
const LANGS: Lang[] = ['en', 'mr', 'hi', 'gu'];

async function use(lang: Lang, theme: 'classic' | 'deccan') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  useAuthStore.setState({ ready: true, user: { id: 1, name: 'Asha', email: 'a@b.in', phone: null } as never });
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

describe.each(['classic', 'deccan'] as const)('Settings screens in each language (%s)', (theme) => {
  it.each(LANGS)('%s', async (lang) => {
    const f = FILES[lang];
    if (lang !== 'en') expect(f.profile.signOut).not.toBe(en.profile.signOut);
    await use(lang, theme);
    show('/settings', <SettingsScreen />);
    expect(await screen.findByText(f.profile.needsSetup)).toBeInTheDocument();
    expect(screen.getAllByText(f.profile.signOut).length).toBeGreaterThan(0);
  });
});

describe('Theme, Language and Delete account in each language', () => {
  it.each(LANGS)('%s', async (lang) => {
    const f = FILES[lang];
    await use(lang, 'classic');
    show('/settings/theme', <ThemeScreen />);
    expect(await screen.findByText(f.theme.intro)).toBeInTheDocument();
    expect(screen.getByText(f.theme.classicSub)).toBeInTheDocument();
  });

  it.each(LANGS)('%s language list', async (lang) => {
    const f = FILES[lang];
    await use(lang, 'classic');
    show('/settings/language', <LanguageScreen />);
    expect(await screen.findByRole('heading', { name: f.language.title })).toBeInTheDocument();
    expect(screen.getByText(f.language.matchState)).toBeInTheDocument();
  });

  it.each(LANGS)('%s delete account', async (lang) => {
    const f = FILES[lang];
    await use(lang, 'classic');
    show('/settings/delete', <DeleteAccountScreen />);
    expect(await screen.findByRole('heading', { name: f.deleteAccount.title })).toBeInTheDocument();
    expect(screen.getByText(f.deleteAccount.item1)).toBeInTheDocument();
  });
});

describe('Visited stamp counts in each language', () => {
  it.each([
    ['en', '2 forts · 1 temple'],
    ['mr', '2 किल्ले · 1 मंदिर'],
  ] as const)('%s', async (lang, want) => {
    await loadLanguage(lang);
    await i18n.changeLanguage(lang);
    const s = (category: string) => ({ category }) as never;
    expect(categoryText([s('Fort'), s('Temple'), s('Fort')])).toBe(want);
  });
});
