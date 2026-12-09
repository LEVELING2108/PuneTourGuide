/**
 * Language names, kept here rather than asked of the browser: Chrome has no data for some Indian
 * languages (Odia, Nepali, Assamese, Maithili, Konkani) and falls back to English.
 */

/** English name of every language the app lists, ready or coming soon. */
export const ENGLISH_NAMES: Record<string, string> = {
  en: 'English', mr: 'Marathi', hi: 'Hindi', gu: 'Gujarati',
  as: 'Assamese', bn: 'Bengali', brx: 'Bodo', doi: 'Dogri', kn: 'Kannada', ks: 'Kashmiri', kok: 'Konkani',
  mai: 'Maithili', ml: 'Malayalam', mni: 'Manipuri', ne: 'Nepali', or: 'Odia', pa: 'Punjabi', sa: 'Sanskrit',
  sat: 'Santali', sd: 'Sindhi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu',
};

/** Each translated language's name in itself (CLDR). Languages still coming soon use the English name. */
export const NATIVE_NAMES: Record<string, string> = {
  en: 'English', mr: 'मराठी', hi: 'हिन्दी', gu: 'ગુજરાતી',
  ta: 'தமிழ்', te: 'తెలుగు', kn: 'ಕನ್ನಡ', ml: 'മലയാളം', bn: 'বাংলা', or: 'ଓଡ଼ିଆ',
  pa: 'ਪੰਜਾਬੀ', ne: 'नेपाली', as: 'অসমীয়া', kok: 'कोंकणी', mai: 'मैथिली',
  ur: 'اردو', sd: 'سنڌي', ks: 'کٲشُر',
};

/** English name of a language, or its code if unknown. */
export const englishName = (code: string) => ENGLISH_NAMES[code] ?? code;

/** A language's name in itself, else its English name. */
export const nativeName = (code: string) => NATIVE_NAMES[code] ?? englishName(code);
