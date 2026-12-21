import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { AppRoutes } from '../App';
import { resetApiForTests } from '../lib/api';
import { resetInboxForTests } from '../lib/inbox';
import type { InboxReply, Permission, Role, SearchReply } from '../lib/types';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const OWNER: Permission[] = ['dashboards.view', 'users.view', 'users.reveal', 'users.suspend', 'users.export', 'places.edit', 'places.manage', 'jobs.run', 'users.delete', 'admins.manage'];
const PERMS: Record<Role, Permission[]> = { OWNER, ADMIN: OWNER.slice(0, 8), SUPPORT: ['dashboards.view', 'users.view', 'users.reveal', 'places.edit'], VIEWER: ['dashboards.view'] };

const now = new Date().toISOString();
const inbox = (): InboxReply => ({
  days: 7,
  seenAt: null,
  unread: { all: 3, safety: 1, system: 1, data: 1 },
  items: [
    { id: 'sos:7:open', group: 'safety', type: 'sos', user: 'Riya K.', contactsTexted: 2, startedAt: now, markedSafeAt: null, minutesToSafe: null, at: now, ongoing: false, unread: true, link: '/safety/sos/7' },
    { id: 'job:3', group: 'system', type: 'job', job: 'help-refresh', status: 'FAILED', note: 'Overpass said 429', at: now, ongoing: false, unread: true, link: '/system/jobs/3' },
    { id: 'report:5:hours:2', group: 'data', type: 'report', placeId: 5, place: 'Shaniwar Wada', kind: 'hours', count: 2, people: 2, at: now, ongoing: false, unread: true, link: '/places/5' },
    { id: 'marathi', group: 'data', type: 'marathi', count: 6, at: null, ongoing: true, unread: false, link: '/places' },
  ],
});

const found = (q: string): SearchReply => ({
  q,
  contact: q.includes('@') ? 'email' : null,
  users: q.includes('@') ? [] : [{ id: 48213, name: 'Riya Kulkarni', email: 'r***@gmail.com', phone: null, createdAt: '2026-11-03T06:00:00Z' }],
  places: [{ id: 5, name: 'Shaniwar Wada', nameMr: 'शनिवार वाडा', area: 'Kasba Peth', status: 'published' }],
  audit: [{ id: 91, at: now, action: 'user.view', targetType: 'user', targetId: '48213', admin: 'Sourav Suman' }],
});

let sent: { method: string; path: string }[];
let searches: string[];

function server(role: Role, reply = inbox) {
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    const path = String(url).replace('/api/v1/admin', '');
    if (path === '/auth/refresh') {
      return json(200, { data: { admin: { id: 1, name: 'Sourav Suman', email: 's@example.com', role, permissions: PERMS[role] }, accessToken: 'tok', sessionExpiresAt: '2026-12-22T00:00:00Z' } });
    }
    if (init?.method === 'POST') {
      sent.push({ method: 'POST', path });
      return json(200, { data: { seenAt: new Date().toISOString() } });
    }
    if (path === '/notifications') return json(200, { data: reply() });
    if (path.startsWith('/search?')) {
      searches.push(path);
      return json(200, { data: found(new URLSearchParams(path.split('?')[1]).get('q') ?? '') });
    }
    return json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
  });
}

function Where() {
  const l = useLocation();
  return <output data-testid="where">{l.pathname + l.search}</output>;
}
const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
      <Where />
    </MemoryRouter>
  );
const where = () => screen.getByTestId('where').textContent;
const press = (el: HTMLElement) => act(async () => void fireEvent.click(el));
const key = (k: string, opts: KeyboardEventInit = {}, el: Element | Document = document) => act(async () => void fireEvent.keyDown(el, { key: k, ...opts }));

beforeEach(() => {
  resetApiForTests();
  resetInboxForTests();
  vi.mocked(fetch).mockReset();
  sent = [];
  searches = [];
});

describe('the bell', () => {
  it('shows what is new, in words, with counts in the menu', async () => {
    server('OWNER');
    renderAt('/audit');
    const bell = await screen.findByRole('button', { name: 'Notifications, 3 new' });
    const nav = screen.getByRole('navigation', { name: 'Admin' });
    expect(within(nav).getByRole('link', { name: /Safety & SOS\s*1 new/ }).querySelector('.count.sos-c')).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /System\s*1 new/ })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /Places & data\s*1 new/ })).toBeTruthy();

    await press(bell);
    const panel = screen.getByRole('dialog', { name: 'Notifications' });
    expect(within(panel).getByText('SOS sent by Riya K.')).toBeTruthy();
    expect(within(panel).getByText('Not marked safe yet, 2 contacts texted')).toBeTruthy();
    expect(within(panel).getByText('Job failed: help-refresh')).toBeTruthy();
    expect(within(panel).getByText('New report: Shaniwar Wada')).toBeTruthy();
    expect(within(panel).getByText('Wrong hours, 2 people')).toBeTruthy();
    expect(within(panel).getByText('Now')).toBeTruthy();

    // Tabs
    await press(within(panel).getByRole('button', { name: 'System (1)' }));
    expect(within(panel).queryByText('SOS sent by Riya K.')).toBeNull();
    expect(within(panel).getByText('Job failed: help-refresh')).toBeTruthy();

    // A row opens its page and closes the panel
    await press(within(panel).getByRole('link', { name: 'Job failed: help-refresh' }));
    expect(where()).toBe('/system/jobs/3');
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull();
  });

  it('"Mark all read" clears the dot and tells the server', async () => {
    let read = false;
    server('OWNER', () => {
      const r = inbox();
      if (!read) return r;
      return { ...r, unread: { all: 0, safety: 0, system: 0, data: 0 }, items: r.items.map((i) => ({ ...i, unread: false })) };
    });
    renderAt('/audit');
    await press(await screen.findByRole('button', { name: 'Notifications, 3 new' }));
    read = true;
    await press(screen.getByRole('button', { name: 'Mark all read' }));
    expect(sent).toEqual([{ method: 'POST', path: '/notifications/seen' }]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications' })).toBeTruthy());
    expect(document.querySelector('.ping')).toBeNull();
    expect(document.querySelector('.nav-i .count')).toBeNull();
  });

  it('closes with Esc and gives focus back to the bell', async () => {
    server('OWNER');
    renderAt('/audit');
    const bell = await screen.findByRole('button', { name: 'Notifications, 3 new' });
    await press(bell);
    await key('Escape');
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull();
    expect(document.activeElement).toBe(bell);
  });
});

