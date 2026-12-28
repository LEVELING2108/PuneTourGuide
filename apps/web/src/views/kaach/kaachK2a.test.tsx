import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Stop } from '../../api/itinerary';
import { ConfirmSheet } from '../../components/Confirm';
import { ArrivalSheet } from '../../components/TripArrival';
import i18n, { loadLanguage } from '../../i18n';
import { useKaachStore } from '../../stores/kaach';
import { useThemeStore } from '../../stores/theme';
import KaachPlanView from './KaachPlan.view';
import { sentence } from './text';

async function show(el: ReactElement, lang = 'en', theme: 'kaach' | 'classic' = 'kaach') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme(theme);
  const router = createMemoryRouter([{ path: '*', element: el }], { initialEntries: ['/plan'] });
  return render(<RouterProvider router={router} />);
}

const nested = (root: HTMLElement) =>
  [...root.querySelectorAll('a, button')].filter((el) => el.parentElement?.closest('a, button')).map((el) => el.outerHTML.slice(0, 80));

const stop = (over: Record<string, unknown> = {}) => ({
  key: 1,
  placeId: 7,
  name: 'Shaniwar Wada',
  href: '/place/7',
  photo: 'wada',
  time: '9:00 AM',
  stopText: 'Stop 1',
  kLine: 'Done · +10 XP',
  done: true,
  next: false,
  pressed: 'true',
  tickLabel: 'Mark Shaniwar Wada not visited',
  toggle: vi.fn(),
  moveAria: 'Move Shaniwar Wada to Day 2',
  move: vi.fn(),
  ...over,
});

function planValues(over: Record<string, unknown> = {}) {
  return {
    stops: [
      stop(),
      stop({ key: 2, placeId: 8, name: 'Lal Mahal', href: '/place/8', photo: 'lal', time: '10:45 AM', stopText: 'Stop 2', kLine: 'KEM Hospital · 1 km', done: false, next: true, pressed: 'false', tickLabel: 'Mark Lal Mahal visited', moveAria: 'Move Lal Mahal to Day 2' }),
    ],
    loading: false,
    empty: false,
    dayNo: 1,
    dayTitle: 'Day 1 · Saturday',
    twoDays: true,
    day1Label: 'Day 1 · Sat',
    day2Label: 'Day 2 · Sun',
    day1Pressed: 'true',
    day2Pressed: 'false',
    pickDay1: vi.fn(),
    pickDay2: vi.fn(),
    earned: 10,
    xpTodayText: '+10 XP today',
    optimise: vi.fn(),
    optLabel: 'Optimise',
    optBusy: 'false',
    toggleShare: vi.fn(),
    sharing: 'false',
    shareText: 'Off',
    showStart: true,
    startDay: vi.fn(),
    startLabel: 'Start Day 1',
    startMeta: '2 stops',
    startBusy: 'false',
    showToast: false,
    ...over,
  };
}

beforeEach(() => useKaachStore.setState({ marathiNames: true }));
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

