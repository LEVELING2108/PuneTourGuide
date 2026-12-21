/* Kaach photo set. Copy assets/photos/ to apps/web/public/kaach/photos/ so these paths resolve.
 * `position` is the crop that keeps the subject above sheets and below the status bar on a 390×844 screen.
 */
export type PhotoKey = 'wada' | 'fort' | 'mist' | 'parvati' | 'lal' | 'temple' | 'food' | 'night' | 'garden' | 'lake' | 'monsoon' | 'caves';

export interface Photo {
  jpg: string;
  webp: string;
  subject: string;
  /** background-position for full-screen use */
  position: string;
  /** optional background-size when the subject needs to sit higher than `cover` puts it (Place hero) */
  size?: string;
}

const base = '/kaach/photos/';
const p = (file: string, subject: string, position = 'center', size?: string): Photo => ({
  jpg: base + file + '.jpg',
  webp: base + file + '.webp',
  subject,
  position,
  size,
});

export const PHOTOS: Record<PhotoKey, Photo> = {
  wada: p('01-shaniwar-wada', 'Shaniwar Wada, Delhi Gate at dusk', 'center 30%'),
  fort: p('02-sinhagad', 'Sinhagad fort gate', '40% 92%', 'auto 150%'),
  mist: p('02b-sinhagad-mist', 'Sinhagad ridge in mist', '50% 95%', 'auto 140%'),
  parvati: p('03-parvati', 'Parvati Hill steps and temple'),
  lal: p('04-lal-mahal', 'Lal Mahal facade'),
  temple: p('05-kasba-ganpati', 'Kasba Ganpati shikhara', 'center 40%'),
  food: p('06-misal', 'Misal pav, top down'),
  night: p('07-peth-night', 'Laxmi Road and the peths at night'),
  garden: p('08-sarasbaug', 'Sarasbaug garden and temple'),
  lake: p('09-katraj-lake', 'Katraj lake at sunset', 'center 60%'),
  monsoon: p('10-monsoon-ghat', 'Monsoon ghat road and waterfall'),
  caves: p('11-pataleshwar', 'Pataleshwar rock-cut caves'),
};

/** Fallback photo per place category/kind until places carry their own licensed photo. */
const BY_KIND: Record<string, PhotoKey> = {
  Wada: 'wada',
  Heritage: 'wada',
  Fort: 'fort',
  Trek: 'mist',
  Hill: 'parvati',
  Temple: 'temple',
  'Cave temple': 'caves',
  Food: 'food',
  'Food lane': 'food',
  Garden: 'garden',
  Lake: 'lake',
  Nature: 'monsoon',
  Museum: 'lal',
  Palace: 'lal',
  Market: 'night',
};

export function photoForKind(kind?: string | null, category?: string | null): PhotoKey {
  return (kind && BY_KIND[kind]) || (category && BY_KIND[category]) || 'wada';
}

/** CSS background-image for a photo (WebP; every browser the app supports reads it). JPEGs are kept for tools and docs. */
export function photoBackground(key: PhotoKey): string {
  return `url("${PHOTOS[key].webp}")`;
}

/** For the service worker's runtime cache / precache list so photos work offline. */
export const ALL_PHOTO_URLS = Object.values(PHOTOS).map((ph) => ph.webp);
