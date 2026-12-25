import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { placesApi, type PlaceSummary } from '../../api/places';
import i18n, { loadLanguage } from '../../i18n';
import IntroScreen from '../../screens/onboarding/IntroScreen';
import { useKaachStore } from '../../stores/kaach';
import { useThemeStore, type ThemeName } from '../../stores/theme';
import KaachAlmostThereView from './KaachAlmostThere.view';
import KaachFirstContactView from './KaachFirstContact.view';
import KaachIntroView from './KaachIntro.view';
import KaachPermissionsView from './KaachPermissions.view';
import KaachSplashView from './KaachSplash.view';

async function show(el: ReactElement, lang = 'en', theme: ThemeName = 'kaach') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  const router = createMemoryRouter([{ path: '*', element: el }], { initialEntries: ['/intro'] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

const nested = (root: HTMLElement) =>
  [...root.querySelectorAll('a, button')].filter((el) => el.parentElement?.closest('a, button')).map((el) => el.outerHTML.slice(0, 80));
const mains = (root: HTMLElement) => root.querySelectorAll('.k-main').length;
const sos = (root: HTMLElement) => root.querySelector('a.k-app__sos');

beforeEach(() => useKaachStore.setState({ marathiNames: true, lighterGlass: 'auto' }));
afterEach(() => vi.restoreAllMocks());
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

describe('Kaach Splash', () => {
  it('the whole screen is one button that moves on; Marathi name under the English one; no SOS', async () => {
    const go = vi.fn();
    const { container } = await show(<KaachSplashView v={{ go }} />);
    fireEvent.click(screen.getByRole('button', { name: /Pune Explorer/ }));
    expect(go).toHaveBeenCalled();
    expect(screen.getByText('Tap to begin')).toBeInTheDocument();
    expect(screen.getByText('पुणे एक्सप्लोरर')).toHaveAttribute('lang', 'mr');
    expect(sos(container)).toBeNull();
  });

  it('no Marathi line when the app is in Marathi', async () => {
    await show(<KaachSplashView v={{ go: vi.fn() }} />, 'mr');
    expect(screen.queryByText('पुणे एक्सप्लोरर')).toBeNull();
  });
});

describe('Kaach Intro', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    index: 0,
    trackRef: vi.fn(),
    onSlide: vi.fn(),
    goTo: vi.fn(),
    done: vi.fn(),
    places: [
      { id: 1, name: 'Shaniwar Wada', nameMr: 'शनिवार वाडा', label: 'Heritage', photo: 'wada', href: '/place/1' },
      { id: 9, name: 'Sinhagad Fort', nameMr: null, label: 'Fort', photo: 'fort', href: '/place/9' },
    ],
    langs: [
      { id: 'en', label: 'English', english: 'English', on: true, pick: vi.fn() },
      { id: 'mr', label: 'मराठी', english: 'Marathi', on: false, pick: vi.fn() },
    ],
    ...over,
  });

  it('real places with their kind (no distance), language chips, dots, Get started and Log in; all mark the intro seen', async () => {
    const v = values();
    const { container } = await show(<KaachIntroView v={v} />);
    const wada = screen.getByRole('link', { name: /Shaniwar Wada/ });
    expect(wada).toHaveAttribute('href', '/place/1');
    expect(wada).toHaveTextContent(/^Shaniwar WadaHeritage$/);
    fireEvent.click(screen.getByRole('button', { name: 'मराठी (Marathi)' }));
    expect(v.langs[1].pick).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Plan' }));
    expect(v.goTo).toHaveBeenCalledWith(1);
    expect(screen.getByRole('button', { name: 'Discover' })).toHaveAttribute('aria-current', 'step');
    const start = screen.getByRole('link', { name: 'Get started' });
    expect(start).toHaveAttribute('href', '/permissions');
    fireEvent.click(start);
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Skip' })).toHaveAttribute('href', '/permissions');
    expect(v.done).toHaveBeenCalled();
    expect(mains(container)).toBe(1);
    expect(sos(container)).toHaveAttribute('href', '/sos');
    expect(nested(container)).toEqual([]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Discover Pune');
    await waitFor(() => expect(screen.getByText('शोधा पुणे')).toBeInTheDocument());
  });

  it('without places (offline first run) the first slide shows its text instead', async () => {
    await show(<KaachIntroView v={values({ places: [] })} />);
    expect(screen.queryByRole('link', { name: /Shaniwar Wada/ })).toBeNull();
    expect(screen.getByText(/Forts, temples, food/)).toBeInTheDocument();
  });
});

describe('Intro screen', () => {
  const place = (id: number, name: string, category: string): PlaceSummary => ({ id, name, nameMr: null, category, kind: null } as PlaceSummary);

  it('Kaach asks the catalogue for one Heritage, Temple and Fort place', async () => {
    const list = vi.spyOn(placesApi, 'list').mockImplementation(async (q) => {
      const byCat: Record<string, PlaceSummary> = { Heritage: place(1, 'Shaniwar Wada', 'Heritage'), Temple: place(2, 'Dagdusheth Halwai Ganpati', 'Temple'), Fort: place(3, 'Sinhagad Fort', 'Fort') };
      return { data: [byCat[q.category as string]], meta: { nextCursor: null } } as never;
    });
    await show(<IntroScreen />);
    expect(await screen.findByRole('link', { name: /Sinhagad Fort/ })).toHaveAttribute('href', '/place/3');
    expect(screen.getByRole('link', { name: /Dagdusheth/ })).toBeInTheDocument();
    expect(list.mock.calls.map(([q]) => q)).toEqual(
      expect.arrayContaining([{ category: 'Heritage', limit: 1 }, { category: 'Temple', limit: 1 }, { category: 'Fort', limit: 1 }])
    );
  });

  it('Classic makes no place requests', async () => {
    const list = vi.spyOn(placesApi, 'list');
    await show(<IntroScreen />, 'en', 'classic');
    expect(screen.getAllByText('Shaniwar Wada').length).toBeGreaterThan(0);
    expect(list).not.toHaveBeenCalled();
  });
});

