import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { loadLanguage } from '../../i18n';
import { useKaachStore } from '../../stores/kaach';
import { useThemeStore } from '../../stores/theme';
import KaachMapView from './KaachMap.view';
import KaachPlaceView from './KaachPlace.view';
import KaachSpotView from './KaachSpot.view';

async function show(el: ReactElement, lang = 'en') {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  useThemeStore.getState().setTheme('kaach');
  const router = createMemoryRouter([{ path: '*', element: el }], { initialEntries: ['/x'] });
  return render(<RouterProvider router={router} />);
}

const nested = (root: HTMLElement) =>
  [...root.querySelectorAll('a, button')].filter((el) => el.parentElement?.closest('a, button')).map((el) => el.outerHTML.slice(0, 80));

function mapValues(over: Record<string, unknown> = {}) {
  return {
    mapNode: <div data-testid="map" />,
    q: '',
    onQuery: vi.fn(),
    onSearch: vi.fn(),
    sheetHelp: false,
    sheetRoute: false,
    pickPlaces: vi.fn(),
    pickRoute: vi.fn(),
    showHelp: vi.fn(),
    placesCount: '1 place',
    noPlaces: false,
    placeRows: [{ key: 7, name: 'Sinhagad Fort', href: '/place/7', meta: 'Fort · 2.4 km', photo: 'fort' }],
    helpRows: [
      { key: 'h1', name: 'KEM Hospital', meta: '1.1 km', medical: true, callHref: 'tel:02066037300', callLabel: 'Call KEM Hospital', isCall: true },
      { key: 'p1', name: 'Faraskhana Police', meta: '0.8 km', medical: false, callHref: '/directions?to=p1', callLabel: 'Directions to Faraskhana Police', isCall: false },
    ],
    helpLoading: false,
    helpError: false,
    ...over,
  };
}

beforeEach(() => useKaachStore.setState({ marathiNames: true }));
afterAll(() => {
  useThemeStore.getState().setTheme('classic');
  return i18n.changeLanguage('en');
});

describe('Kaach Map', () => {
  it('lists places that open the place page, and switches layers', async () => {
    const v = mapValues();
    const { container } = await show(<KaachMapView v={v} />);
    expect(container.querySelector('.scr-kaach-Map')).not.toBeNull();
    expect(screen.getByRole('link', { name: /Sinhagad Fort/ })).toHaveAttribute('href', '/place/7');
    fireEvent.click(screen.getByRole('button', { name: 'Help nearby' }));
    expect(v.showHelp).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'My route' }));
    expect(v.pickRoute).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Emergency SOS' })).toHaveAttribute('href', '/sos');
    expect(nested(container)).toEqual([]);
  });

  it('help sheet: call tiles, directions and the same tel:112 link', async () => {
    const { container } = await show(<KaachMapView v={mapValues({ sheetHelp: true })} />);
    expect(screen.getByRole('link', { name: 'Call KEM Hospital' })).toHaveAttribute('href', 'tel:02066037300');
    expect(screen.getByRole('link', { name: 'Directions to Faraskhana Police' })).toHaveAttribute('href', '/directions?to=p1');
    const call = screen.getByRole('link', { name: /112/ });
    expect(call).toHaveAttribute('href', 'tel:112');
    expect(call).toHaveClass('k-sos');
    expect(nested(container)).toEqual([]);
  });
});

function placeValues(over: Record<string, unknown> = {}) {
  return {
    name: 'Sinhagad Fort',
    nameMr: 'सिंहगड',
    placeId: 7,
    kaachPhoto: 'fort',
    kickerText: 'Fort, Sahyadri',
    hours: '5 AM–6 PM',
    fee: 'Free',
    visit: '3 hr',
    description: 'A hill fort.',
    questCount: 2,
    foodCount: 0,
    helpHref: '/map?layer=help',
    hospitalLine: 'Hospital · 4 km',
    directionsHref: '/directions?to=7',
    addToPlan: vi.fn(),
    ctaLabel: 'Add to plan',
    back: vi.fn(),
    toggleSave: vi.fn(),
    saveLabel: 'Save',
    savePressed: false,
    notVisited: true,
    markVisited: vi.fn(),
    visitTitle: 'Been here?',
    visitText: 'Mark as visited',
    nearbySections: [],
    googleSections: [],
    showToast: false,
    ...over,
  };
}

describe('Kaach Place', () => {
  it('kind photo that the tapped thumbnail grows into, Marathi name, one white main button', async () => {
    const { container } = await show(<KaachPlaceView v={placeValues()} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Sinhagad Fort' })).toBeInTheDocument();
    expect(screen.getByText('सिंहगड')).toHaveAttribute('lang', 'mr');
    const photo = container.querySelector<HTMLElement>('.k-place__photo')!;
    expect(photo.getAttribute('style')).toContain('/kaach/photos/02-sinhagad.webp');
    expect(photo.style.getPropertyValue('view-transition-name')).toBe('k-place-7');
    expect(container.querySelectorAll('.k-btn.k-main')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Directions/ })).toHaveAttribute('href', '/directions?to=7');
    expect(screen.getByRole('link', { name: /Hospital · 4 km/ })).toHaveAttribute('href', '/map?layer=help');
    expect(nested(container)).toEqual([]);
  });

  it('in Marathi: Marathi name as the title, English underneath, never twice', async () => {
    await show(<KaachPlaceView v={placeValues()} />, 'mr');
    expect(screen.getByRole('heading', { level: 1, name: 'सिंहगड' })).toBeInTheDocument();
    expect(screen.getByText('Sinhagad Fort')).toHaveAttribute('lang', 'en');
  });

  it('in Marathi without a Marathi name: the name once', async () => {
    const { container } = await show(<KaachPlaceView v={placeValues({ nameMr: '' })} />, 'mr');
    expect(screen.getByRole('heading', { level: 1, name: 'Sinhagad Fort' })).toBeInTheDocument();
    expect(container.querySelector('.k-mr')).toBeNull();
  });
});

describe('Kaach Spot', () => {
  it('shows a side quest with its own Google links and one main button', async () => {
    const spot = { name: 'Vetal Tekdi', type: 'Viewpoint', address: 'Kothrud', hours: [], mapsUri: 'https://maps.google.com/?cid=1', xp: 20 };
    const v = { loading: false, message: '', hero: '', heroCredit: '', heroFailed: vi.fn(), toastText: '', spot, rating: '4.5', status: '', closed: false, visitedOn: '', visitPending: false, markVisited: vi.fn(), directions: '/directions?spot=x', back: vi.fn(), showToast: false };
    const { container } = await show(<KaachSpotView v={v as unknown as Parameters<typeof KaachSpotView>[0]['v']} />);
    expect(container.querySelector('.scr-kaach-Spot')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Vetal Tekdi' })).toBeInTheDocument();
    expect(container.querySelectorAll('.k-btn.k-main')).toHaveLength(1);
    fireEvent.click(container.querySelector('.k-btn.k-main')!);
    expect(v.markVisited).toHaveBeenCalled();
    expect(nested(container)).toEqual([]);
  });
});
