import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from '../App';
import { resetApiForTests } from '../lib/api';
import { toggled } from '../lib/roles';
import type { Permission, Role, RolesReply, TeamMember, TeamReply } from '../lib/types';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const SUPPORT: Permission[] = ['dashboards.view', 'users.view', 'users.reveal', 'places.edit'];
const ADMIN: Permission[] = [...SUPPORT, 'users.suspend', 'users.export', 'places.manage', 'jobs.run'];
const OWNER: Permission[] = [...ADMIN, 'users.delete', 'admins.manage'];
const requires: RolesReply['requires'] = { 'users.reveal': 'users.view', 'users.suspend': 'users.view', 'users.export': 'users.view', 'places.manage': 'places.edit', 'jobs.run': 'dashboards.view' };

const member = (id: number, name: string, role: Role, over: Partial<TeamMember> = {}): TeamMember => ({
  id, name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, role, status: 'active', twoStep: true, inviteExpiresAt: null,
  createdAt: '2026-10-03T06:00:00Z', lastSeenAt: '2026-12-20T06:00:00Z', ...over,
});

let team: TeamReply;
let roles: RolesReply;
let perms: Partial<Record<Role, Permission[]>>;
let sent: { method: string; path: string; body: unknown }[];

function server(role: Role, answers: Record<string, () => Response> = {}) {
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    const path = String(url).replace('/api/v1/admin', '');
    if (path === '/auth/refresh') {
      return json(200, { data: { admin: { id: 1, name: 'Sourav Suman', email: 's@example.com', role, permissions: perms[role] }, accessToken: 'tok', sessionExpiresAt: '2026-12-22T00:00:00Z' } });
    }
    if (init?.method === 'POST' || init?.method === 'PATCH') {
      sent.push({ method: init.method, path, body: JSON.parse(String(init.body)) });
      return answers[path]?.() ?? json(200, { data: {} });
    }
    if (answers[path]) return answers[path]();
    if (path === '/admins') return json(200, { data: team });
    if (path === '/roles') return json(200, { data: roles });
    if (path.startsWith('/audit?')) return json(200, { data: { items: [], nextCursor: null, admins: team.items.map((a) => ({ ...a, disabledAt: null })) } });
    return json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
  });
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>
  );
const press = (el: HTMLElement) => act(async () => void fireEvent.click(el));
const rowOf = (name: string) => screen.getByText(name, { selector: '.who b' }).closest('tr')!;

beforeEach(() => {
  resetApiForTests();
  vi.mocked(fetch).mockReset();
  sent = [];
  perms = { SUPPORT, ADMIN, OWNER, VIEWER: ['dashboards.view'] };
  team = {
    emailOn: true,
    items: [
      member(1, 'Sourav Suman', 'OWNER'),
      member(2, 'Aman Kumar', 'ADMIN'),
      member(3, 'Sanika Darekar', 'SUPPORT', { status: 'invited', twoStep: false, inviteExpiresAt: '2026-12-28T06:00:00Z', lastSeenAt: null }),
      member(4, 'Dev Raval', 'VIEWER', { status: 'disabled' }),
    ],
  };
  roles = {
    ownerOnly: ['users.delete', 'admins.manage'],
    requires,
    roles: [
      { role: 'OWNER', permissions: OWNER, edited: null },
      { role: 'ADMIN', permissions: ADMIN, edited: null },
      { role: 'SUPPORT', permissions: SUPPORT, edited: null },
      { role: 'VIEWER', permissions: ['dashboards.view'], edited: null },
    ],
  };
});

