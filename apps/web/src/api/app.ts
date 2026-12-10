import { api } from './client';

export type AndroidRelease = { code: number; name: string; size: number; sha256: string };
export type AppConfig = { android: { latest: AndroidRelease | null; minCode: number; url: string } };

/** Public: what the installed Android app needs to offer an update. */
export const appApi = {
  config: () => api<AppConfig>('/app-config'),
};
