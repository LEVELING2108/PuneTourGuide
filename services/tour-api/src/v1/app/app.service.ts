import { latestAndroidRelease, type AndroidRelease } from '../../clients/androidRelease';
import { env } from '../../config/env';
import { logger } from '../../lib/logger';
import { getCachedData, setCachedData } from '../../services/cacheService';

const KEY = 'tour:android:latest';

/** Latest release, cached for an hour (a failed lookup for 5 minutes, so GitHub is never hammered). */
async function latest(): Promise<AndroidRelease | null> {
  const cached = await getCachedData<{ release: AndroidRelease | null }>(KEY);
  if (cached) return cached.release;
  try {
    const release = await latestAndroidRelease(env.ANDROID_RELEASE_URL);
    await setCachedData(KEY, { release }, 3600);
    return release;
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'android release lookup failed');
    await setCachedData(KEY, { release: null }, 300);
    return null;
  }
}

export const appService = {
  /** What the installed app needs to offer an update (TECH_DESIGN §9.15). */
  async config() {
    const release = await latest();
    return {
      android: {
        latest: release && { code: release.versionCode, name: release.versionName, size: release.size, sha256: release.sha256 },
        minCode: env.ANDROID_MIN_VERSION_CODE,
        url: `${env.ANDROID_RELEASE_URL}/pune-explorer.apk`,
      },
    };
  },
};
