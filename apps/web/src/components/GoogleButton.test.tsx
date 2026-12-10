import { fireEvent, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nativeGoogleToken, renderGoogleButton } from '../features/google';
import { GoogleButton } from './GoogleButton';

const native = vi.hoisted(() => ({ on: false }));
vi.mock('../lib/native', () => ({ isNative: () => native.on }));
vi.mock('../features/google', () => ({ renderGoogleButton: vi.fn(), nativeGoogleToken: vi.fn() }));
const renderMock = vi.mocked(renderGoogleButton);
const nativeMock = vi.mocked(nativeGoogleToken);

const setup = () => {
  const onToken = vi.fn();
  const onUnavailable = vi.fn();
  const utils = render(
    <GoogleButton context="signin" onToken={onToken} onUnavailable={onUnavailable}>
      <a href="/">Continue with Google</a>
    </GoogleButton>,
  );
  return { ...utils, onToken, onUnavailable };
};

describe('GoogleButton', () => {
  beforeEach(() => {
    native.on = false;
    renderMock.mockReset();
    nativeMock.mockReset();
  });

  it('explains why when Google sign-in is unavailable', async () => {
    renderMock.mockRejectedValue(new Error("Google sign-in isn't set up yet. Use email or mobile."));
    const { getByText, onUnavailable } = setup();
    await waitFor(() => {
      fireEvent.click(getByText('Continue with Google'));
      expect(onUnavailable).toHaveBeenLastCalledWith("Google sign-in isn't set up yet. Use email or mobile.");
    });
  });

  it("swaps in Google's button and passes on the ID token", async () => {
    renderMock.mockImplementation(async (_el, o) => o.onToken('id-token'));
    const { queryByText, onToken } = setup();
    await waitFor(() => expect(queryByText('Continue with Google')).toBeNull());
    expect(onToken).toHaveBeenCalledWith('id-token');
    expect(renderMock.mock.calls[0][1]).toMatchObject({ context: 'signin' });
  });

  it("in the Android app, keeps the screen's button and signs in with the phone's Google account", async () => {
    native.on = true;
    nativeMock.mockResolvedValue('id-token');
    const { getByText, onToken } = setup();
    fireEvent.click(getByText('Continue with Google'));
    await waitFor(() => expect(onToken).toHaveBeenCalledWith('id-token'));
    expect(renderMock).not.toHaveBeenCalled();
  });

  it('in the Android app, says nothing when the picker is closed and explains failures', async () => {
    native.on = true;
    nativeMock.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('No Google account on this phone.'));
    const { getByText, onToken, onUnavailable } = setup();
    fireEvent.click(getByText('Continue with Google'));
    await waitFor(() => expect(nativeMock).toHaveBeenCalledTimes(1));
    expect(onToken).not.toHaveBeenCalled();
    expect(onUnavailable).not.toHaveBeenCalled();
    fireEvent.click(getByText('Continue with Google'));
    await waitFor(() => expect(onUnavailable).toHaveBeenCalledWith('No Google account on this phone.'));
  });
});
