import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { loadLanguage } from '../../i18n';
import { privacy, terms } from '../../content/legal';
import { useKaachStore } from '../../stores/kaach';
import { useThemeStore } from '../../stores/theme';
import KaachDeleteAccountView, { type KaachDeleteValues } from './KaachDeleteAccount.view';
import KaachEditProfileView from './KaachEditProfile.view';
import KaachLanguageView from './KaachLanguage.view';
import KaachLegalView from './KaachLegal.view';
import KaachSignOutView from './KaachSignOut.view';
import KaachThemeView from './KaachTheme.view';

async function show(el: ReactElement, lang = 'en') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme('kaach');
  const router = createMemoryRouter([{ path: '*', element: el }], { initialEntries: ['/settings'] });
  return render(<RouterProvider router={router} />);
}

const nested = (root: HTMLElement) =>
  [...root.querySelectorAll('a, button')].filter((el) => el.parentElement?.closest('a, button')).map((el) => el.outerHTML.slice(0, 80));
const mains = (root: HTMLElement) => root.querySelectorAll('.k-main').length;

beforeEach(() => useKaachStore.setState({ marathiNames: true, lighterGlass: 'auto' }));
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

describe('Kaach Edit profile', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    name: 'Asha Patil',
    email: '',
    phone: '90000 00210',
    onName: vi.fn(),
    onEmail: vi.fn(),
    tastes: [
      { key: 'Heritage', label: 'Heritage', selected: true, pick: vi.fn() },
      { key: 'Food', label: 'Food', selected: false, pick: vi.fn() },
    ],
    photoOpen: false,
    avatarUrl: null,
    avatarText: 'AP',
    openPhoto: vi.fn(),
    closePhoto: vi.fn(),
    takePhoto: vi.fn(),
    pickGallery: vi.fn(),
    removePhoto: vi.fn(),
    fileInputs: null,
    status: '',
    statusOk: false,
    saving: false,
    saveLabel: 'Save changes',
    save: vi.fn(),
    ...over,
  });

  it('fields, tastes as pressed chips, Change photo and one white Save', async () => {
    const v = values();
    const { container } = await show(<KaachEditProfileView v={v} />);
    expect(screen.getByLabelText('Full name')).toHaveValue('Asha Patil');
    expect(screen.getByLabelText('Email')).toHaveAttribute('placeholder', 'you@example.com');
    expect(screen.getByLabelText(/verified by SMS/)).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Heritage' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Food' }));
    expect(v.tastes[1].pick).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Change photo/ }));
    expect(v.openPhoto).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(v.save).toHaveBeenCalled();
    expect(mains(container)).toBe(1);
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/profile');
    expect(nested(container)).toEqual([]);
  });

  it('photo sheet: camera and gallery; Remove only with a photo', async () => {
    const v = values({ photoOpen: true });
    await show(<KaachEditProfileView v={v} />);
    fireEvent.click(screen.getByRole('button', { name: 'Take a photo' }));
    expect(v.takePhoto).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Remove photo' })).toBeNull();
  });

  it('shows the error in a status line', async () => {
    await show(<KaachEditProfileView v={values({ status: 'Enter your name' })} />);
    expect(screen.getByRole('status')).toHaveTextContent('Enter your name');
  });
});

describe('Kaach Language', () => {
  it('radios for the main languages, preview, both switches and more languages', async () => {
    const pick = vi.fn();
    const toggleAuto = vi.fn();
    const toggleMore = vi.fn();
    const v = {
      langs: [
        { key: 'en', native: 'English', english: 'Default', checked: 'true', pick: vi.fn() },
        { key: 'mr', native: 'मराठी', english: 'Marathi · Beta', checked: 'false', pick },
      ],
      allLangs: [
        { key: 'ta', label: 'Tamil', on: false, disabled: false, pick: vi.fn() },
        { key: 'brx', label: 'Bodo', on: false, disabled: true },
      ],
      moreNote: 'Coming soon',
      draftNote: '',
      expanded: true,
      moreLabel: 'Show fewer',
      toggleMore,
      preview: 'Where to today?',
      chosen: 'English',
      autoOn: false,
      toggleAuto,
    };
    const { container } = await show(<KaachLanguageView v={v} />);
    expect(screen.getByRole('radio', { name: /English/ })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: /मराठी/ }));
    expect(pick).toHaveBeenCalled();
    expect(screen.getByText('Where to today?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: /Match the state/ }));
    expect(toggleAuto).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('switch', { name: 'Show Marathi names' }));
    expect(useKaachStore.getState().marathiNames).toBe(false);
    expect(screen.getByRole('button', { name: 'Bodo' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Show fewer' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Use English' })).toHaveAttribute('href', '/profile');
    expect(mains(container)).toBe(1);
    expect(nested(container)).toEqual([]);
  });
});

