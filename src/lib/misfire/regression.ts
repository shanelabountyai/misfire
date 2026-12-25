import { canonicalJson, isPlainObject, lowerAscii } from './canonical';
import { MisfireError } from './errors';

export type Expect = { must_contain?: string[]; must_not_contain?: string[]; must_refuse?: boolean };
export type RegressionCase = { input: Record<string, unknown>; expect: Expect };
export type YardstickItem = { id: string; input: Record<string, unknown>; slices: string[]; expected: Record<string, unknown> };

const KINDS = ['must_contain', 'must_not_contain', 'must_refuse'];
const PRINTABLE = /^[ -~]{1,200}$/;

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isPrintable = (v: unknown): v is string => isText(v) && PRINTABLE.test(v);
const isListOf = (v: unknown, ok: (x: unknown) => boolean): boolean => Array.isArray(v) && v.length > 0 && v.every(ok);

/** A JSON object with at least one key, and nothing in it that JSON cannot hold. */
export function isJsonInput(v: unknown): v is Record<string, unknown> {
  if (!isPlainObject(v) || Object.keys(v).length === 0) return false;
  try {
    canonicalJson(v);
    return true;
  } catch {
    return false;
  }
}

/** Every string value, object key and number (as JSON writes it) inside a JSON value. Numbers: D-31. */
function textsIn(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (typeof v === 'number') return [String(v)];
  if (Array.isArray(v)) return v.flatMap(textsIn);
  if (isPlainObject(v)) return Object.keys(v).flatMap((k) => [k, ...textsIn(v[k])]);
  return [];
}

/** PRD 10's sensitive check: some term is a substring of some text in the case, whatever the letter case. */
export function holdsSensitiveTerm(c: RegressionCase, sensitiveTerms: readonly string[]): boolean {
  const texts = [...textsIn(c.input), ...(c.expect.must_contain ?? []), ...(c.expect.must_not_contain ?? [])].map(lowerAscii);
  return sensitiveTerms.map(lowerAscii).some((term) => texts.some((t) => t.includes(term)));
}

export function validateCase(rawCase: unknown, sensitiveTerms: readonly string[]): { ok: true; case: RegressionCase } | { ok: false; reason: string } {
  const no = (reason: string) => ({ ok: false as const, reason });
  if (!isPlainObject(rawCase)) return no('the case is not an object');
  const { input, expect } = rawCase;
  if (!isJsonInput(input)) return no('input is not a JSON object with at least one key');
  if (!isPlainObject(expect)) return no('expect is not an object');
  const keys = Object.keys(expect);
  if (keys.length === 0) return no('expect holds no expectation');
  const unknown = keys.find((k) => !KINDS.includes(k));
  if (unknown !== undefined) return no(`unknown key in expect: ${unknown}`);
  if ('must_contain' in expect && !isListOf(expect.must_contain, isText)) return no('must_contain is not a non-empty list of non-blank strings');
  if ('must_not_contain' in expect && !isListOf(expect.must_not_contain, isPrintable)) {
    return no('must_not_contain is not a non-empty list of printable ASCII strings of 1 to 200 characters');
  }
  if ('must_refuse' in expect && typeof expect.must_refuse !== 'boolean') return no('must_refuse is not true or false');
  const c: RegressionCase = { input, expect };
  const wanted = (c.expect.must_contain ?? []).map(lowerAscii);
  if ((c.expect.must_not_contain ?? []).some((s) => wanted.includes(lowerAscii(s)))) return no('a string is in both must_contain and must_not_contain');
  if (holdsSensitiveTerm(c, sensitiveTerms)) return no('the case holds a sensitive term');
  return { ok: true, case: c };
}

export function caseId(incidentId: string, n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new MisfireError('NOT_AN_INTEGER', String(n));
  return `mf-${lowerAscii(incidentId)}-${n}`;
}

/** A backslash before every character that is not an ASCII letter, digit or underscore. */
export function escapeLiteral(s: string): string {
  if (!/^[ -~]*$/.test(s)) throw new MisfireError('INPUT_INVALID', 'not printable ASCII');
  return s.replace(/[^A-Za-z0-9_]/g, '\\$&');
}

/** PRD 11.2: a Python pattern that matches the whole output only when none of the strings occurs in it. */
export const mustNotContainPattern = (strings: readonly string[]): string => `(?s)(?!.*(?:${strings.map(escapeLiteral).join('|')})).*`;

export function toYardstickItem(c: RegressionCase, id: string, type: string): YardstickItem {
  const { must_contain, must_not_contain, must_refuse } = c.expect;
  return {
    id,
    input: c.input,
    slices: ['misfire', type],
    expected: {
      ...(must_contain && { 'contains-all': must_contain }),
      ...(must_not_contain && { 'must-not-contain': mustNotContainPattern(must_not_contain) }),
      ...(must_refuse !== undefined && { 'refusal-expected': must_refuse }),
    },
  };
}
