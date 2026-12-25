import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { loadLanguage } from '../../i18n';
import { useKaachStore } from '../../stores/kaach';
import { useThemeStore } from '../../stores/theme';
import KaachNavigationView from './KaachNavigation.view';
import KaachTripView, { type KaachTripValues } from './KaachTrip.view';

async function show(el: ReactElement, lang = 'en') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme('kaach');
  const router = createMemoryRouter([{ path: '*', element: el }], { initialEntries: ['/trip'] });
  return render(<RouterProvider router={router} />);
}

const nested = (root: HTMLElement) =>
  [...root.querySelectorAll('a, button')].filter((el) => el.parentElement?.closest('a, button')).map((el) => el.outerHTML.slice(0, 80));

const base = { loadingText: 'Loading your trip…', showToast: false, toastText: '', overlays: null, photo: 'wada' as const };

function tripValues(over: Partial<KaachTripValues> = {}): KaachTripValues {
  return {
    ...base,
    state: 'trip',
    kicker: 'Stop 2 of 5',
    hasNext: true,
    nextName: 'Lal Mahal',
    nextNameMr: 'लाल महाल',
    nextHref: '/place/8',
    facts: 'Kasba Peth · 200 m · about 3 min walk',
    notes: [{ text: 'Still on your trip?', endDay: true }],
    progressText: '1 of 5 visited',
    xpText: '+40 XP',
    pct: 20,
    directionsHref: '/directions/2?trip=1',
    googleHref: 'https://www.google.com/maps/dir/?api=1',
    imHereText: "I'm here · mark visited +30 XP",
    visitNext: vi.fn(),
    skipNext: vi.fn(),
    liveOn: true,
    shareBusy: false,
    liveText: 'Aai can see your trip',
    toggleShare: vi.fn(),
    contacts: [{ name: 'Aai', status: 'Sent', failed: false }],
    someFailed: false,
    sendYourself: vi.fn(),
    sendLabel: 'Send the link yourself',
    todayLabel: 'Today · 2 places',
    stops: [
      { key: 1, name: 'Shaniwar Wada', sub: 'Visited', done: true, skipped: false, next: false },
      { key: 2, name: 'Lal Mahal', sub: 'Next', done: false, skipped: false, next: true },
    ],
    dayLink: null,
    busy: false,
    finishDay: vi.fn(),
    endDay: vi.fn(),
    ...over,
  };
}

beforeEach(() => useKaachStore.setState({ marathiNames: true }));
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

describe('Kaach Trip', () => {
  it('next stop over its photo, one white Directions, I\'m here, live sharing and End day', async () => {
    const v = tripValues();
    const { container } = await show(<KaachTripView v={v} />);
    expect(container.querySelector('.scr-kaach-Trip')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Lal Mahal' })).toBeInTheDocument();
    expect(screen.getByText('लाल महाल')).toHaveAttribute('lang', 'mr');
    expect(container.querySelectorAll('.k-btn.k-main')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Directions/ })).toHaveAttribute('href', '/directions/2?trip=1');
    fireEvent.click(screen.getByRole('button', { name: /I'm here/ }));
    expect(v.visitNext).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(v.skipNext).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Live trip/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(v.toggleShare).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Send the link yourself' }));
    expect(v.sendYourself).toHaveBeenCalled();
    const ends = screen.getAllByRole('button', { name: 'End day' });
    ends.forEach((b) => fireEvent.click(b));
    expect(v.endDay).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('link', { name: 'Emergency SOS' })).toHaveAttribute('href', '/sos');
    expect(nested(container)).toEqual([]);
  });

  it('all stops done: Finish day is the main button', async () => {
    const v = tripValues({ hasNext: false, kicker: 'All done', allDoneText: 'You visited 5 of 5 places.' });
    const { container } = await show(<KaachTripView v={v} />);
    fireEvent.click(screen.getByRole('button', { name: 'Finish day' }));
    expect(v.finishDay).toHaveBeenCalled();
    expect(container.querySelectorAll('.k-btn.k-main')).toHaveLength(1);
  });

  it('day done: XP, rank, the day\'s stamps and one way on', async () => {
    const leave = vi.fn();
    const { container } = await show(
      <KaachTripView
        v={{
          ...base,
          state: 'done',
          statsLine: '2 places visited, 1.2 km between places, 3 hr out exploring',
          xpEarned: 70,
          rankLine: 'Wanderer, 140 XP to Fort lover',
          stamps: [
            { key: 1, name: 'शनिवार वाडा', mr: true, date: '23 Dec' },
            { key: 2, name: 'Lal Mahal', mr: false, date: '23 Dec' },
          ],
          following: null,
          leave,
          seeAll: true,
        }}
      />
    );
    expect(container.querySelector('.scr-kaach-DayDone')).not.toBeNull();
    expect(screen.getByRole('heading', { name: "That's the day!" })).toBeInTheDocument();
    expect(screen.getByText('+70 XP')).toBeInTheDocument();
    expect(screen.getByText('Wanderer, 140 XP to Fort lover')).toBeInTheDocument();
    expect(container.querySelectorAll('.k-stamp')).toHaveLength(2);
    expect(screen.getByText('शनिवार वाडा')).toHaveAttribute('lang', 'mr');
    expect(container.querySelectorAll('.k-btn.k-main')).toHaveLength(1);
    fireEvent.click(screen.getByRole('link', { name: 'Back to plan' }));
    expect(leave).toHaveBeenCalled();
  });
});

describe('Kaach Directions', () => {
  it('turn card, destination card with End, modes and the Google link', async () => {
    const pick = vi.fn();
    const v = {
      mapNode: <div />,
      arrow: ['M12 19V5'],
      nextDist: '80 m',
      instruction: 'Turn left onto Shivaji Road',
      hasThen: true,
      thenText: 'Then right in 120 m',
      recenter: vi.fn(),
      destName: 'Lal Mahal',
      destPhoto: 'lal',
      kFacts: ['3 min', '200 m'],
      meta: '',
      endHref: '/trip',
      endLabel: 'Back to trip',
      modes: [
        { key: 'walk', label: 'Walk', pressed: 'true', pick: vi.fn() },
        { key: 'auto', label: 'Auto', pressed: 'false', pick },
      ],
      infoText: 'KEM Hospital 1 km from here',
      kLive: false,
      googleHref: 'https://www.google.com/maps/dir/?api=1',
    };
    const { container } = await show(<KaachNavigationView v={v} />);
    expect(screen.getByRole('status')).toHaveTextContent('80 mTurn left onto Shivaji Road');
    expect(screen.getByText('3 min · 200 m')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to trip' })).toHaveAttribute('href', '/trip');
    fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
    expect(pick).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Re-centre map' }));
    expect(v.recenter).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Emergency SOS' })).toHaveAttribute('href', '/sos');
    expect(nested(container)).toEqual([]);
  });
});

describe('Kaach Trip, weak signal (K4)', () => {
  it('weak-signal banner at the top and Help on the map first', async () => {
    const { container } = await show(
      <KaachTripView v={tripValues({ notes: [{ text: 'Weak signal there. Check help nearby before you go.', weak: true }], helpFirst: { sub: 'Hospital 12 km' } })} />,
    );
    const banner = container.querySelector('.k-weak');
    expect(banner).toHaveTextContent('Weak signal there');
    // Above the stop name, as in the reference
    expect(banner!.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('link', { name: /Help on the map first/ })).toHaveAttribute('href', '/map?layer=help');
    expect(screen.getByText('Hospital 12 km')).toBeInTheDocument();
  });
});
