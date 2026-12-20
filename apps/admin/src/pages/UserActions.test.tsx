import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from '../App';
import { resetApiForTests } from '../lib/api';
import type { Permission, Role, UserDetail, UserRow } from '../lib/types';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const SUPPORT: Permission[] = ['dashboards.view', 'users.view', 'users.reveal', 'places.edit'];
const ADMIN: Permission[] = [...SUPPORT, 'users.suspend', 'users.export', 'places.manage', 'jobs.run'];
const PERMS: Partial<Record<Role, Permission[]>> = { SUPPORT, ADMIN, OWNER: [...ADMIN, 'users.delete', 'admins.manage'] };

const row: UserRow = {
  id: 42, name: 'Riya Kulkarni', email: 'r***@example.com', phone: '+91 98••• ••412', signIn: ['email', 'phone'], language: 'mr', theme: 'classic',
  xp: 120, level: 2, createdAt: '2026-10-03T06:00:00Z', lastActiveAt: '2026-12-15T06:00:00Z', status: 'active',
};
const detail: UserDetail = {
  ...row, levelName: 'Explorer', suspension: null, recentTrips: [],
  activity: { planDays: 1, plannedStops: 3, savedPlaces: 2, stamps: 4, spotVisits: 0, trips: 1, sosAlerts: 0, tripShares: 0, emergencyContactCount: 2, activeSessions: 2 },
};

let sent: { path: string; body: Record<string, unknown> }[];
let user: UserDetail;

/** A small fake of the API: reads answer with `user`, changes are recorded in `sent`. */
function server(role: Role, answers: Record<string, () => Response> = {}) {
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    const path = String(url).replace('/api/v1/admin', '');
    if (path === '/auth/refresh') {
      return json(200, { data: { admin: { id: 1, name: 'Sourav Suman', email: 's@example.com', role, permissions: PERMS[role] }, accessToken: 'tok', sessionExpiresAt: '2026-12-16T00:00:00Z' } });
    }
    if (init?.method === 'POST') {
      sent.push({ path, body: JSON.parse(String(init.body)) });
      return answers[path]?.() ?? json(200, { data: {} });
    }
    if (path.startsWith('/users?')) return json(200, { data: { items: [{ ...row, status: user.status }], total: 1, nextCursor: null } });
    if (path.startsWith('/users/')) return json(200, { data: user });
    return json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
  });
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>
  );
const click = (name: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole('button', { name })));
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  resetApiForTests();
  vi.mocked(fetch).mockReset();
  sent = [];
  user = { ...detail };
});
afterEach(() => vi.useRealTimers());

