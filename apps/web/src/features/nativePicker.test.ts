import { afterEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ on: false }));
const pickContact = vi.hoisted(() => vi.fn());
const signIn = vi.hoisted(() => vi.fn());
vi.mock('../lib/native', () => ({ isNative: () => native.on }));
vi.mock('../lib/phoneTools', () => ({ PhoneTools: { pickContact }, GoogleSignIn: { signIn } }));

import { canPickContacts, pickPhoneContact } from './contacts';

describe('Pick from my contacts in the Android app', () => {
  afterEach(() => {
    native.on = false;
    pickContact.mockReset();
    vi.unstubAllGlobals();
  });

  it("uses the phone's own picker, not the web view's picker that never answers", async () => {
    native.on = true;
    const select = vi.fn();
    vi.stubGlobal('navigator', { contacts: { select } });
    pickContact.mockResolvedValue({ name: 'Asha', phone: '+91 98220 12345' });
    expect(canPickContacts()).toBe(true);
    expect(await pickPhoneContact()).toEqual({ name: 'Asha', phone: '+91 98220 12345' });
    expect(select).not.toHaveBeenCalled();
  });

  it('returns nothing when the picker is closed, has no number, or fails', async () => {
    native.on = true;
    pickContact.mockResolvedValueOnce({ cancelled: true });
    expect(await pickPhoneContact()).toBeNull();
    pickContact.mockResolvedValueOnce({ name: 'No number' });
    expect(await pickPhoneContact()).toBeNull();
    pickContact.mockRejectedValueOnce(new Error('No picker'));
    expect(await pickPhoneContact()).toBeNull();
  });
});

describe('Google sign-in in the Android app', () => {
  afterEach(() => {
    signIn.mockReset();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const load = async (clientId: string) => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', clientId);
    vi.resetModules();
    return (await import('./google')).nativeGoogleToken;
  };

  it("asks the phone's account picker for an ID token for the web client", async () => {
    const nativeGoogleToken = await load('web-client.apps.googleusercontent.com');
    signIn.mockResolvedValue({ idToken: 'id-token' });
    expect(await nativeGoogleToken()).toBe('id-token');
    expect(signIn).toHaveBeenCalledWith({ clientId: 'web-client.apps.googleusercontent.com' });
  });

  it('stays quiet when the picker is closed and explains other failures', async () => {
    const nativeGoogleToken = await load('web-client.apps.googleusercontent.com');
    signIn.mockRejectedValueOnce(Object.assign(new Error('closed'), { code: 'CANCELLED' }));
    expect(await nativeGoogleToken()).toBeNull();
    signIn.mockRejectedValueOnce(Object.assign(new Error('none'), { code: 'NO_ACCOUNT' }));
    await expect(nativeGoogleToken()).rejects.toThrow(/No Google account/);
    signIn.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'FAILED' }));
    await expect(nativeGoogleToken()).rejects.toThrow(/didn't work/);
  });

  it("says Google sign-in isn't set up when the app was built without a client ID", async () => {
    const nativeGoogleToken = await load('');
    await expect(nativeGoogleToken()).rejects.toThrow(/isn't set up/);
    expect(signIn).not.toHaveBeenCalled();
  });
});
