import { describe, expect, it } from 'vitest';
import { updateState } from './appUpdate';

const url = 'https://example.test/pune-explorer.apk';
const cfg = (latest: number | null, minCode = 0) => ({ latest: latest ? { code: latest, name: `1.0.${latest - 1000}`, size: 13_400_000, sha256: 'a'.repeat(64) } : null, minCode, url });
const NOW = 1_800_000_000_000;

describe('updateState', () => {
  it('offers a newer version with its size', () => {
    expect(updateState(cfg(1005), 1004, null, NOW)).toEqual({ kind: 'available', code: 1005, name: '1.0.5', sizeMb: 13, url });
  });

  it('stays quiet when up to date, newer, or nothing is published', () => {
    expect(updateState(cfg(1005), 1005, null, NOW).kind).toBe('none');
    expect(updateState(cfg(1005), 1009, null, NOW).kind).toBe('none');
    expect(updateState(cfg(null), 1004, null, NOW).kind).toBe('none');
  });

  it('"Later" hides the same version for a day, not a newer one', () => {
    const seen = { code: 1005, at: NOW - 3600_000 };
    expect(updateState(cfg(1005), 1004, seen, NOW).kind).toBe('none');
    expect(updateState(cfg(1005), 1004, { code: 1005, at: NOW - 25 * 3600_000 }, NOW).kind).toBe('available');
    expect(updateState(cfg(1006), 1004, seen, NOW).kind).toBe('available');
  });

  it('requires an update only below the minimum, and Later cannot hide it', () => {
    expect(updateState(cfg(1005, 1003), 1002, { code: 1005, at: NOW }, NOW)).toEqual({ kind: 'required', name: '1.0.5', url });
    expect(updateState(cfg(1005, 1003), 1003, null, NOW).kind).toBe('available');
    expect(updateState(cfg(1005, 0), 1, null, NOW).kind).toBe('available');
  });
});
