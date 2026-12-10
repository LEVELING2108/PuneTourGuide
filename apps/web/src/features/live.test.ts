import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ on: false }));
const plugin = vi.hoisted(() => {
  const listeners = new Map<string, (e: unknown) => void>();
  return {
    listeners,
    publish: vi.fn(),
    unpublish: vi.fn(),
    addListener: vi.fn((event: string, fn: (e: unknown) => void) => {
      listeners.set(event, fn);
      return Promise.resolve({ remove: vi.fn() });
    }),
  };
});

vi.mock('../lib/native', () => ({ isNative: () => native.on }));
vi.mock('../lib/nativeLive', () => ({
  LiveLocation: plugin,
  liveTexts: (kind: string) => ({ title: `title-${kind}`, text: 'text', stop: 'Stop' }),
}));

import { LivePublisher } from './live';

const session = { session_id: 'abc', publish_token: 'secret' } as never;

class FakeSocket {
  static made: FakeSocket[] = [];
  static OPEN = 1;
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.made.push(this);
  }
  send(m: string) {
    this.sent.push(m);
  }
  close() {}
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('LivePublisher', () => {
  beforeEach(() => {
    FakeSocket.made = [];
    plugin.listeners.clear();
    plugin.publish.mockReset().mockResolvedValue(undefined);
    plugin.unpublish.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal('WebSocket', FakeSocket);
    vi.stubGlobal('navigator', { geolocation: { watchPosition: vi.fn(() => 7), clearWatch: vi.fn() } });
  });
  afterEach(() => {
    native.on = false;
    vi.unstubAllGlobals();
  });

  it('in the Android app, hands the session to the native service instead of the web view', async () => {
    native.on = true;
    const status = vi.fn();
    const p = new LivePublisher(session, status, 'trip');
    p.start({ lat: 18.52, lng: 73.85 });
    await flush();

    expect(plugin.publish).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 'abc', token: 'secret', title: 'title-trip', lat: 18.52, lng: 73.85, socketUrl: expect.stringMatching(/^wss?:\/\/.*\/ws\/track\/abc$/) })
    );
    expect(FakeSocket.made).toHaveLength(0);
    expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();

    plugin.listeners.get('status')!({ sessionId: 'abc', state: 'live' });
    plugin.listeners.get('status')!({ sessionId: 'other', state: 'reconnecting' });
    expect(status.mock.calls).toEqual([['live']]);

    p.stop(false);
    expect(plugin.unpublish).toHaveBeenCalledWith({ sessionId: 'abc' });
  });

  it('falls back to the web view when Android refuses the service', async () => {
    native.on = true;
    plugin.publish.mockRejectedValue(new Error('NO_LOCATION'));
    const p = new LivePublisher(session);
    p.start();
    await flush();
    expect(FakeSocket.made).toHaveLength(1);
    expect(navigator.geolocation.watchPosition).toHaveBeenCalled();
    p.stop(false);
  });

  it('falls back when the service reports it could not start', async () => {
    native.on = true;
    const p = new LivePublisher(session);
    p.start();
    await flush();
    plugin.listeners.get('status')!({ sessionId: 'abc', state: 'failed' });
    expect(FakeSocket.made).toHaveLength(1);
    expect(plugin.unpublish).toHaveBeenCalledWith({ sessionId: 'abc' });
    p.stop(false);
  });

  it('on the website, publishes from the page as before', () => {
    const p = new LivePublisher(session);
    p.start();
    expect(plugin.publish).not.toHaveBeenCalled();
    expect(FakeSocket.made).toHaveLength(1);
    const ws = FakeSocket.made[0];
    ws.readyState = 1;
    ws.onopen!();
    expect(JSON.parse(ws.sent[0])).toEqual({ type: 'auth', token: 'secret' });
    p.stop(false);
  });
});
