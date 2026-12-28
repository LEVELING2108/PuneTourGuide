import { describe, expect, it } from 'vitest';
import { sentence } from './text';

describe('Kaach sentence case', () => {
  it('lowers a label but keeps XP, Pune and AM / PM', () => {
    expect(sentence('NEXT · 10:45 AM')).toBe('Next · 10:45 AM');
    expect(sentence('NEXT · 2:00 PM')).toBe('Next · 2:00 PM');
    expect(sentence('AREAS AROUND PUNE')).toBe('Areas around Pune');
    expect(sentence('+40 XP TODAY')).toBe('+40 XP today');
  });
});