describe('Kaach Theme', () => {
  const values = (choice: string) => ({
    choice,
    chosen: choice === 'kaach' ? 'Kaach' : 'Deccan',
    pickClassic: vi.fn(),
    pickDeccan: vi.fn(),
    pickKaach: vi.fn(),
    applyHref: '/',
    apply: vi.fn((e: Event) => e.preventDefault()),
  });

  it('three cards as radios, Lighter glass only for Kaach, and Use', async () => {
    const v = values('kaach');
    const { container } = await show(<KaachThemeView v={v} />);
    expect(screen.getByRole('radio', { name: /Kaach/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByText('Beta')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Deccan/ }));
    expect(v.pickDeccan).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'On' }));
    expect(useKaachStore.getState().lighterGlass).toBe('on');
    fireEvent.click(screen.getByRole('link', { name: 'Use Kaach theme' }));
    expect(v.apply).toHaveBeenCalled();
    expect(mains(container)).toBe(1);
  });

  it('no Lighter glass when another theme is chosen', async () => {
    await show(<KaachThemeView v={values('deccan')} />);
    expect(screen.queryByText('Lighter glass')).toBeNull();
  });
});

describe('Kaach Sign out', () => {
  it('card with Sign out, Cancel, delete link and the SOS note; SOS stays', async () => {
    const signOut = vi.fn((e: Event) => e.preventDefault());
    const { container } = await show(<KaachSignOutView v={{ signOut }} />);
    expect(screen.getByRole('dialog', { name: /Sign out/ })).toBeInTheDocument();
    expect(screen.getByText(/SOS still works without an account/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Sign out' }));
    expect(signOut).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('link', { name: 'Delete my account' })).toHaveAttribute('href', '/settings/delete-account');
    expect(container.querySelector('a.k-app__sos')).toHaveAttribute('href', '/sos');
    expect(mains(container)).toBe(1);
  });
});

describe('Kaach Delete account', () => {
  const values = (over: Partial<KaachDeleteValues> = {}): KaachDeleteValues => ({
    who: 'Asha Patil',
    typed: '',
    onTyped: vi.fn(),
    armed: false,
    busy: false,
    error: '',
    remove: vi.fn(),
    ...over,
  });

  it('lists what goes, keeps the SOS note, and the red button waits for DELETE', async () => {
    const v = values();
    const { container } = await show(<KaachDeleteAccountView v={v} />);
    expect(screen.getByText(/your emergency contacts and medical info/)).toBeInTheDocument();
    expect(screen.getByText(/it still calls 112/)).toBeInTheDocument();
    const del = screen.getByRole('button', { name: 'Delete my account' });
    expect(del).toHaveAttribute('aria-disabled', 'true');
    expect(del).toHaveClass('k-sos');
    fireEvent.change(screen.getByLabelText(/DELETE/), { target: { value: 'DELETE' } });
    expect(v.onTyped).toHaveBeenCalledWith('DELETE');
    expect(screen.getByRole('link', { name: 'Keep my account' })).toHaveAttribute('href', '/settings');
    expect(mains(container)).toBe(0);
  });

  it('armed: the button is enabled and an error shows as an alert', async () => {
    await show(<KaachDeleteAccountView v={values({ armed: true, error: 'Network down' })} />);
    expect(screen.getByRole('button', { name: 'Delete my account' })).toHaveAttribute('aria-disabled', 'false');
    expect(screen.getByRole('alert')).toHaveTextContent('Network down');
  });
});

describe('Kaach Terms and Privacy', () => {
  it('switch between the two documents with links; full text shown', async () => {
    const d = terms();
    await show(<KaachLegalView doc="terms" d={d} updated="10 December 2026" />);
    expect(screen.getByRole('heading', { level: 1, name: d.title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(d.sections.length);
    expect(screen.getByText('Last updated 10 December 2026')).toBeInTheDocument();
  });

  it('privacy marks its own tab', async () => {
    await show(<KaachLegalView doc="privacy" d={privacy()} updated="10 December 2026" />);
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('aria-current', 'page');
  });
});
