/**
 * Fonts are served with the app (not from Google Fonts): they work offline, never block the
 * first paint on a third-party server, and visitors' IPs are not sent to Google.
 * Only the subsets the app uses: Latin, plus Devanagari for Marathi and Hindi.
 * Gujarati uses Mukta Vaani (Mukta's Gujarati sibling). Each file carries its script's unicode-range
 * (added at build time, see vite.config.ts), so browsers fetch a script's file only when the page shows
 * that script, and English readers never download the Indian-script fonts.
 */
// Classic
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource/hanken-grotesk/latin-400.css';
import '@fontsource/hanken-grotesk/latin-500.css';
import '@fontsource/hanken-grotesk/latin-600.css';
import '@fontsource/hanken-grotesk/latin-700.css';
// Deccan
import '@fontsource/dm-serif-display/latin-400.css';
import '@fontsource/dm-serif-display/latin-400-italic.css';
import '@fontsource/yatra-one/latin-400.css';
import '@fontsource/yatra-one/devanagari-400.css';
// Both (Classic accent, Deccan body)
import '@fontsource/mukta/latin-400.css';
import '@fontsource/mukta/latin-500.css';
import '@fontsource/mukta/latin-600.css';
import '@fontsource/mukta/latin-700.css';
import '@fontsource/mukta/devanagari-400.css';
import '@fontsource/mukta/devanagari-500.css';
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
// Gujarati
import '@fontsource/mukta-vaani/gujarati-400.css';
import '@fontsource/mukta-vaani/gujarati-500.css';
import '@fontsource/mukta-vaani/gujarati-600.css';
import '@fontsource/mukta-vaani/gujarati-700.css';
// Tamil, Telugu, Kannada, Malayalam, Bengali (also Assamese), Odia, Punjabi (Noto Sans: built into assets/more/, so only phones that use them keep a copy)
import '@fontsource/noto-sans-tamil/tamil-400.css';
import '@fontsource/noto-sans-tamil/tamil-500.css';
import '@fontsource/noto-sans-tamil/tamil-600.css';
import '@fontsource/noto-sans-tamil/tamil-700.css';
import '@fontsource/noto-sans-telugu/telugu-400.css';
import '@fontsource/noto-sans-telugu/telugu-500.css';
import '@fontsource/noto-sans-telugu/telugu-600.css';
import '@fontsource/noto-sans-telugu/telugu-700.css';
import '@fontsource/noto-sans-kannada/kannada-400.css';
import '@fontsource/noto-sans-kannada/kannada-500.css';
import '@fontsource/noto-sans-kannada/kannada-600.css';
import '@fontsource/noto-sans-kannada/kannada-700.css';
import '@fontsource/noto-sans-malayalam/malayalam-400.css';
import '@fontsource/noto-sans-malayalam/malayalam-500.css';
import '@fontsource/noto-sans-malayalam/malayalam-600.css';
import '@fontsource/noto-sans-malayalam/malayalam-700.css';
import '@fontsource/noto-sans-bengali/bengali-400.css';
import '@fontsource/noto-sans-bengali/bengali-500.css';
import '@fontsource/noto-sans-bengali/bengali-600.css';
import '@fontsource/noto-sans-bengali/bengali-700.css';
import '@fontsource/noto-sans-oriya/oriya-400.css';
import '@fontsource/noto-sans-oriya/oriya-500.css';
import '@fontsource/noto-sans-oriya/oriya-600.css';
import '@fontsource/noto-sans-oriya/oriya-700.css';
import '@fontsource/noto-sans-gurmukhi/gurmukhi-400.css';
import '@fontsource/noto-sans-gurmukhi/gurmukhi-500.css';
import '@fontsource/noto-sans-gurmukhi/gurmukhi-600.css';
import '@fontsource/noto-sans-gurmukhi/gurmukhi-700.css';
// Urdu, Sindhi, Kashmiri (Arabic script, Naskh style: compact enough for buttons; also in assets/more/)
import '@fontsource/noto-naskh-arabic/arabic-400.css';
import '@fontsource/noto-naskh-arabic/arabic-500.css';
import '@fontsource/noto-naskh-arabic/arabic-600.css';
import '@fontsource/noto-naskh-arabic/arabic-700.css';
