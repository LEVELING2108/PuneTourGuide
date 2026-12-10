import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import i18n from '../i18n';
import { isNative } from './native';

/**
 * Android app only: live location that keeps going with the screen off (android/…/live/).
 * A foreground service reads GPS and publishes to the safety service itself; the web view only
 * tells it which sessions to share. The website keeps using the browser's geolocation.
 */
export type NativeLiveState = 'connecting' | 'live' | 'reconnecting' | 'failed' | 'ended' | 'stopped';

type Texts = { title: string; text: string; stop: string; channel: string };

interface LiveLocationPlugin {
  prepare(o: Texts): Promise<void>;
  publish(o: Texts & { sessionId: string; socketUrl: string; token: string; lat?: number; lng?: number }): Promise<void>;
  unpublish(o: { sessionId: string }): Promise<void>;
  stopAll(): Promise<void>;
  status(): Promise<{ running: boolean; sessionIds: string[] }>;
  requestNotifications(): Promise<{ granted: boolean }>;
  addListener(event: 'status', fn: (e: { sessionId: string; state: NativeLiveState }) => void): Promise<PluginListenerHandle>;
  addListener(event: 'location', fn: (e: { lat: number; lng: number; acc?: number }) => void): Promise<PluginListenerHandle>;
  addListener(event: 'stopped', fn: (e: { sessionIds: string[]; byUser: boolean }) => void): Promise<PluginListenerHandle>;
}

export const LiveLocation = registerPlugin<LiveLocationPlugin>('LiveLocation');

export type LiveKind = 'sos' | 'trip';

/** The notification's texts, in the app's language (reusing strings every language already has). */
export const liveTexts = (kind: LiveKind): Texts => ({
  title: kind === 'sos' ? `SOS · ${i18n.t('intro.liveShared')}` : i18n.t('trip.liveTrip'),
  text: i18n.t('trip.contactsFollow'),
  stop: i18n.t('trip.stop'),
  channel: i18n.t('intro.liveShared'),
});

/**
 * SOS: start the service while the app is still on screen, just before the dialler opens
 * (Android refuses to start location sharing from the background). Never waits long.
 */
export async function prepareNativeLive(kind: LiveKind, maxWaitMs = 400) {
  if (!isNative()) return;
  const ready = LiveLocation.prepare(liveTexts(kind)).catch(() => undefined);
  await Promise.race([ready, new Promise((r) => setTimeout(r, maxWaitMs))]);
}

/** Android 13+ asks once to show the "Sharing your live location" notification. Never blocks sharing. */
export async function askLiveNotifications() {
  if (!isNative()) return;
  await LiveLocation.requestNotifications().catch(() => undefined);
}

/** Called when the person taps Stop in the notification (or the 14-hour limit ends it). */
export function onNativeLiveStopped(fn: (sessionIds: string[]) => void): () => void {
  if (!isNative()) return () => undefined;
  const handle = LiveLocation.addListener('stopped', (e) => fn(e.sessionIds));
  return () => void handle.then((h) => h.remove());
}