describe('admins', () => {
  it('shows the team and the roles to the Owner, with no actions on the Owner', async () => {
    server('OWNER');
    renderAt('/audit');
    await screen.findByText('Aman Kumar', { selector: '.who b' });
    expect(within(rowOf('Sourav Suman')).queryByRole('button')).toBeNull();
    expect(within(rowOf('Sanika Darekar')).getByText('Invited')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Support' })).toHaveAttribute('href', '/audit/roles/support');
    const never = screen.getByText(/See live locations, emergency contacts/).closest('tr')!;
    expect(within(never).queryByText('Yes')).toBeNull();

    await press(within(rowOf('Sanika Darekar')).getByRole('button', { name: 'Actions for Sanika Darekar' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Change role', 'Send the invite again', 'Disable']);
  });

  it('shows everyone else only names and roles, and refuses the dialogs and the editor', async () => {
    server('ADMIN');
    renderAt('/audit/invite');
    expect(await screen.findByText('Only the Owner can invite admins or change roles.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('aman@example.com')).toBeNull();
    expect(vi.mocked(fetch).mock.calls.some(([u]) => /\/(admins|roles)$/.test(String(u)))).toBe(false);
  });

  it('emails an invite', async () => {
    server('OWNER', { '/admins': () => json(201, { data: { id: 9, emailed: true, expiresAt: '2026-12-28T06:00:00Z' } }) });
    vi.mocked(fetch).mockImplementation(wrapGet(team));
    renderAt('/audit/invite');
    const dialog = await screen.findByRole('dialog', { name: 'Invite an admin' });
    const go = await within(dialog).findByRole('button', { name: 'Send invite' });
    expect(go).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Riya Kulkarni' } });
    fireEvent.change(within(dialog).getByLabelText('Email'), { target: { value: ' riya@example.com ' } });
    fireEvent.click(within(dialog).getByRole('radio', { name: /^Viewer/ }));
    await press(go);
    expect(sent).toEqual([{ method: 'POST', path: '/admins', body: { email: 'riya@example.com', name: 'Riya Kulkarni', role: 'VIEWER' } }]);
    expect(await screen.findByText('Invite sent to riya@example.com.')).toBeInTheDocument();
  });

  it('shows the link once when email is off', async () => {
    team.emailOn = false;
    server('OWNER', { '/admins/2/setup-link': () => json(200, { data: { id: 2, emailed: false, expiresAt: '2026-12-22T06:00:00Z', link: 'https://admin.example.com/setup#secret-token' } }) });
    renderAt('/audit/admins/2/link');
    const dialog = await screen.findByRole('dialog', { name: 'Reset Aman Kumar’s sign-in?' });
    expect(within(dialog).getByText(/signed out everywhere/)).toBeInTheDocument();
    await press(within(dialog).getByRole('button', { name: 'Reset and make a link' }));
    const shown = await screen.findByRole('dialog', { name: 'Send this link to Aman Kumar' });
    expect(within(shown).getByLabelText('Setup link')).toHaveValue('https://admin.example.com/setup#secret-token');
    expect(within(shown).queryByRole('button', { name: 'Cancel' })).toBeNull();
    await press(within(shown).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.body.innerHTML).not.toContain('secret-token');
  });

  it('changes a role, disables and enables', async () => {
    server('OWNER');
    const { unmount } = renderAt('/audit/admins/2/role');
    let dialog = await screen.findByRole('dialog', { name: 'Change Aman Kumar’s role' });
    expect(within(dialog).getByRole('button', { name: 'Change role' })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('radio', { name: /^Support/ }));
    await press(within(dialog).getByRole('button', { name: 'Change role' }));
    unmount();

    const second = renderAt('/audit/admins/2/disable');
    dialog = await screen.findByRole('dialog', { name: 'Disable Aman Kumar?' });
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Left the team' } });
    await press(within(dialog).getByRole('button', { name: 'Disable' }));
    second.unmount();

    renderAt('/audit/admins/4/enable');
    dialog = await screen.findByRole('dialog', { name: 'Enable Dev Raval again?' });
    await press(within(dialog).getByRole('button', { name: 'Enable' }));
    expect(sent).toEqual([
      { method: 'PATCH', path: '/admins/2', body: { role: 'SUPPORT' } },
      { method: 'POST', path: '/admins/2/disable', body: { reason: 'Left the team' } },
      { method: 'POST', path: '/admins/4/enable', body: {} },
    ]);
  });

  it('opens no dialog for the Owner account', async () => {
    server('OWNER');
    renderAt('/audit/admins/1/disable');
    await screen.findByText('Sourav Suman', { selector: '.who b' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('role editor', () => {
  it('keeps pairs together, locks Owner-only rows and saves the list', async () => {
    server('OWNER');
    renderAt('/audit/roles/support');
    const sw = (name: string) => screen.getByRole('switch', { name });
    await screen.findByRole('switch', { name: 'Run jobs again' });
    expect(screen.getByRole('button', { name: 'Save role' })).toBeDisabled();
    expect(sw('Delete accounts')).toBeDisabled();
    expect(sw('See live locations, emergency contacts or medical details')).toBeDisabled();

    // Profiles off takes "Reveal" with it
    fireEvent.click(sw('Search users and open profiles'));
    expect(sw('Reveal email or phone')).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(sw('Run jobs again'));
    expect(screen.getByText('3 changes')).toBeInTheDocument();
    await press(screen.getByRole('button', { name: 'Save role' }));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ method: 'PATCH', path: '/roles/support' });
    expect((sent[0].body as { permissions: string[] }).permissions.sort()).toEqual(['dashboards.view', 'jobs.run', 'places.edit']);
  });

  it('sends an unknown role, and the Owner role, back to the audit page', async () => {
    server('OWNER');
    renderAt('/audit/roles/owner');
    expect(await screen.findByText('What each role can do')).toBeInTheDocument();
  });

  it('turns on what a permission needs', () => {
    expect(toggled([], 'users.export', true, requires).sort()).toEqual(['users.export', 'users.view']);
    expect(toggled(['users.view', 'users.export', 'places.edit'], 'users.view', false, requires)).toEqual(['places.edit']);
  });
});

it('picks up new permissions when the server refuses something mid-session', async () => {
  server('SUPPORT', {
    '/users/42': () => {
      perms.SUPPORT = ['dashboards.view'];
      return json(403, { error: { code: 'ADMIN_FORBIDDEN', message: 'Your role cannot do this' } });
    },
  });
  renderAt('/users/42');
  expect(await screen.findByText(/Your role can’t open this page/)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Users' })).toBeNull();
});

/** The invite test answers POST /admins and GET /admins differently. */
function wrapGet(reply: TeamReply) {
  const base = vi.mocked(fetch).getMockImplementation()!;
  return async (url: RequestInfo | URL, init?: RequestInit) => (String(url).endsWith('/admins') && init?.method !== 'POST' ? json(200, { data: reply }) : base(url, init));
}
