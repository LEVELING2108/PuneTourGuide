import { placePhotoName } from '../../components/kaach';

/** "DISTANCE" → "Distance": the kit uses sentence case for labels. Scripts without case are unchanged; XP, Pune and 10:45 AM keep their capitals. */
export const sentence = (s: string) => (s.charAt(0) + s.slice(1).toLocaleLowerCase()).replace(/\bxp\b/gi, 'XP').replace(/\bpune\b/g, 'Pune').replace(/(\d )(am|pm)\b/g, (_, n: string, half: string) => n + half.toUpperCase());

/**
 * Tag only the tapped thumbnail with the place's view-transition name, so its photo grows into the Place hero
 * (names must be unique on a page, so lists can't name every row up front). Use with <Link viewTransition>.
 */
export const growFrom = (id: number) => (e: React.MouseEvent<HTMLElement>) => {
  const thumb = e.currentTarget.querySelector<HTMLElement>('.k-thumb');
  if (thumb) thumb.style.setProperty('view-transition-name', placePhotoName(id));
};
