import { MisfireError } from './errors';

const TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})Z$/;
const MIN_PER_DAY = 1440;
const DAYS_PER_ERA = 146097; // 400 civil years
const EPOCH_SHIFT = 719468; // days from 0000-03-01 to 1970-01-01

/** The one permitted division: a floored quotient of non-negative integers. */
export function idiv(a: number, b: number): number {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b <= 0) throw new MisfireError('NOT_AN_INTEGER', `idiv(${a}, ${b})`);
  return Math.floor(a / b);
}

const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysInMonth = (y: number, m: number): number => (m === 2 ? (isLeap(y) ? 29 : 28) : m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31);

// Civil dates by integer arithmetic, with the year shifted to start in March so a leap day is the year's last.
function daysFromCivil(y: number, m: number, d: number): number {
  const year = m <= 2 ? y - 1 : y;
  const era = idiv(year, 400);
  const yearOfEra = year - era * 400;
  const dayOfYear = idiv(153 * (m > 2 ? m - 3 : m + 9) + 2, 5) + d - 1;
  return era * DAYS_PER_ERA + yearOfEra * 365 + idiv(yearOfEra, 4) - idiv(yearOfEra, 100) + dayOfYear - EPOCH_SHIFT;
}

function civilFromDays(days: number): [y: number, m: number, d: number] {
  const z = days + EPOCH_SHIFT;
  const era = idiv(z, DAYS_PER_ERA);
  const doe = z - era * DAYS_PER_ERA;
  const yearOfEra = idiv(doe - idiv(doe, 1460) + idiv(doe, 36524) - idiv(doe, 146096), 365);
  const dayOfYear = doe - (365 * yearOfEra + idiv(yearOfEra, 4) - idiv(yearOfEra, 100));
  const mp = idiv(5 * dayOfYear + 2, 153);
  const m = mp < 10 ? mp + 3 : mp - 9;
  return [yearOfEra + era * 400 + (m <= 2 ? 1 : 0), m, dayOfYear - idiv(153 * mp + 2, 5) + 1];
}

/** Minutes since 1970-01-01T00:00Z. Nothing is normalised: a time that is not exactly in the PRD's form throws. */
export function toMinutes(t: string): number {
  const p = typeof t === 'string' ? TIME.exec(t) : null;
  if (!p) throw new MisfireError('BAD_TIME', String(t));
  const [y, m, d, h, min] = p.slice(1).map(Number) as [number, number, number, number, number];
  if (y < 1970 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m) || h > 23 || min > 59) throw new MisfireError('BAD_TIME', t);
  return daysFromCivil(y, m, d) * MIN_PER_DAY + h * 60 + min;
}

const LAST_MINUTE = toMinutes('9999-12-31T23:59Z');
const pad = (n: number, width: number): string => String(n).padStart(width, '0');

export function fromMinutes(n: number): string {
  if (!Number.isInteger(n) || n < 0) throw new MisfireError('NOT_AN_INTEGER', String(n));
  if (n > LAST_MINUTE) throw new MisfireError('BAD_TIME', `${n} minutes is past year 9999`);
  const [y, m, d] = civilFromDays(idiv(n, MIN_PER_DAY));
  const rest = n % MIN_PER_DAY;
  return `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}T${pad(idiv(rest, 60), 2)}:${pad(rest % 60, 2)}Z`;
}

export const minutesBetween = (a: string, b: string): number => toMinutes(b) - toMinutes(a);

export function addMinutes(t: string, n: number): string {
  if (!Number.isInteger(n) || n < 0) throw new MisfireError('NOT_AN_INTEGER', String(n));
  return fromMinutes(toMinutes(t) + n);
}
