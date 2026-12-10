import { afterEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ on: false }));
const share = vi.hoisted(() => vi.fn());
vi.mock('../lib/native', () => ({ isNative: () => native.on }));
vi.mock('@capacitor/share', () => ({ Share: { share } }));

import { shareTrackLink } from './phoneSms';

describe('Send the link yourself', () => {
  afterEach(() => {
    native.on = false;
    share.mockReset();
    vi.unstubAllGlobals();
  });

  it('opens the phone’s own share sheet in the Android app (its web view has no navigator.share)', async () => {
    native.on = true;
    share.mockResolvedValue({});
    vi.stubGlobal('navigator', {});
    expect(await shareTrackLink('abc')).toBe('shared');
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('/track/abc') }));
  });

  it('knows when the person closed the share sheet', async () => {
    native.on = true;
    share.mockRejectedValue(new Error('Share canceled'));
    vi.stubGlobal('navigator', {});
    expect(await shareTrackLink('abc')).toBe('cancelled');
  });

  it('copies the link when no share sheet is available', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await shareTrackLink('abc')).toBe('copied');
    expect(share).not.toHaveBeenCalled();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/track/abc'));
  });
});
