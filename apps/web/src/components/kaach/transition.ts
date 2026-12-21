/* Signature motion: the place photo grows out of the thumbnail you tapped (SPEC §6).
 *
 * Uses the View Transitions API through React Router 7: give the thumbnail and the Place hero the same
 * view-transition-name, and navigate with <Link viewTransition>. Chromium (Android WebView, Chrome) animates it;
 * other browsers just navigate. Back reverses it for free. Reduced motion is handled in kaach.css.
 *
 *   <Link to={`/place/${p.id}`} viewTransition>
 *     <div className="k-thumb" style={photoStyle(p.id, key)} />
 *   </Link>
 *   …
 *   <div className="k-photo" style={{ ...heroStyle(key), viewTransitionName: placePhotoName(id) }} />
 *
 * Only the element that was tapped may carry the name at navigation time (names must be unique on the page):
 * that is why photoStyle() takes the id, and lists render one name per row.
 */
import type { CSSProperties } from 'react';
import { PHOTOS, photoBackground, type PhotoKey } from './photos';

export function placePhotoName(placeId: string | number): string {
  return `k-place-${String(placeId).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

/** Style for a list thumbnail that should grow into the Place hero. */
export function photoStyle(placeId: string | number, key: PhotoKey): CSSProperties {
  return {
    backgroundImage: photoBackground(key),
    viewTransitionName: placePhotoName(placeId),
  } as CSSProperties;
}

/** Style for a full-screen photo (.k-photo). */
export function heroStyle(key: PhotoKey): CSSProperties {
  const ph = PHOTOS[key];
  return {
    backgroundImage: photoBackground(key),
    backgroundPosition: ph.position,
    ...(ph.size ? { backgroundSize: ph.size } : {}),
  };
}
