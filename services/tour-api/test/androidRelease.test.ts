import axios from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { latestAndroidRelease } from '../src/clients/androidRelease';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));
const get = vi.mocked(axios.get);
const good = { versionCode: 26121001, versionName: '1.0.1', size: 13_000_000, sha256: 'b'.repeat(64) };

describe('latestAndroidRelease', () => {
  it('reads android.json from the release', async () => {
    get.mockResolvedValueOnce({ status: 200, data: good });
    expect(await latestAndroidRelease('https://x.test/dl')).toEqual(good);
    expect(get.mock.calls[0][0]).toBe('https://x.test/dl/android.json');
  });

  it('parses a JSON body served as text (GitHub sends octet-stream)', async () => {
    get.mockResolvedValueOnce({ status: 200, data: JSON.stringify(good) });
    expect(await latestAndroidRelease('https://x.test/dl')).toEqual(good);
  });

  it('is null when no release exists', async () => {
    get.mockResolvedValueOnce({ status: 404, data: 'Not Found' });
    expect(await latestAndroidRelease('https://x.test/dl')).toBeNull();
  });

  it('refuses a file with the wrong shape', async () => {
    get.mockResolvedValueOnce({ status: 200, data: { ...good, sha256: 'nope' } });
    await expect(latestAndroidRelease('https://x.test/dl')).rejects.toThrow('unexpected shape');
  });
});
