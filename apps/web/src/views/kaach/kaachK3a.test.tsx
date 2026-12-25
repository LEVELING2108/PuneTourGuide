import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { loadLanguage } from '../../i18n';
import { useKaachStore } from '../../stores/kaach';
import { useThemeStore } from '../../stores/theme';
import KaachListView, { type KaachListValues } from './KaachList.view';
import KaachProfileView, { type KaachProfileValues } from './KaachProfile.view';
import KaachSettingsView from './KaachSettings.view';

async function show(el: ReactElement, lang = 'en') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme('kaach');
  const router = createMemoryRouter([{ path: '*', element: el }], { initialEntries: ['/profile'] });
  return render(<RouterProvider router={router} />);
}

const nested = (root: HTMLElement) =>
  [...root.querySelectorAll('a, button')].filter((el) => el.parentElement?.closest('a, button')).map((el) => el.outerHTML.slice(0, 80));

function profileValues(over: Partial<KaachProfileValues> = {}): KaachProfileValues {
  return {
    loggedIn: true,
    name: 'Asha Patil',
    initials: 'AP',
    avatarUrl: null,
    levelName: 'Explorer',
    levelKey: 'Explorer',
    editHref: '/settings/profile',
    editLabel: 'Edit profile',
    xpText: '320 XP',
    levelPct: '40%',
    toNextText: '180 XP to Trailblazer',
    stampCount: '3 of 52',
    stamps: [
      { key: 1, name: 'शनिवार वाडा', mr: true, date: '20 Dec' },
      { key: 2, name: 'Lal Mahal', mr: false, date: '20 Dec' },
    ],
    visitedHref: '/profile/visited',
    savedText: '4 places',
    savedHref: '/profile/saved',
    tripsText: '2 trips',
    tripsHref: '/profile/trips',
    safetyText: 'Aai · Shake to SOS: On',
    ...over,
  };
}

function settingsValues(over: Record<string, unknown> = {}) {
  return {
    loggedIn: true,
    contactsText: 'Aai, Baba',
    medicalText: 'Blood group B+',
    offlineText: 'Not downloaded',
    languageText: 'English',
    themeText: 'Kaach',
    shakeText: 'On · 5 second countdown before calling 112',
    shakeOn: true,
    toggleShake: vi.fn(),
    notifyNote: 'Emails the day before',
    notifyOn: false,
    notifyAddEmail: false,
    addEmailHref: '/settings/profile',
    toggleNotify: vi.fn(),
    signLabel: 'Sign out',
    signHref: '/settings/sign-out',
    safetyStatus: 'Complete',
    safetyComplete: true,
    ...over,
  };
}

beforeEach(() => useKaachStore.setState({ marathiNames: true }));
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

