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
import { useAuthStore } from '../../stores/auth';
import { useThemeStore } from '../../stores/theme';
import ContactEditScreen from './ContactEditScreen';
import ContactsScreen from './ContactsScreen';
import EditProfileScreen from './EditProfileScreen';
import MedicalScreen from './MedicalScreen';

vi.mock('../../api/medical', () => ({ medicalApi: { get: async () => ({ saved: false, bloodGroup: null, allergies: '', medicines: '', notes: '', showOnLockScreen: true }) } }));
vi.mock('../../features/contacts', async (orig) => ({
  ...(await orig<typeof import('../../features/contacts')>()),
  useContacts: () => ({ data: [{ id: 1, name: 'Asha', phone: '+919800000010', relation: 'Sibling', isPrimary: true }], isSuccess: true }),
}));

const FILES = { en, mr, hi, gu } as const;
type Lang = keyof typeof FILES;
const LANGS: Lang[] = ['en', 'mr', 'hi', 'gu'];

async function use(lang: Lang, theme: 'classic' | 'deccan') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  useAuthStore.setState({ ready: true, user: { id: 1, name: 'Asha', email: 'a@b.in', phone: null, interests: ['Treks'] } as never });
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

describe.each(['classic', 'deccan'] as const)('Safety screens in each language (%s)', (theme) => {
  it.each(LANGS)('%s contacts', async (lang) => {
    const f = FILES[lang];
    if (lang !== 'en') expect(f.contacts.testTitle).not.toBe(en.contacts.testTitle);
    await use(lang, theme);
    show('/settings/contacts', <ContactsScreen />);
    expect(await screen.findByText(f.contacts.testTitle)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`^${f.relation.Sibling} · `))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: f.contacts.call.replace('{{name}}', 'Asha') })).toBeInTheDocument();
  });

  it.each(LANGS)('%s add contact', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme);
    show('/settings/contacts/new', <ContactEditScreen mode="add" />);
    expect(await screen.findByRole('heading', { name: f.contactEdit.addTitle })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: f.contactEdit.mobile })).toBeInTheDocument();
    expect(screen.getByText(f.relation.Parent)).toBeInTheDocument();
  });

  it.each(LANGS)('%s medical', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme);
    show('/settings/medical', <MedicalScreen />);
    expect(await screen.findByText(f.medical.bloodGroup)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: f.medical.allergies })).toHaveAttribute('placeholder', f.medical.allergiesHint);
    expect(screen.getByText(f.medical.shareOn)).toBeInTheDocument();
  });

  it.each(LANGS)('%s edit profile', async (lang) => {
    const f = FILES[lang];
    await use(lang, theme);
    show('/settings/profile', <EditProfileScreen />);
    expect(await screen.findByRole('heading', { name: f.profile.editProfile })).toBeInTheDocument();
    expect(screen.getByText(f.taste.Treks)).toBeInTheDocument();
    expect(screen.getByText(f.common.saveChanges)).toBeInTheDocument();
  });
});
