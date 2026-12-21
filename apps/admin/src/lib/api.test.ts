import { api, ApiError, getSession, refreshSession, resetApiForTests, signOut } from './api';

const admin = { id: 1, name: 'Sourav S', email: 's@example.com', role: 'OWNER', permissions: ['dashboards.view'] };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const sessionReply = (token: string) => json(200, { data: { admin, accessToken: token, sessionExpiresAt: '2026-12-15T00:00:00Z' } });
const authRequired = () => json(401, { error: { code: 'ADMIN_AUTH_REQUIRED', message: 'Please sign in to the admin console' } });

const fetchMock = () => vi.mocked(fetch);
const calls = (path: string) => fetchMock().mock.calls.filter(([url]) => String(url).endsWith(path));

beforeEach(() => {
  resetApiForTests();
  fetchMock().mockReset();
});

describe('admin api', () => {
  it('keeps the access token in memory and sends it as a bearer token', async () => {
    fetchMock().mockImplementation(async (url) => (String(url).endsWith('/auth/refresh') ? sessionReply('tok-1') : json(200, { data: { ok: true } })));
    await refreshSession();
    expect(getSession()?.admin.name).toBe('Sourav S');
    await api('/overview');
    const [, init] = calls('/overview')[0];
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok-1');
    expect(init?.credentials).toBe('same-origin');
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('renews an expired token once for many requests at the same time, then repeats them', async () => {
    let token = 'old';
    fetchMock().mockImplementation(async (url, init) => {
      if (String(url).endsWith('/auth/refresh')) {
        token = 'new';
        return sessionReply('new');
      }
      return new Headers(init?.headers).get('Authorization') === 'Bearer new' ? json(200, { data: String(url) }) : authRequired();
    });
    const results = await Promise.all([api('/overview'), api('/safety'), api('/system')]);
    expect(results).toEqual(['/api/v1/admin/overview', '/api/v1/admin/safety', '/api/v1/admin/system']);
    // Rotating the refresh cookie twice would look like a stolen token and end every session
    expect(calls('/auth/refresh')).toHaveLength(1);
    expect(token).toBe('new');
  });

  it('ends the session when the refresh cookie is no longer accepted', async () => {
    fetchMock().mockImplementation(async (url) =>
      String(url).endsWith('/auth/refresh') ? json(401, { error: { code: 'ADMIN_SESSION_INVALID', message: 'Please sign in again' } }) : authRequired()
    );
    await expect(api('/overview')).rejects.toBeInstanceOf(ApiError);
    expect(getSession()).toBeNull();
  });

  it('does not sign out when the server is only unreachable', async () => {
    fetchMock().mockImplementation(async (url) => (String(url).endsWith('/auth/refresh') ? sessionReply('t') : json(200, { data: 1 })));
    await refreshSession();
    fetchMock().mockRejectedValue(new TypeError('offline'));
    await expect(refreshSession()).rejects.toThrow('offline');
    expect(getSession()).not.toBeNull();
  });

  it('passes other errors through with their code', async () => {
    fetchMock().mockResolvedValue(json(409, { error: { code: 'PLACE_CHANGED', message: 'Someone else saved this place' } }));
    await expect(api('/places/1')).rejects.toMatchObject({ status: 409, code: 'PLACE_CHANGED' });
    expect(calls('/auth/refresh')).toHaveLength(0);
  });

  it('fetches the new permissions once when the role no longer allows something, and still reports the refusal', async () => {
    fetchMock().mockImplementation(async (url) => (String(url).endsWith('/auth/refresh') ? sessionReply('t') : json(403, { error: { code: 'ADMIN_FORBIDDEN', message: 'Your role cannot do this' } })));
    await expect(api('/users')).rejects.toMatchObject({ status: 403, code: 'ADMIN_FORBIDDEN' });
    expect(calls('/auth/refresh')).toHaveLength(1);
    expect(calls('/users')).toHaveLength(1);
  });

  it('forgets the session on sign-out even if the server call fails', async () => {
    fetchMock().mockImplementation(async (url) => (String(url).endsWith('/auth/refresh') ? sessionReply('t') : json(500, { error: { code: 'INTERNAL', message: 'x' } })));
    await refreshSession();
    await expect(signOut()).rejects.toBeInstanceOf(ApiError);
    expect(getSession()).toBeNull();
  });
});
