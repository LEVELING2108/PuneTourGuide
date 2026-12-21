import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../lib/errors';
import { guardAdminResponses, requirePermission, sensitivePaths } from './middleware';
import { ADMIN_ROLES, can, maskEmail, maskPhone, PERMISSIONS, permissionsOf, type AdminRole, type Permission } from './permissions';
import { bucketFor, LATENCY_BUCKETS, percentile, routeLabel } from './traffic';
import { shortName } from './dashboard.service';
import { pastPuneDays, puneDayRange } from './dailyStats.service';
import { base32Decode, base32Encode, codeAt, newTotpSecret, otpauthUrl, stepAt, verifyCode } from './totp';

describe('2-step codes (RFC 6238)', () => {
  // RFC 6238 appendix B, SHA-1, secret "12345678901234567890"
  const secret = base32Encode(Buffer.from('12345678901234567890'));

  it.each([
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
  ])('matches the RFC test vector at t=%i', (t, expected) => {
    expect(codeAt(secret, Math.floor(t / 30), 8)).toBe(expected);
  });

  it('round-trips base32 and makes 160-bit secrets', () => {
    const buf = Buffer.from('any bytes \u0000ÿ', 'latin1');
    expect(base32Decode(base32Encode(buf))).toEqual(buf);
    expect(base32Decode(newTotpSecret())).toHaveLength(20);
  });

  it('accepts the current code and one step of drift, never an old step twice', () => {
    const s = newTotpSecret();
    const now = Date.now();
    const step = stepAt(now);
    expect(verifyCode(s, codeAt(s, step), 0, now)).toBe(step);
    expect(verifyCode(s, codeAt(s, step - 1), 0, now)).toBe(step - 1);
    expect(verifyCode(s, codeAt(s, step + 1), 0, now)).toBe(step + 1);
    expect(verifyCode(s, codeAt(s, step - 2), 0, now)).toBeNull();
    // already used this step: refused
    expect(verifyCode(s, codeAt(s, step), step, now)).toBeNull();
    expect(verifyCode(s, 'abc123', 0, now)).toBeNull();
  });

  it('builds an authenticator link', () => {
    expect(otpauthUrl('ABC', 'a@b.co')).toMatch(/^otpauth:\/\/totp\/Pune%20Explorer%20Admin%3Aa%40b\.co\?secret=ABC&issuer=/);
  });
});

describe('roles and permissions (ADMIN.md §3)', () => {
  const expected: Record<Permission, AdminRole[]> = {
    'dashboards.view': ['OWNER', 'ADMIN', 'SUPPORT', 'VIEWER'],
    'users.view': ['OWNER', 'ADMIN', 'SUPPORT'],
    'users.reveal': ['OWNER', 'ADMIN', 'SUPPORT'],
    'users.suspend': ['OWNER', 'ADMIN'],
    'users.export': ['OWNER', 'ADMIN'],
    'places.edit': ['OWNER', 'ADMIN', 'SUPPORT'],
    'places.manage': ['OWNER', 'ADMIN'],
    'jobs.run': ['OWNER', 'ADMIN'],
    'users.delete': ['OWNER'],
    'admins.manage': ['OWNER'],
  };

  for (const perm of PERMISSIONS) {
    for (const role of ADMIN_ROLES) {
      it(`${role} ${expected[perm].includes(role) ? 'can' : 'cannot'} ${perm}`, () => {
        expect(can(role, perm)).toBe(expected[perm].includes(role));
      });
    }
  }

  it('never hands an Owner-only permission to another role, even if a grant says so', () => {
    expect(can('ADMIN', 'users.delete', PERMISSIONS)).toBe(false);
    expect(can('SUPPORT', 'admins.manage', PERMISSIONS)).toBe(false);
  });

  it('uses the saved list when there is one, ignores unknown names, and never narrows the Owner', () => {
    expect(permissionsOf('SUPPORT', ['jobs.run', 'locations.view'])).toEqual(['jobs.run']);
    expect(permissionsOf('SUPPORT', [])).toEqual([]);
    expect(permissionsOf('OWNER', [])).toEqual([...PERMISSIONS]);
  });

  it('has no permission for locations, contacts or medical details', () => {
    expect(PERMISSIONS.filter((p) => /locat|track|contact|medic|health/i.test(p))).toEqual([]);
  });
});

