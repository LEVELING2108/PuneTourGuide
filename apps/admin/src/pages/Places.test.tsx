import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from '../App';
import { resetApiForTests } from '../lib/api';
import type { Permission, PlaceDetail, PlacesPage, ReportGroup, Role } from '../lib/types';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const SUPPORT: Permission[] = ['dashboards.view', 'users.view', 'users.reveal', 'places.edit'];
const ADMIN: Permission[] = [...SUPPORT, 'users.suspend', 'users.export', 'places.manage', 'jobs.run'];
const PERMS: Partial<Record<Role, Permission[]>> = { SUPPORT, ADMIN, VIEWER: ['dashboards.view'] };

const lal: PlaceDetail = {
  id: 7, name: 'Lal Mahal', nameMr: 'लाल महाल', category: 'Heritage', kind: 'Wada', area: 'Kasba Peth',
  description: 'Rebuilt home of Shivaji Maharaj’s childhood.', descriptionMr: null, hours: '9:00 AM - 6:00 PM', opensAt: 540, closesAt: 1080,
  entryFee: '₹5', free: false, visitMinutes: 30, accessible: false, weakSignal: false, pin: [18.5186, 73.8567],
  status: 'published', curated: true, xp: 30, googleLinked: true, hospital: { name: 'KEM Hospital', km: 1.1 },
  usage: { checkIns7d: 4, checkIns: 96, saves: 12, planStops: 3 }, createdAt: '2026-10-03T06:00:00Z', updatedAt: '2026-12-01T06:00:00Z', editedAt: null,
  history: [{ id: 3, at: '2026-12-02T06:00:00Z', action: 'place.edit', admin: 'Aman Kumar', changes: { changed: 'closesAt', closesAt: '5:30 PM → 6:00 PM' } }],
  reports: [],
};

const hoursReports: ReportGroup = {
  placeId: 7, place: 'Lal Mahal', placeStatus: 'published', kind: 'hours', count: 2, people: 2, lastAt: '2026-12-18T06:00:00Z',
  reports: [
    { id: 41, userId: 1234, note: 'Closes at 5:30 PM on weekdays', createdAt: '2026-12-18T06:00:00Z' },
    { id: 40, userId: 88, note: null, createdAt: '2026-12-17T06:00:00Z' },
  ],
};

const page: PlacesPage = {
  items: [
    { id: 7, name: 'Lal Mahal', nameMr: 'लाल महाल', category: 'Heritage', kind: 'Wada', area: 'Kasba Peth', status: 'published', curated: true, hours: '9:00 AM - 6:00 PM', opensAt: 540, closesAt: 1080, checkIns7d: 4, updatedAt: lal.updatedAt, editedAt: null, openReports: 2 },
    { id: 9, name: 'Bedekar Misal', nameMr: null, category: 'Food', kind: 'Food lane', area: 'Narayan Peth', status: 'hidden', curated: true, hours: null, opensAt: null, closesAt: null, checkIns7d: 0, updatedAt: lal.updatedAt, editedAt: '2026-12-10T06:00:00Z', openReports: 0 },
  ],
  total: 2,
  nextCursor: null,
  totals: { published: 51, drafts: 0, hidden: 1, sideQuests: 1940, missingMarathi: 6, openReports: 2 },
};

let sent: { method: string; path: string; body: Record<string, unknown> }[];
let place: PlaceDetail;
let groups: ReportGroup[];

function server(role: Role, answers: Record<string, () => Response> = {}) {
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    const path = String(url).replace('/api/v1/admin', '');
    if (path === '/auth/refresh') {
      return json(200, { data: { admin: { id: 1, name: 'Sourav Suman', email: 's@example.com', role, permissions: PERMS[role] }, accessToken: 'tok', sessionExpiresAt: '2026-12-19T00:00:00Z' } });
    }
    if (init?.method === 'POST' || init?.method === 'PATCH') {
      sent.push({ method: init.method, path, body: JSON.parse(String(init.body)) });
      return answers[path]?.() ?? json(200, { data: { id: 7 } });
    }
    if (path.startsWith('/places?')) return json(200, { data: page });
    if (path === '/places/reports') return json(200, { data: { groups } });
    if (path.startsWith('/places/')) return json(200, { data: place });
    return json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
  });
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>
  );
const field = (label: RegExp) => screen.getByLabelText(label);
const type = (label: RegExp, value: string) => fireEvent.change(field(label), { target: { value } });

beforeEach(() => {
  resetApiForTests();
  vi.mocked(fetch).mockReset();
  sent = [];
  place = structuredClone(lal);
  groups = [];
});

