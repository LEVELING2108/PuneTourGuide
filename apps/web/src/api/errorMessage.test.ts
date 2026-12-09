import { afterAll, describe, expect, it } from 'vitest';
import en from '../i18n/locales/en.json';
import gu from '../i18n/locales/gu.json';
import hi from '../i18n/locales/hi.json';
import mr from '../i18n/locales/mr.json';
import i18n, { loadLanguage } from '../i18n';
import { ApiError } from './client';

const FILES = { mr, hi, gu } as const;
type Lang = keyof typeof FILES;
const LANGS: Lang[] = ['mr', 'hi', 'gu'];

async function use(lang: string) {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
}

/** Every code the server can send, with the details it sends alongside. */
const CODES: [string, number, unknown?][] = [
  ['RATE_LIMITED', 429],
  ['VALIDATION_FAILED', 400, [{ path: 'name', message: 'Required' }]],
  ['UNAUTHORIZED', 401],
  ['INVALID_CREDENTIALS', 401],
  ['FORBIDDEN', 403],
  ['NOT_FOUND', 404],
  ['PLACE_NOT_FOUND', 404],
  ['USER_NOT_FOUND', 404],
  ['STOP_NOT_FOUND', 404],
  ['CONTACT_NOT_FOUND', 404],
  ['TRIP_NOT_FOUND', 404],
  ['SPOT_NOT_FOUND', 404],
  ['SOS_NOT_FOUND', 404],
  ['RUN_NOT_FOUND', 404],
  ['ROUTE_NOT_FOUND', 404],
  ['PACK_NOT_FOUND', 404],
  ['DAY_NOT_FOUND', 404],
  ['CONTACT_EXISTS', 409],
  ['CONTACT_LIMIT', 409, { max: 5 }],
  ['PRIMARY_REQUIRED', 400],
  ['NO_CONTACTS', 409],
  ['TEST_ALERT_LIMIT', 429, { max: 3 }],
  ['EMAIL_TAKEN', 409],
  ['SESSION_TAKEN', 409],
  ['RUN_ENDED', 409],
  ['RUN_BUSY', 409],
  ['DAY_EMPTY', 400, { day: 2 }],
  ['PHONE_INVALID', 400],
  ['OTP_EXPIRED', 400],
  ['OTP_TOO_MANY', 429],
  ['OTP_LIMIT', 429],
  ['OTP_COOLDOWN', 429, { seconds: 30 }],
  ['RESET_INVALID', 400],
  ['GOOGLE_TOKEN_INVALID', 400],
  ['GOOGLE_NOT_CONFIGURED', 503],
  ['IMAGE_INVALID', 400],
  ['IMAGE_REQUIRED', 415],
  ['ROUTING_UNAVAILABLE', 503],
];

afterAll(() => i18n.changeLanguage('en'));

describe('API errors in English', () => {
  it('keep the server message exactly', async () => {
    await use('en');
    const e = new ApiError(409, 'ALREADY_IN_PLAN', 'Shaniwar Wada is already in your plan for Saturday', {
      place: 'Shaniwar Wada',
      weekday: 'Saturday',
    });
    expect(e.message).toBe('Shaniwar Wada is already in your plan for Saturday');
    expect(e.serverMessage).toBe(e.message);
  });
});

describe.each(LANGS)('API errors in %s', (lang) => {
  const f = FILES[lang].apiError;

  it.each(CODES)('%s is translated', async (code, status, details) => {
    await use(lang);
    const e = new ApiError(status, code, 'English text from the server', details);
    expect(e.message).not.toBe('English text from the server');
    expect(e.message).not.toMatch(/{{|}}/);
    expect(e.serverMessage).toBe('English text from the server');
  });

  it('fills in numbers', async () => {
    await use(lang);
    expect(new ApiError(409, 'CONTACT_LIMIT', 'x', { max: 5 }).message).toBe(f.CONTACT_LIMIT.replace('{{max}}', '5'));
    expect(new ApiError(429, 'OTP_COOLDOWN', 'x', { seconds: 30 }).message).toBe(f.OTP_COOLDOWN.replace('{{seconds}}', '30'));
    expect(new ApiError(400, 'OTP_WRONG', 'x', { left: 1 }).message).toBe(f.OTP_WRONG_one.replace('{{count}}', '1'));
    expect(new ApiError(400, 'OTP_WRONG', 'x', { left: 3 }).message).toBe(f.OTP_WRONG_other.replace('{{count}}', '3'));
    expect(new ApiError(400, 'OTP_WRONG', 'x', { left: 0 }).message).toBe(f.OTP_WRONG_LAST);
  });

  it('names the place and the weekday', async () => {
    await use(lang);
    const msg = new ApiError(409, 'ALREADY_IN_PLAN', 'x', { place: 'Shaniwar Wada', placeMr: 'शनिवार वाडा', weekday: 'Saturday' }).message;
    expect(msg).toContain(lang === 'mr' ? 'शनिवार वाडा' : 'Shaniwar Wada');
    expect(msg).not.toContain('Saturday');
  });

  it('session codes share one message', async () => {
    await use(lang);
    for (const code of ['REFRESH_MISSING', 'REFRESH_INVALID', 'REFRESH_EXPIRED', 'REFRESH_REUSED']) {
      expect(new ApiError(401, code, 'x').message).toBe(f.SESSION_EXPIRED);
    }
    expect(new ApiError(401, 'TOKEN_INVALID', 'x').message).toBe(f.UNAUTHORIZED);
  });

  it('falls back safely', async () => {
    await use(lang);
    const tr = FILES[lang].auth;
    // A message that needs a value the server did not send (an older server): its English text
    expect(new ApiError(409, 'CONTACT_LIMIT', 'You can have up to 5 emergency contacts').message).toBe('You can have up to 5 emergency contacts');
    // A code the app does not know yet: its English text
    expect(new ApiError(400, 'SOMETHING_NEW', 'A new server message').message).toBe('A new server message');
    // Our own problems: "Something went wrong"
    expect(new ApiError(500, 'INTERNAL', 'Something went wrong').message).toBe(tr.genericError);
    expect(new ApiError(502, 'HTTP_502', 'Something went wrong').message).toBe(tr.genericError);
    expect(new ApiError(403, 'ORIGIN_NOT_ALLOWED', 'This site may not call the API').message).toBe(tr.genericError);
    expect(new ApiError(0, 'OFFLINE', 'You seem to be offline').message).toBe(tr.offline);
  });
});

it('the English file matches the server wording for each code', () => {
  expect(en.apiError.OTP_EXPIRED).toBe('This code has expired. Ask for a new one.');
  expect(en.apiError.RESET_INVALID).toBe('This link has expired or was already used. Ask for a new one.');
});