describe('user actions', () => {
  it('reveals a phone number only after the box is ticked, and hides it after 60 seconds', async () => {
    server('SUPPORT', { '/users/42/reveal': () => json(200, { data: { field: 'phone', value: '+919876543412', seconds: 60 } }) });
    renderAt('/users/42');
    fireEvent.click(await screen.findByRole('link', { name: 'Reveal phone' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reveal Riya’s phone number?' });
    const go = within(dialog).getByRole('button', { name: 'Reveal for 60 s' });
    expect(go).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('checkbox'));
    type(/Ticket or note/, '#182');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => void fireEvent.click(go));
    expect(await screen.findByText('+919876543412')).toBeInTheDocument();
    expect(sent).toEqual([{ path: '/users/42/reveal', body: { field: 'phone', reason: 'Support ticket: #182' } }]);
    await act(async () => void vi.advanceTimersByTime(61_000));
    expect(screen.queryByText('+919876543412')).toBeNull();
    expect(screen.getByText(row.phone!)).toBeInTheDocument();
  });

  it('says when the hourly reveal limit is reached', async () => {
    server('SUPPORT', { '/users/42/reveal': () => json(429, { error: { code: 'RATE_LIMITED', message: 'Too many attempts' } }) });
    renderAt('/users/42/reveal/email');
    fireEvent.click(await screen.findByRole('checkbox'));
    await click('Reveal for 60 s');
    expect(await screen.findByRole('alert')).toHaveTextContent('10 contact details an hour');
  });

  it('shows each role only what it can do', async () => {
    server('SUPPORT');
    const view = renderAt('/users/42');
    await screen.findByRole('link', { name: 'Reveal email' });
    for (const name of ['Suspend', 'Reset password', 'Delete account', 'Sign out all sessions']) expect(screen.queryByRole('link', { name })).toBeNull();
    view.unmount();

    // Typing a dialog's address does not open it either
    renderAt('/users/42/delete');
    await screen.findByRole('link', { name: 'Reveal email' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('lists the actions in the row menu, with delete for the Owner only', async () => {
    server('ADMIN');
    const view = renderAt('/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for Riya Kulkarni' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual([
      'View profile', 'Reveal email', 'Reveal phone', 'Send password reset', 'Sign out all sessions', 'Suspend account',
    ]);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    view.unmount();

    resetApiForTests();
    server('OWNER');
    renderAt('/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for Riya Kulkarni' }));
    expect(screen.getByRole('menuitem', { name: 'Delete account' })).toHaveAttribute('href', '/users/42/delete');
  });

  it('suspends with a reason and a length, and is plain about SOS', async () => {
    server('ADMIN', { '/users/42/suspend': () => json(200, { data: { suspendedUntil: null, emailed: false } }) });
    renderAt('/users/42/suspend');
    const dialog = await screen.findByRole('dialog', { name: 'Suspend Riya Kulkarni?' });
    expect(dialog).toHaveTextContent('it dials 112');
    expect(dialog).toHaveTextContent('automatic texts from our server stop');
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'Other' } });
    await click('Until restored');
    expect(screen.getByRole('button', { name: 'Suspend until restored' })).toBeDisabled();
    type(/^Note/, 'Fake sign-ups');
    type(/Message to the user/, '  Please write to us ');
    await click('Suspend until restored');
    expect(sent[0]).toEqual({ path: '/users/42/suspend', body: { reason: 'Fake sign-ups', duration: 'until_restored', message: 'Please write to us' } });
    expect(await screen.findByText(/The email could not be sent/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('offers Restore instead of Suspend for a suspended account', async () => {
    user = { ...detail, status: 'suspended', suspension: { since: '2026-12-14T06:00:00Z', until: null, reason: 'Spam' } };
    server('ADMIN');
    renderAt('/users/42');
    expect(await screen.findByRole('link', { name: 'Restore' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Suspend' })).toBeNull();
    expect(screen.getByText('When an admin restores it')).toBeInTheDocument();
  });

  it('deletes only after the user ID is typed', async () => {
    server('OWNER');
    renderAt('/users/42/delete');
    await screen.findByRole('dialog');
    const go = () => screen.getByRole('button', { name: 'Delete permanently' });
    type(/Type the user ID/, '4');
    expect(go()).toBeDisabled();
    type(/Type the user ID/, '42');
    await click('Delete permanently');
    expect(sent[0]).toEqual({ path: '/users/42/delete', body: { reason: 'User asked to delete the account', confirmId: 42 } });
    expect(await screen.findByText('Account #42 deleted')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument();
  });

  it('exports the filter on screen and keeps it afterwards', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    server('ADMIN', { '/users/export': () => new Response('Name\r\n', { headers: { 'X-Row-Count': '1', 'Content-Disposition': 'attachment; filename="users.csv"' } }) });
    renderAt('/users/export?language=mr&status=suspended');
    await screen.findByRole('dialog', { name: 'Export users as CSV' });
    await screen.findByRole('button', { name: 'Export 1 row' }); // the count loads after the dialog opens
    await click('Export 1 row');
    expect(sent[0]).toEqual({ path: '/users/export', body: { reason: 'Growth report', language: 'mr', status: 'suspended' } });
    expect(save).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Exported 1 account')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suspended' })).toHaveAttribute('aria-pressed', 'true');
    save.mockRestore();
  });
});
