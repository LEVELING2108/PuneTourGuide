/* When to show the Marathi line (SPEC §3).
 *
 * The Marathi line is a second, smaller line UNDER a screen title, a place name or the greeting.
 * It is never a label: buttons, tabs, form labels, toasts, errors and anything in the SOS flow stay in the UI language only.
 *
 *  UI language | Screen-title line           | Place-name line
 *  ------------|-----------------------------|--------------------------------------------
 *  English     | shown                       | shown (Marathi name, else Marathi kind)
 *  Marathi     | hidden (title is Marathi)   | shown as the ENGLISH name instead (helps reading signboards in maps/apps)
 *  Hindi       | hidden                      | shown (signboards in Pune are in Marathi)
 *  Gujarati    | hidden                      | shown
 *  any other  | hidden                      | shown (our decision: every other UI language follows Hindi and Gujarati)
 *  any         | hidden if the user turned "Marathi names" off in Settings → Language
 *  any         | hidden on SOS, SOS active, Track, errors, forms
 */
/** The app's UI language code (18 of them). Only 'en' and 'mr' change the rule. */
export type UiLang = string;
export type MarathiContext = 'screen-title' | 'place-name' | 'greeting';

export interface MarathiPrefs {
  uiLang: UiLang;
  /** Settings → Language → "Show Marathi names". Default true. */
  showMarathiNames: boolean;
}

/** Screens where no Marathi line appears at all. Keep in sync with SPEC §3. */
export const NO_MARATHI_SCREENS = new Set([
  'SOS',
  'SOSActive',
  'Track',
  'TrackEnded',
  'AppError',
  'Login',
  'SignUp',
  'Otp',
  'ForgotPassword',
  'ResetPassword',
  'ContactEdit',
  'Medical',
  'DeleteAccount',
  'SignOut',
  'Legal',
]);

export function showMarathiLine(ctx: MarathiContext, prefs: MarathiPrefs, screen?: string): boolean {
  if (!prefs.showMarathiNames) return false;
  if (screen && NO_MARATHI_SCREENS.has(screen)) return false;
  if (ctx === 'place-name') return true;
  return prefs.uiLang === 'en';
}

/** Text for a place's second line. `nameMr` is a data gap today (SPEC §9): fall back to the Marathi kind label. */
export function placeSecondLine(place: { name: string; nameMr?: string | null }, marathiKind: string, uiLang: UiLang): string {
  if (uiLang === 'mr') return place.name;
  return place.nameMr || marathiKind;
}