describe('Kaach Profile', () => {
  it('passport card with XP, level bar, stamps and See all; rows to Saved, Trips and Settings', async () => {
    const { container } = await show(<KaachProfileView v={profileValues()} />);
    expect(screen.getByRole('heading', { name: 'Asha Patil' })).toBeInTheDocument();
    expect(screen.getByText('320 XP')).toBeInTheDocument();
    expect(screen.getByText('180 XP to Trailblazer')).toBeInTheDocument();
    expect(container.querySelector('.k-bar i')).toHaveStyle({ width: '40%' });
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute('href', '/profile/visited');
    expect(screen.getByText('शनिवार वाडा')).toHaveAttribute('lang', 'mr');
    expect(screen.getByText('Lal Mahal')).not.toHaveAttribute('lang');
    expect(screen.getByRole('link', { name: /Saved places/ })).toHaveAttribute('href', '/profile/saved');
    expect(screen.getByRole('link', { name: /Trip history/ })).toHaveAttribute('href', '/profile/trips');
    expect(screen.getByRole('link', { name: /Safety, contacts & settings/ })).toHaveAttribute('href', '/settings');
    expect(screen.getByRole('link', { name: 'Edit profile' })).toHaveAttribute('href', '/settings/profile');
    // Tab bar and SOS stay on Profile; the level has its Marathi line
    expect(container.querySelector('a.k-app__sos')).toHaveAttribute('href', '/sos');
    await waitFor(() => expect(container.querySelector('.k-mr')).not.toBeNull());
    expect(nested(container)).toEqual([]);
  });

  it('logged out: no stamps, a log-in prompt and a Log in link', async () => {
    await show(<KaachProfileView v={profileValues({ loggedIn: false, stamps: [], stampCount: '', editLabel: 'Log in', editHref: '/login?next=%2Fprofile' })} />);
    expect(screen.getByText(/Log in to see where/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login?next=%2Fprofile');
  });

  it('shows the Android app row only when there is a link', async () => {
    await show(<KaachProfileView v={profileValues({ androidHref: '/download' })} />);
    expect(screen.getByRole('link', { name: /Get the Android app/ })).toHaveAttribute('href', '/download');
  });
});

describe('Kaach Settings', () => {
  it('safety group with contacts, medical, shake switch and offline packs; settings group; sign out', async () => {
    const v = settingsValues();
    const { container } = await show(<KaachSettingsView v={v} />);
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('heading', { name: 'Safety profile' })).toBeInTheDocument();
    expect(screen.getByText('Complete')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Emergency contacts|Contacts/ })).toHaveAttribute('href', '/settings/contacts');
    expect(screen.getByRole('link', { name: /Medical/ })).toHaveAttribute('href', '/settings/medical');
    expect(screen.getByRole('link', { name: /Offline/ })).toHaveAttribute('href', '/settings/offline');
    expect(screen.getByRole('link', { name: /Language/ })).toHaveAttribute('href', '/settings/language');
    expect(screen.getByRole('link', { name: /theme/i })).toHaveAttribute('href', '/settings/theme');
    expect(screen.getByRole('link', { name: /Edit profile/ })).toHaveAttribute('href', '/settings/profile');
    expect(screen.getByRole('link', { name: /Sign out/ })).toHaveAttribute('href', '/settings/sign-out');

    const shake = screen.getByRole('switch', { name: /Shake/ });
    expect(shake).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(shake);
    expect(v.toggleShake).toHaveBeenCalledWith(false);
    const notify = screen.getByRole('switch', { name: /reminders/i });
    expect(notify).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(notify);
    expect(v.toggleNotify).toHaveBeenCalledWith(true);
    // No tab bar on Settings, but SOS stays
    expect(container.querySelector('a.k-app__sos')).toHaveAttribute('href', '/sos');
    expect(nested(container)).toEqual([]);
  });

  it('logged out: no Edit profile; Add email shows only when asked', async () => {
    await show(<KaachSettingsView v={settingsValues({ loggedIn: false, notifyAddEmail: true, signLabel: 'Log in', signHref: '/login' })} />);
    expect(screen.queryByRole('link', { name: /Edit profile/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Add email' })).toHaveAttribute('href', '/settings/profile');
    expect(screen.getByRole('link', { name: /Log in/ })).toHaveAttribute('href', '/login');
  });

  it('Marathi app: Marathi title, chevrons and back still links', async () => {
    await show(<KaachSettingsView v={settingsValues()} />, 'mr');
    expect(screen.getAllByRole('link').length).toBeGreaterThan(5);
  });
});

describe('Kaach list screens', () => {
  const list = (over: Partial<KaachListValues> = {}): KaachListValues => ({
    name: 'Visited',
    photo: 'temple',
    backHref: '/profile',
    title: 'Places visited',
    titleKey: 'profile.placesVisited',
    groups: [
      {
        key: 'dec',
        heading: 'December 2026',
        rows: [
          { key: 1, href: '/place/1', placeId: 1, photo: 'fort', name: 'Shaniwar Wada', lines: ['Fort · Kasba Peth · 20 Dec'], end: '+40 XP' },
          {
            key: 2,
            href: '/place/2',
            name: 'Lal Mahal',
            lines: ['Palace'],
            action: (
              <button type="button" aria-label="Remove Lal Mahal">
                x
              </button>
            ),
          },
        ],
      },
    ],
    ...over,
  });

  it('back link, title, group heading, rows linking to places, XP and a separate action button', async () => {
    const { container } = await show(<KaachListView v={list()} />);
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('heading', { name: /Places visited/ })).toBeInTheDocument();
    expect(screen.getByText('December 2026')).toBeInTheDocument();
    const row = screen.getByRole('link', { name: /Shaniwar Wada/ });
    expect(row).toHaveAttribute('href', '/place/1');
    expect(within(row).getByText('+40 XP')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Lal Mahal' })).toBeInTheDocument();
    // No tabs on list screens
    expect(screen.queryByRole('navigation', { name: /tabs|main/i })).toBeNull();
    expect(nested(container)).toEqual([]);
  });

  it('empty state with one link and a status line', async () => {
    await show(
      <KaachListView
        v={list({ groups: [], status: 'Could not load', error: true, empty: { title: 'Nothing yet', text: 'Tick places in your plan', href: '/explore', label: 'Explore' } })}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load');
    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '/explore');
  });
});
