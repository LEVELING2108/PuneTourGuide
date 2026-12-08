import { describe, expect, it } from 'vitest';
import i18n, { READY_LANGUAGES, RTL_LANGUAGES, textDir } from './index';

/** Every screen, view and component source (map geometry is physical on purpose). */
const SOURCES = Object.entries(
  import.meta.glob<string>(['../views/**/*.{ts,tsx}', '../screens/**/*.{ts,tsx}', '../components/**/*.{ts,tsx}', '!**/*.test.{ts,tsx}', '!../components/map/**'], {
    query: '?raw',
    import: 'default',
    eager: true,
  })
);

/** Inline styles that would not mirror for right-to-left languages. */
const PHYSICAL = [
  /(?<![\w-])(left|right): (["'`\d-]|[a-zA-Z_$][\w.$]*[,\s}])/,
  /textAlign: (["'])(left|right)\1/,
  /\b(border|margin|padding)(Left|Right)/,
  /\b(padding|margin): (["'])[^"' ]+ ([^"' ]+) [^"' ]+ (?!\3\2)[^"' ]+\2/,
];

describe('right-to-left layout', () => {
  it('uses start/end instead of left/right in inline styles', () => {
    expect(SOURCES.length).toBeGreaterThan(50);
    const found = SOURCES.flatMap(([file, src]) =>
      src
        .split('\n')
        .map((line, i) => ({ line, i }))
        .filter(({ line }) => /style=\{\{|style: \{/.test(line) && PHYSICAL.some((re) => re.test(line)))
        .map(({ i }) => `${file.replace('../', 'src/')}:${i + 1}`)
    );
    expect(found).toEqual([]);
  });

  it('is right to left only for a translated RTL language', () => {
    for (const id of [...READY_LANGUAGES, ...RTL_LANGUAGES]) {
      expect(textDir(id), id).toBe(RTL_LANGUAGES.includes(id) && READY_LANGUAGES.includes(id) ? 'rtl' : 'ltr');
    }
  });

  it('sets <html dir> when the language changes', async () => {
    document.documentElement.dir = 'rtl';
    await i18n.changeLanguage('en');
    expect(document.documentElement.dir).toBe('ltr');
  });
});