describe('Kaach Plan', () => {
  it('stops with a photo, time and stop number; the next one marked; one white main button', async () => {
    const v = planValues();
    const { container } = await show(<KaachPlanView v={v} />);
    expect(container.querySelector('.scr-kaach-Plan')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Day 1 · Saturday' })).toBeInTheDocument();
    expect(await screen.findByText('दिवस 1')).toHaveAttribute('lang', 'mr');
    expect(screen.getByRole('link', { name: /Lal Mahal/ })).toHaveAttribute('href', '/place/8');
    expect(container.querySelectorAll('.k-plan__stop--next')).toHaveLength(1);
    expect(container.querySelector('.k-plan__stop--next')?.textContent).toContain('Lal Mahal');
    // One glass panel for the day, not one per stop; Start is pinned and the sharing line stays in the page
    expect(container.querySelectorAll('.k-day.k-glass')).toHaveLength(1);
    expect(container.querySelectorAll('.k-day .k-glass')).toHaveLength(0);
    expect(container.querySelector('.k-app__body .k-plan__start')).toBeNull();
    expect(container.querySelector('.k-app__body [role="status"]')).not.toBeNull();
    expect(screen.getByText('+10 XP today')).toBeInTheDocument();
    expect(container.querySelectorAll('.k-btn.k-main')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Mark Lal Mahal visited' }));
    expect((v.stops[1] as { toggle: () => void }).toggle).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Move Shaniwar Wada to Day 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Day 2 · Sun' }));
    expect(v.pickDay2).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Share live trip/ }));
    expect(v.toggleShare).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Start Day 1/ }));
    expect(v.startDay).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Emergency SOS' })).toHaveAttribute('href', '/sos');
    expect(nested(container)).toEqual([]);
  });

  it('empty day: points to Explore, no stop actions', async () => {
    const { container } = await show(
      <KaachPlanView v={planValues({ stops: [], empty: true, showStart: false, earned: 0, emptyTitle: 'Nothing planned', emptyText: 'Add places' })} />
    );
    expect(screen.getByRole('link', { name: /Open Explore/ })).toHaveAttribute('href', '/explore');
    expect(screen.queryByRole('button', { name: /Share live trip/ })).toBeNull();
    expect(container.querySelector('.k-pill')).toBeNull();
  });
});

describe('Kaach sheets', () => {
  it('confirm: frosted sheet with an icon, one white button and Cancel', async () => {
    const onAnswer = vi.fn();
    await show(<ConfirmSheet title="Share your live trip?" detail="They get a link." confirm="Share live trip" icon="share" onAnswer={onAnswer} />);
    const dialog = screen.getByRole('dialog', { name: 'Share your live trip?' });
    expect(dialog).toHaveClass('k-frost');
    expect(dialog.querySelectorAll('.k-btn.k-main')).toHaveLength(1);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Share live trip' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onAnswer).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'Share live trip' }));
    expect(onAnswer).toHaveBeenCalledWith(true);
  });

  it('confirm keeps the Classic sheet under Classic', async () => {
    await show(<ConfirmSheet title="End day?" confirm="End day" onAnswer={vi.fn()} />, 'en', 'classic');
    expect(screen.getByRole('dialog', { name: 'End day?' })).not.toHaveClass('k-frost');
  });

  it('arrival: photo card, green yes, Not now and Escape both mean later', async () => {
    const onVisit = vi.fn();
    const onLater = vi.fn();
    const s = { id: 2, time: '10:45 AM', order: 2, done: false, place: { id: 8, name: 'Lal Mahal', kind: 'Heritage', category: 'Heritage', xp: 10 } } as unknown as Stop;
    const { container } = await show(<ArrivalSheet stop={s} onVisit={onVisit} onLater={onLater} />);
    expect(screen.getByRole('dialog', { name: "You've arrived at Lal Mahal" })).toBeInTheDocument();
    expect(container.querySelector('.k-thumb')?.getAttribute('style')).toContain('/kaach/photos/');
    fireEvent.click(screen.getByRole('button', { name: 'Mark visited' }));
    expect(onVisit).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onLater).toHaveBeenCalledTimes(2);
  });
});

describe('sentence', () => {
  it('keeps XP in capitals', () => {
    expect(sentence('XP TODAY')).toBe('XP today');
    expect(sentence('STOP')).toBe('Stop');
  });
});

describe('Kaach Plan, nothing planned (K4)', () => {
  it('state card with Load route link and one white Open Explore', async () => {
    const loadFirstRoute = vi.fn();
    const { container } = await show(
      <KaachPlanView
        v={planValues({ stops: [], empty: true, showStart: false, earned: 0, twoDays: false, emptyTitle: 'Nothing planned yet', emptyText: 'Add places from Explore, or load a curated route.', firstRoute: 'Load “Old Pune peth walk”', loadFirstRoute })}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Nothing planned yet' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load “Old Pune peth walk”' }));
    expect(loadFirstRoute).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Open Explore' })).toHaveAttribute('href', '/explore');
    expect(container.querySelectorAll('.k-main').length).toBe(1);
  });
});
