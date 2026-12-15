import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from './App';
import { resetApiForTests } from './lib/api';
import type { Overview, Role } from './lib/types';

vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(async () => 'data:image/png;base64,AAAA') } }));

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const PERMS: Record<Role, string[]> = {
  OWNER: ['dashboards.view', 'users.view', 'users.reveal', 'users.suspend', 'users.export', 'users.delete', 'places.edit', 'places.manage', 'jobs.run', 'admins.manage'],
  ADMIN: ['dashboards.view', 'users.view'],
  SUPPORT: ['dashboards.view', 'users.view', 'users.reveal', 'places.edit'],
  VIEWER: ['dashboards.view'],
};
const admin = (role: Role = 'OWNER') => ({ id: 1, name: 'Sourav Suman', email: 's@example.com', role, permissions: PERMS[role] });
const session = (role?: Role) => json(200, { data: { admin: admin(role), accessToken: 'tok', sessionExpiresAt: '2026-12-15T00:00:00Z' } });

const counts = { signups: 3, activeUsers: 12, tripsStarted: 4, tripsFinished: 2, checkIns: 9, spotVisits: 1, sosAlerts: 1, sosMarkedSafe: 1, tripShares: 0, smsSent: 2, smsFailed: 0 };
const overview: Overview = {
  range: '24h',
  kpis: { current: counts, previous: { ...counts, activeUsers: 10 } },
  series: [{ day: '2026-12-13', ...counts }, { day: '2026-12-14', partial: true, ...counts }],
  topPlaces: [{ placeId: 1, name: 'Shaniwar Wada', checkIns: 5 }],
  totals: { users: 40, signIn: { email: 20, phone: 15, google: 10 }, waitlist: 7, plannedStops: 30, savedPlaces: 12, placesMissingMarathi: 0 },
  languages: [{ language: 'mr', users: 22 }],
  services: { database: { up: true, ms: 3 }, redis: { up: true, ms: 1 }, safety: { up: false, ms: 3000 } },
  traffic: null,
  needsAttention: [{ kind: 'service', severity: 'warning', title: 'SOS service not answering', detail: 'Live tracking links may not open.' }],
};
const safety = { days: 7, totals: { sosAlerts: 1, sosMarkedSafe: 1, sosStillOpen: 0, tripShares: 0, activeShares: 0 }, sms: {}, series: [], recentSos: [], recentShares: [] };

/** A small fake of /api/v1/admin. `signedIn` decides what the refresh cookie does. */
function server({ signedIn, role = 'OWNER' as Role }: { signedIn: boolean; role?: Role }) {
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    const path = String(url).replace('/api/v1/admin', '');
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    if (path === '/auth/refresh') return signedIn ? session(role) : json(401, { error: { code: 'ADMIN_SESSION_INVALID', message: 'Please sign in again' } });
    if (path === '/auth/login') return body.password === 'right password' ? json(200, { data: { ticket: 't'.repeat(30) } }) : json(401, { error: { code: 'ADMIN_LOGIN_FAILED', message: 'Email, password or code is not right' } });
    if (path === '/auth/2fa') return body.code === '123456' ? session(role) : json(401, { error: { code: 'ADMIN_LOGIN_FAILED', message: 'Email, password or code is not right' } });
    if (path === '/auth/setup/start') return json(200, { data: { name: 'Asha Patil', email: 'asha@example.com', role: 'SUPPORT', secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: 'otpauth://totp/x' } });
    if (path.startsWith('/overview')) return json(200, { data: overview });
    if (path.startsWith('/safety')) return json(200, { data: safety });
    return json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
  });
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>
  );

beforeEach(() => {
  resetApiForTests();
  vi.mocked(fetch).mockReset();
});

describe('admin console', () => {
  it('sends someone without a session to sign in', async () => {
    server({ signedIn: false });
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('signs in with the password, then the 2-step code, and opens the overview', async () => {
    server({ signedIn: false });
    renderAt('/');
    await screen.findByRole('heading', { name: 'Sign in' });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 's@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email, password or code is not right');

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'right password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const code = await screen.findByLabelText('6-digit code');
    fireEvent.change(code, { target: { value: '12a3456' } });
    expect(code).toHaveValue('123456');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: /Sourav/ })).toBeInTheDocument();
    expect(await screen.findByText('SOS service not answering')).toBeInTheDocument();
    expect(screen.getByText('Shaniwar Wada')).toBeInTheDocument();
    expect(screen.getByText('Down')).toBeInTheDocument();
  });

  it('hides pages a role cannot use, and says so if one is opened directly', async () => {
    server({ signedIn: true, role: 'VIEWER' });
    renderAt('/');
    await screen.findByRole('heading', { name: /Sourav/ });
    const nav = screen.getByRole('navigation', { name: 'Admin' });
    expect(nav).not.toHaveTextContent('Users');
    expect(nav).toHaveTextContent('Safety & SOS');
    expect(screen.queryByRole('search')).toBeNull();

    resetApiForTests();
    server({ signedIn: true, role: 'VIEWER' });
    renderAt('/users');
    expect(await screen.findByRole('heading', { name: 'Not for your role' })).toBeInTheDocument();
  });

  it('reads the setup link from the address once and removes it', async () => {
    server({ signedIn: false });
    window.history.replaceState(null, '', '/setup#abcdefghijklmnopqrstuvwxyz0123456789');
    renderAt('/setup');
    expect(await screen.findByRole('heading', { name: 'Welcome, Asha' })).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByAltText('QR code for your authenticator app')).toBeInTheDocument());
    const [, init] = vi.mocked(fetch).mock.calls.find(([u]) => String(u).endsWith('/auth/setup/start'))!;
    expect(JSON.parse(String(init?.body))).toEqual({ token: 'abcdefghijklmnopqrstuvwxyz0123456789' });

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    fireEvent.change(screen.getByLabelText('Password again'), { target: { value: 'short' } });
    fireEvent.change(screen.getByLabelText('6-digit code from the app'), { target: { value: '123456' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Finish and sign in' })));
    expect(screen.getByRole('alert')).toHaveTextContent('at least 12 characters');
  });
});