describe('places', () => {
  it('lists places with their status in words, and only shows Add place to roles that can add', async () => {
    server('SUPPORT');
    renderAt('/places');
    expect(await screen.findByRole('link', { name: 'Lal Mahal' })).toBeInTheDocument();
    const row = screen.getByRole('link', { name: 'Bedekar Misal' }).closest('tr')!;
    expect(within(row).getByText('Hidden')).toBeInTheDocument();
    expect(within(row).getByText('Missing')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Places & data' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add place' })).toBeNull();
  });

  it('is not in the menu for a Viewer', async () => {
    server('VIEWER');
    renderAt('/places');
    expect(await screen.findByText(/Your role can’t open this page/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Places & data' })).toBeNull();
  });

  it('saves only what changed, with when the place was loaded', async () => {
    server('SUPPORT');
    renderAt('/places/7');
    await screen.findByDisplayValue('Lal Mahal');
    const save = screen.getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();

    type(/^Entry fee/, '₹10');
    type(/^Closes/, '18:30');
    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument();
    expect(screen.getByText('₹5 → ₹10')).toBeInTheDocument();
    expect(screen.getByText('6:00 PM → 6:30 PM')).toBeInTheDocument();

    await act(async () => void fireEvent.click(save));
    expect(sent).toEqual([{ method: 'PATCH', path: '/places/7', body: { expectedUpdatedAt: lal.updatedAt, closesAt: 1110, entryFee: '₹10' } }]);
    // A Support role can edit but not hide
    expect(screen.queryByRole('link', { name: 'Hide place' })).toBeNull();
  });

  it('fills both coordinates when a pair is pasted, and refuses a pin far from Pune', async () => {
    server('SUPPORT');
    renderAt('/places/7');
    await screen.findByDisplayValue('Lal Mahal');
    type(/^Latitude/, '18.51901, 73.85702');
    expect(field(/^Latitude/)).toHaveValue('18.51901');
    expect(field(/^Longitude/)).toHaveValue('73.85702');

    type(/^Latitude/, '28.61');
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Save changes' })));
    expect(await screen.findByText(/Put the pin in or near Pune/)).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('says when someone else saved first', async () => {
    server('SUPPORT', { '/places/7': () => json(409, { error: { code: 'PLACE_CHANGED', message: 'Someone else saved this place after you opened it. Reload to see their changes.' } }) });
    renderAt('/places/7');
    await screen.findByDisplayValue('Lal Mahal');
    type(/^Entry fee/, '₹10');
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Save changes' })));
    expect(await screen.findByText(/Someone else saved this place/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload the place' })).toBeInTheDocument();
  });

  it('hides a place with an optional note, after saying who keeps it', async () => {
    server('ADMIN');
    renderAt('/places/7');
    fireEvent.click(await screen.findByRole('link', { name: 'Hide place' }));
    const dialog = await screen.findByRole('dialog', { name: 'Hide Lal Mahal?' });
    expect(within(dialog).getByText(/12 saved, 3 in plans, 96 check-ins/)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Closed for repairs' } });
    await act(async () => void fireEvent.click(within(dialog).getByRole('button', { name: 'Hide place' })));
    expect(sent).toEqual([{ method: 'POST', path: '/places/7/hide', body: { note: 'Closed for repairs' } }]);
  });

  it('adds a place as a draft', async () => {
    server('ADMIN', { '/places': () => json(201, { data: { id: 60, status: 'draft' } }) });
    renderAt('/places/new');
    await screen.findByLabelText(/^Name in English/);
    type(/^Name in English/, 'Vishrambaug Wada');
    type(/^Area/, 'Sadashiv Peth');
    type(/^Short description/, 'Peshwa-era mansion with carved balconies.');
    type(/^Latitude/, '18.5106, 73.8521');
    type(/^Entry fee/, '₹15');
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Save draft' })));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      method: 'POST',
      path: '/places',
      body: { name: 'Vishrambaug Wada', area: 'Sadashiv Peth', pin: [18.5106, 73.8521], opensAt: 540, closesAt: 1080, entryFee: '₹15', nameMr: null, category: 'Heritage' },
    });
  });

  it('lists open user reports by place and problem, with reporters as user ids only', async () => {
    groups = [hoursReports];
    server('SUPPORT');
    renderAt('/places');
    const card = (await screen.findByText('Lal Mahal: wrong hours, 2 people')).closest('li')!;
    expect(within(card).getByText(/Closes at 5:30 PM on weekdays/)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Fix' })).toHaveAttribute('href', '/places/7');
    expect(within(card).getByRole('link', { name: 'Dismiss' })).toHaveAttribute('href', '/places/7/reports/hours/dismiss');
    expect(within(screen.getByRole('link', { name: 'Lal Mahal' }).closest('tr')!).getByText('2 open')).toBeInTheDocument();
  });

  it('marks reports fixed with thanks, but not while changes are unsaved', async () => {
    place.reports = [hoursReports];
    server('SUPPORT', { '/places/7/reports/hours/fix': () => json(200, { data: { reports: 2, people: 2, xpEach: 5 } }) });
    renderAt('/places/7');
    expect(await screen.findByText(/^User #1234,/)).toBeInTheDocument();
    expect(screen.getByText('What people reported').closest('section')!.textContent).not.toMatch(/@|email|phone/i);

    type(/^Closes/, '17:30');
    fireEvent.click(screen.getByRole('link', { name: 'Mark fixed' }));
    let dialog = await screen.findByRole('dialog', { name: 'Mark “wrong hours” as fixed?' });
    expect(within(dialog).getByText(/Save them first/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Mark fixed' })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    fireEvent.click(screen.getByRole('link', { name: 'Mark fixed' }));
    dialog = await screen.findByRole('dialog', { name: 'Mark “wrong hours” as fixed?' });
    expect(within(dialog).getByRole('checkbox', { name: /Thank them \(\+5 XP each\)/ })).toBeChecked();
    await act(async () => void fireEvent.click(within(dialog).getByRole('button', { name: 'Mark fixed' })));
    expect(sent).toEqual([{ method: 'POST', path: '/places/7/reports/hours/fix', body: { thank: true } }]);
  });

  it('dismisses reports with a reason from the list', async () => {
    place.reports = [hoursReports];
    server('SUPPORT');
    renderAt('/places/7/reports/hours/dismiss');
    const dialog = await screen.findByRole('dialog', { name: 'Dismiss “wrong hours”?' });
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Checked with the office' } });
    await act(async () => void fireEvent.click(within(dialog).getByRole('button', { name: 'Dismiss' })));
    expect(sent).toEqual([{ method: 'POST', path: '/places/7/reports/hours/dismiss', body: { note: 'Checked with the office' } }]);
  });
});
