import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import gu from './locales/gu.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';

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

describe.each([
  ['mr', mr],
  ['hi', hi],
  ['gu', gu],
] as const)('%s translation', (_lang, file) => {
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
