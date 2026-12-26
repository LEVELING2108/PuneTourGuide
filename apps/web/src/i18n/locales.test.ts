import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import i18n, { BUILT_IN_LANGUAGES, loadLanguage, READY_LANGUAGES } from './index';
import { ENGLISH_NAMES, NATIVE_NAMES } from './names';

type Tree = { [k: string]: string | Tree };

/** key → value for every string, plural suffixes folded together (languages differ in plural forms). */
function flat(t: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(t)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.set(key.replace(/_(zero|one|two|few|many|other)$/, ''), v);
    else flat(v, key).forEach((val, kk) => out.set(kk, val));
  }
  return out;
}
const vars = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

const EN = flat(en);

/** Every translation file, so a new language is checked the moment its file is added. */
const FILES = Object.entries(import.meta.glob<Tree>(['./locales/*.json', '!./locales/en.json'], { eager: true, import: 'default' })).map(
  ([path, file]) => [path.replace(/^.*\/(\w+)\.json$/, '$1'), file] as const
);

it('finds every language file, including the built-in ones', () => {
  expect(READY_LANGUAGES).toEqual(['en', ...FILES.map(([id]) => id).sort()]);
  for (const id of BUILT_IN_LANGUAGES) expect(READY_LANGUAGES).toContain(id);
});

it('names every translated language in itself, without the browser', () => {
  for (const id of READY_LANGUAGES) {
    expect(ENGLISH_NAMES[id], id).toBeTruthy();
    expect(NATIVE_NAMES[id], id).toBeTruthy();
  }
  // Marathi, Hindi and Gujarati are named in each file's own script, not left in English
  for (const [id, file] of FILES) {
    const names = (file.language as Tree).names as Tree;
    for (const code of ['mr', 'hi', 'gu']) expect(names[code], `${id} ${code}`).not.toBe(ENGLISH_NAMES[code]);
  }
});

describe.each(FILES)('%s translation', (_lang, file) => {
  const L = flat(file as Tree);

  it('has every English key, and nothing extra', () => {
    expect([...L.keys()].sort()).toEqual([...EN.keys()].sort());
  });

  it('keeps the same {{placeholders}} as English', () => {
    for (const [k, v] of EN) expect({ k, vars: vars(L.get(k) ?? '') }).toEqual({ k, vars: vars(v) });
  });

  it('keeps the Deccan Marathi decorations as they are', () => {
    expect((file as Tree).deccan).toEqual(en.deccan);
    expect((file as Tree).saved).toEqual(en.saved);
  });
});

describe('every language loads in the app', () => {
  it.each(READY_LANGUAGES.filter((id) => id !== 'en'))('%s', async (id) => {
    await loadLanguage(id);
    const t = i18n.getFixedT(id);
    // SOS text is really translated, with the number and placeholders intact
    expect(t('sos.callNow')).not.toBe(en.sos.callNow);
    expect(t('sos.callNow')).toContain('112');
    expect(t('sos.medical', { group: 'B+' })).toContain('B+');
    expect(t('home.places', { count: 3 })).toContain('3');
  });
});

/** What the app says about an emergency must match what it does (TECH_DESIGN §9.5, §9.7, §9.8). */
describe('safety wording is true', () => {
  it('English: medical info is in the account, 112 comes first', () => {
    expect(EN.get('medical.intro')).not.toMatch(/phone/i);
    expect(EN.get('contacts.intro')).toMatch(/calls 112 first/);
    expect(EN.get('signOut.sosNote')).not.toMatch(/medical/i);
  });
  it.each(FILES)('%s: signing out does not promise to keep medical info on the phone', (_id, file) => {
    const f = flat(file);
    expect(f.get('signOut.sosNote')).not.toContain(f.get('medical.title1'));
    expect(f.get('medical.intro')).toContain('SOS');
    expect(f.get('contacts.intro')).toContain('112');
  });
});
