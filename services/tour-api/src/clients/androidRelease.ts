import axios from 'axios';
import { z } from 'zod';

/** android.json, written next to the APK by .github/workflows/android.yml. */
const ReleaseSchema = z.object({
  versionCode: z.number().int().positive().max(2_100_000_000),
  versionName: z.string().min(1).max(40),
  size: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});
export type AndroidRelease = z.infer<typeof ReleaseSchema>;

/** The latest published APK's details, or null when nothing is published yet. Throws when unreachable. */
export async function latestAndroidRelease(baseUrl: string): Promise<AndroidRelease | null> {
  const res = await axios.get(`${baseUrl}/android.json`, { timeout: 5000, validateStatus: (s) => s < 500, maxRedirects: 5 });
  if (res.status === 404) return null;
  if (res.status !== 200) throw new Error(`android.json: HTTP ${res.status}`);
  const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
  const parsed = ReleaseSchema.safeParse(data);
  if (!parsed.success) throw new Error('android.json: unexpected shape');
  return parsed.data;
}