describe('requirePermission', () => {
  const run = (role: AdminRole, perm: Permission, body: unknown = {}) => {
    const next = vi.fn() as unknown as NextFunction & ReturnType<typeof vi.fn>;
    requirePermission(perm)({ body } as Request, { locals: { admin: { id: 1, role }, adminPermissions: permissionsOf(role) } } as unknown as Response, next);
    const err = (next as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as AppError | undefined;
    return err ? err.code : 'ok';
  };

  it('refuses a role without the permission', () => {
    expect(run('VIEWER', 'users.view')).toBe('ADMIN_FORBIDDEN');
    expect(run('SUPPORT', 'users.view')).toBe('ok');
  });

  it('needs a written reason for reveal, suspend, export and delete', () => {
    expect(run('OWNER', 'users.reveal')).toBe('REASON_REQUIRED');
    expect(run('OWNER', 'users.reveal', { reason: '  ok ' })).toBe('REASON_REQUIRED');
    expect(run('OWNER', 'users.reveal', { reason: 'User asked for help by email' })).toBe('ok');
    expect(run('OWNER', 'users.delete', {})).toBe('REASON_REQUIRED');
    expect(run('OWNER', 'places.edit', {})).toBe('ok');
  });
});

describe('masking', () => {
  it('masks emails and phones', () => {
    expect(maskEmail('riya.k@gmail.com')).toBe('r***@gmail.com');
    expect(maskEmail('broken')).toBe('***');
    expect(maskPhone('+919876543412')).toBe('+91 98••• ••412');
    expect(maskPhone('9876543412')).toBe('98••• ••412');
  });
});

describe('private-field guard', () => {
  it('finds locations, contacts and medical fields at any depth', () => {
    const body = { data: { users: [{ id: 1, name: 'A', sos: [{ at: 'x', Lat: 18.5 }] }], medicalProfile: null, latitude: 1 } };
    expect(sensitivePaths(body)).toEqual(['$.data.users[0].sos[0].Lat', '$.data.medicalProfile', '$.data.latitude']);
    expect(sensitivePaths({ contacts: [] })).toEqual(['$.contacts']);
  });

  it('allows masked phones and refuses full numbers', () => {
    expect(sensitivePaths({ phone: '+91 98••• ••412' })).toEqual([]);
    expect(sensitivePaths({ phoneMasked: '+91 9876543412' })).toEqual(['$.phoneMasked']);
  });

  it('blocks a response that carries a private field', () => {
    const sent: unknown[] = [];
    const res = { status: vi.fn().mockReturnThis(), json: (b: unknown) => sent.push(b) } as unknown as Response;
    guardAdminResponses({} as Request, res, () => undefined);
    res.json({ data: { lng: 73.8 } });
    expect(res.status).toHaveBeenCalledWith(500);
    expect(JSON.stringify(sent)).toContain('ADMIN_RESPONSE_BLOCKED');
    expect(JSON.stringify(sent)).not.toContain('73.8');
  });
});

describe('traffic helpers', () => {
  it('labels a request by the route Express matched, never the real URL', () => {
    const req = (route: unknown, baseUrl: string) => ({ method: 'GET', baseUrl, route }) as unknown as Request;
    expect(routeLabel(req({ path: '/:id' }, '/api/v1/places'), 200)).toBe('GET /api/v1/places/:id');
    expect(routeLabel(req(undefined, ''), 404)).toBe('GET (not found)');
    expect(routeLabel(req(undefined, '/api/v1/users'), 401)).toBe('GET (other)');
  });

  it('buckets response times and reads percentiles from the buckets', () => {
    expect(bucketFor(10)).toBe(0);
    expect(bucketFor(25)).toBe(0);
    expect(bucketFor(26)).toBe(1);
    expect(bucketFor(99_999)).toBe(LATENCY_BUCKETS.length);
    const buckets = Array(LATENCY_BUCKETS.length + 1).fill(0);
    buckets[1] = 90; // 90 requests ≤ 50 ms
    buckets[4] = 10; // 10 requests ≤ 500 ms
    expect(percentile(buckets, 0.5)).toBe(50);
    expect(percentile(buckets, 0.95)).toBe(500);
    expect(percentile(Array(9).fill(0), 0.95)).toBeNull();
  });
});

describe('dashboard helpers', () => {
  it('shortens names for pages every role can see', () => {
    expect(shortName('Riya Kulkarni')).toBe('Riya K.');
    expect(shortName('Riya Anil Kulkarni')).toBe('Riya K.');
    expect(shortName('Riya')).toBe('Riya');
    expect(shortName('  ')).toBe('Someone');
  });

  it('works in Pune calendar days', () => {
    expect(puneDayRange('2026-12-14')).toEqual({ from: new Date('2026-12-13T18:30:00Z'), to: new Date('2026-12-14T18:30:00Z') });
    // 20:00 UTC on the 14th is already the 15th in Pune
    expect(pastPuneDays(2, new Date('2026-12-14T20:00:00Z'))).toEqual(['2026-12-13', '2026-12-14']);
  });
});