describe('Kaach Permissions', () => {
  it('Allow asks inside the tap; Allowed shows once given; Continue, Not now and Log in', async () => {
    const allow = vi.fn();
    const done = vi.fn();
    const v = {
      perms: [
        { key: 'loc', title: 'Location', why: 'Finds the nearest hospital', isLoc: true, granted: true, allow: vi.fn() },
        { key: 'motion', title: 'Motion', why: 'Lets a hard shake start SOS', isLoc: false, granted: false, allow },
      ],
      ctaLabel: 'Continue',
      done,
    };
    const { container } = await show(<KaachPermissionsView v={v} />);
    expect(screen.getByText('Allowed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Allow: Motion' }));
    expect(allow).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', '/signup');
    expect(screen.getByRole('link', { name: 'Not now' })).toHaveAttribute('href', '/signup');
    fireEvent.click(screen.getByRole('link', { name: 'Log in' }));
    expect(done).toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Turn on safety');
    expect(screen.getByText('सुरक्षा चालू करा')).toBeInTheDocument();
    expect(mains(container)).toBe(1);
    expect(sos(container)).toHaveAttribute('href', '/sos');
  });
});

describe('Kaach Almost there', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    name: 'Asha',
    email: '',
    onName: vi.fn(),
    onEmail: vi.fn(),
    phoneMasked: '+91 •••••• 0210',
    agreeChecked: 'false',
    toggleAgree: vi.fn(),
    agreeTextClick: vi.fn(),
    ctaDisabled: 'true',
    error: '',
    submit: vi.fn(),
    ...over,
  });

  it('name, optional email, the Terms tick box with both links, and Continue waits for the tick', async () => {
    const v = values();
    const { container } = await show(<KaachAlmostThereView v={v} />);
    expect(screen.getByPlaceholderText('Your name')).toHaveValue('Asha');
    expect(screen.getByLabelText('Email (optional)')).toHaveAttribute('type', 'email');
    const box = screen.getByRole('checkbox', { name: /I agree to the Terms and Privacy Policy/ });
    expect(box).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(box);
    expect(v.toggleAgree).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText(/0210 is verified/)).toBeInTheDocument();
    expect(screen.getByText('जवळजवळ झालं')).toBeInTheDocument();
    expect(mains(container)).toBe(1);
    expect(sos(container)).toHaveAttribute('href', '/sos');
  });

  it('ticked: Continue submits; errors show as an alert', async () => {
    const v = values({ agreeChecked: 'true', ctaDisabled: 'false', error: 'Enter your name.' });
    await show(<KaachAlmostThereView v={v} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(v.submit).toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your name.');
  });
});

describe('Kaach First contact', () => {
  const values = (over: Record<string, unknown> = {}) => ({
    rels: [
      { key: 'Parent', label: 'Parent', checked: 'true', pick: vi.fn() },
      { key: 'Friend', label: 'Friend', checked: 'false', pick: vi.fn() },
    ],
    who: '',
    name: '',
    phone: '',
    smsPreview: 'SOS from Asha: needs help now.',
    smsNote: 'Sent in English by SMS',
    pickLabel: 'Pick from my contacts',
    pickContact: vi.fn(),
    onName: vi.fn(),
    onPhone: vi.fn(),
    saveDisabled: 'true',
    error: '',
    save: vi.fn(),
    skip: vi.fn(),
    ...over,
  });

  it('step pill, name, relation radios, +91 number, the SOS text preview, Save and Skip', async () => {
    const v = values();
    const { container } = await show(<KaachFirstContactView v={v} />);
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Who should we alert?');
    expect(screen.getByRole('radio', { name: 'Parent' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: 'Friend' }));
    expect(v.rels[1].pick).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Pick from my contacts' }));
    expect(v.pickContact).toHaveBeenCalled();
    expect(screen.getByLabelText('Their mobile number')).toHaveAttribute('type', 'tel');
    expect(screen.getByText('SOS from Asha: needs help now.')).toHaveAttribute('lang', 'en');
    expect(screen.getByText('What they will get')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save & start exploring' })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(screen.getByRole('link', { name: /Skip for now/ }));
    expect(v.skip).toHaveBeenCalled();
    expect(mains(container)).toBe(1);
    expect(sos(container)).toHaveAttribute('href', '/sos');
    expect(nested(container)).toEqual([]);
  });

  it("the preview label keeps the contact's name as typed", async () => {
    const v = values({ who: 'Aai', name: 'Aai', saveDisabled: 'false' });
    await show(<KaachFirstContactView v={v} />);
    expect(screen.getByText('What Aai will get')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save & start exploring' }));
    expect(v.save).toHaveBeenCalled();
  });
});
