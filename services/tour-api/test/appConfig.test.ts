import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/clients/androidRelease', () => ({ latestAndroidRelease: vi.fn() }));

import app from '../src/app';
import { latestAndroidRelease } from '../src/clients/androidRelease';
import { invalidateCache } from '../src/services/cacheService';

const lookup = vi.mocked(latestAndroidRelease);
const release = { versionCode: 26121001, versionName: '1.0.1', size: 13_000_000, sha256: 'a'.repeat(64) };
const BASE = 'https://github.com/LEVELING2108/PuneTourGuide/releases/download/android';

beforeEach(async () => {
  lookup.mockReset();
  await invalidateCache('tour:android:*');
});

describe('GET /api/v1/app-config', () => {
  it('gives the latest Android version, the minimum and the download link', async () => {
    lookup.mockResolvedValue(release);
    const res = await request(app).get('/api/v1/app-config');
    expect(res.status).toBe(200);
    expect(res.body.data.android).toEqual({
      latest: { code: 26121001, name: '1.0.1', size: 13_000_000, sha256: 'a'.repeat(64) },
      minCode: 0,
      url: `${BASE}/pune-explorer.apk`,
    });
  });

  it('asks GitHub at most once an hour', async () => {
    lookup.mockResolvedValue(release);
    await request(app).get('/api/v1/app-config');
    await request(app).get('/api/v1/app-config');
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it('answers with no latest version when nothing is published yet', async () => {
    lookup.mockResolvedValue(null);
    const res = await request(app).get('/api/v1/app-config');
    expect(res.status).toBe(200);
    expect(res.body.data.android.latest).toBeNull();
  });

  it('still answers when GitHub is unreachable, and does not retry it on every request', async () => {
    lookup.mockRejectedValue(new Error('timeout'));
    const res = await request(app).get('/api/v1/app-config');
    expect(res.status).toBe(200);
    expect(res.body.data.android.latest).toBeNull();
    await request(app).get('/api/v1/app-config');
    expect(lookup).toHaveBeenCalledTimes(1);
  });
});

describe('GET /android', () => {
  it('sends people to the latest APK', async () => {
    const res = await request(app).get('/android');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${BASE}/pune-explorer.apk`);
  });
});