describe('search', () => {
  const box = () => screen.getByRole('combobox', { name: 'Search users, places and the audit log' }) as HTMLInputElement;
  const type = (text: string) => act(async () => void fireEvent.change(box(), { target: { value: text } }));

  it('opens with /, finds users, places and audit entries, and opens one with the keys', async () => {
    server('OWNER');
    renderAt('/audit');
    await screen.findByRole('button', { name: /^Search/ });
    await key('/');
    expect(document.activeElement).toBe(box());
    // Before typing: places to go
    expect(screen.getByRole('option', { name: /Invite an admin/ })).toBeTruthy();

    await type('riya');
    await screen.findByRole('option', { name: /Riya Kulkarni/ });
    expect(searches).toEqual(['/search?q=riya']);
    const list = screen.getByRole('listbox', { name: 'Results' });
    expect(within(list).getByRole('group', { name: 'Users' })).toBeTruthy();
    expect(within(list).getByRole('group', { name: 'Places' })).toBeTruthy();
    expect(within(list).getByRole('group', { name: 'Audit log' })).toBeTruthy();
    expect(screen.getByRole('option', { name: /Opened a profile \(user 48213\)/ })).toBeTruthy();
    expect(screen.getByRole('option', { name: /Open the users list filtered by “riya”/ })).toBeTruthy();
    expect(document.querySelector('.cmdk-r mark')?.textContent).toBe('Riya');

    await key('ArrowDown', {}, box());
    expect(screen.getByRole('option', { name: /Shaniwar Wada/ }).getAttribute('aria-selected')).toBe('true');
    await key('Enter', {}, box());
    expect(where()).toBe('/places/5');
    expect(screen.queryByRole('dialog', { name: 'Search' })).toBeNull();
  });

  it('sends the audit actions whose words match', async () => {
    server('OWNER');
    renderAt('/audit');
    await screen.findByRole('button', { name: /^Search/ });
    await key('k', { ctrlKey: true });
    await type('suspend');
    await waitFor(() => expect(searches.length).toBe(1));
    expect(searches[0]).toBe('/search?q=suspend&actions=user.suspend');
  });

  it('does not look up an email as you type; it offers the Users page, which logs it', async () => {
    server('OWNER');
    renderAt('/audit');
    await screen.findByRole('button', { name: /^Search/ });
    await press(screen.getByRole('button', { name: /^Search/ }));
    await type('riya@example.com');
    const row = await screen.findByRole('option', { name: /Find the user with this email/ });
    expect(row.textContent).toContain('written to the audit log');
    expect(screen.queryByText(/Nothing found/)).toBeNull();
    await press(row);
    expect(where()).toBe('/users?q=riya%40example.com');
  });

  it('only offers what the role may open', async () => {
    server('VIEWER');
    renderAt('/audit');
    await screen.findByRole('button', { name: /^Search/ });
    await key('/');
    const names = screen.getAllByRole('option').map((o) => o.textContent);
    expect(names.some((n) => n?.startsWith('Overview'))).toBe(true);
    expect(names.some((n) => n?.startsWith('Users'))).toBe(false);
    expect(names.some((n) => n?.startsWith('Invite an admin'))).toBe(false);
    expect(names.some((n) => n?.startsWith('Places'))).toBe(false);
  });

  it('Esc closes only the top window', async () => {
    server('OWNER');
    renderAt('/safety/sos/7');
    await screen.findByRole('dialog', { name: /SOS/ });
    await key('k', { metaKey: true });
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeTruthy();
    await key('Escape', {}, box());
    expect(screen.queryByRole('dialog', { name: 'Search' })).toBeNull();
    expect(screen.getByRole('dialog', { name: /SOS/ })).toBeTruthy();
  });

  it('asks for two characters, but a one-digit number is fine', async () => {
    server('OWNER');
    renderAt('/audit');
    await screen.findByRole('button', { name: /^Search/ });
    await key('/');
    await type('r');
    expect(screen.getByText('Type at least 2 characters.')).toBeTruthy();
    await type('7');
    await waitFor(() => expect(searches).toEqual(['/search?q=7']));
  });
});
