const START = '\u2066';
const END = '\u2069';
const TIME = String.raw`\d{1,2}(?::\d{2})?\s?[AP]M`;
const NUMBER = String.raw`\d[\d.,]*`;
/** A piece already wrapped, a time or a range of times, or a number (or range) with its unit. */
const PIECES = new RegExp(`${START}[^${END}]*${END}|${TIME}(?:\\s?[–-]\u200b?\\s?${TIME})*|[+±~]?${NUMBER}(?:\\s?[–-]\\s?${NUMBER})?\\s?(?:XP|KB|MB|GB|km|m)\\b`, 'gi');

/**
 * Keeps a number and its unit in order inside right-to-left text: "72 KB", "11:30 AM", "+30 XP".
 * Without it, Urdu, Sindhi and Kashmiri show "KB 72". The marks are invisible (Unicode isolates).
 */
export const isolateUnits = (s: string) => s.replace(PIECES, (m) => (m.startsWith(START) ? m : `${START}${m}${END}`));
