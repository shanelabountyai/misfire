import { describe, expect, it } from 'vitest';
import { addMinutes, fromMinutes, minutesBetween, toMinutes } from '../../src/lib/misfire';
import { idiv } from '../../src/lib/misfire/time';
import { rng, thrownCode } from './helpers';

describe('time', () => {
  it.each([
    '2027-02-29T00:00Z', '2027-13-01T00:00Z', '2027-00-01T00:00Z', '2027-04-31T00:00Z', '2027-03-00T00:00Z', '2027-03-01T24:00Z', '2027-03-01T23:60Z',
    '2027-03-01T14:00', '2027-03-01T14:00:00Z', '2027-03-01 14:00Z', '1969-12-31T23:59Z', '2100-02-29T00:00Z', '2027-3-1T14:00Z', ' 2027-03-01T14:00Z', '2027-03-01T14:00Z\n', '',
  ])('BAD_TIME: %j', (t) => expect(thrownCode(() => toMinutes(t))).toBe('BAD_TIME'));
  it('BAD_TIME: not a string', () => expect(thrownCode(() => toMinutes(null as unknown as string))).toBe('BAD_TIME'));

  it('leap days that exist parse', () => {
    expect(minutesBetween('2028-02-29T00:00Z', '2028-03-01T00:00Z')).toBe(1440);
    expect(minutesBetween('2000-02-29T00:00Z', '2000-03-01T00:00Z')).toBe(1440);
  });

  it('fromMinutes undoes toMinutes, and both agree with the platform calendar, on seeded times', () => {
    const r = rng();
    const last = toMinutes('9999-12-31T23:59Z');
    for (let i = 0; i < 5000; i++) {
      const n = r.next(last + 1);
      const t = fromMinutes(n);
      expect(toMinutes(t)).toBe(n);
      expect(t).toBe(`${new Date(n * 60_000).toISOString().slice(0, 16)}Z`); // Date is allowed in a test, not in an engine
    }
  });

  it('addMinutes refuses what is not a whole number of minutes from 0 up', () => {
    for (const n of [-1, 1.5, NaN, Infinity]) expect(thrownCode(() => addMinutes('2027-03-01T14:00Z', n))).toBe('NOT_AN_INTEGER');
    for (const n of [-1, 0.5]) expect(thrownCode(() => fromMinutes(n))).toBe('NOT_AN_INTEGER');
  });
  it('a result past year 9999 is BAD_TIME', () => {
    expect(addMinutes('9999-12-31T23:58Z', 1)).toBe('9999-12-31T23:59Z');
    expect(thrownCode(() => addMinutes('9999-12-31T23:59Z', 1))).toBe('BAD_TIME');
  });
  it('idiv refuses a negative dividend, a divisor below 1 and a non-integer', () => {
    expect(idiv(7, 2)).toBe(3);
    for (const [a, b] of [[-1, 2], [1, 0], [1, -2], [1.5, 2], [1, 0.5]] as const) expect(thrownCode(() => idiv(a, b))).toBe('NOT_AN_INTEGER');
  });
});
