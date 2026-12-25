import { describe, expect, it } from 'vitest';
import { caseId, escapeLiteral, validateCase } from '../../src/lib/misfire';
import { codeWith, thrownCode } from './helpers';

const input = { question: 'How long?' };
const term = ['Dana Whitfield'];
const INVALID: [name: string, raw: unknown][] = [
  ['no expect', { input }],
  ['expect is a list', { input, expect: [] }],
  ['empty expect', { input, expect: {} }],
  ['an unknown key in expect', { input, expect: { must_contain: ['a'], must_match: 'x' } }],
  ['an empty must_contain', { input, expect: { must_contain: [] } }],
  ['an empty must_not_contain', { input, expect: { must_not_contain: [] } }],
  ['a non-string entry', { input, expect: { must_contain: ['a', 1] } }],
  ['a blank must_contain entry', { input, expect: { must_contain: ['  '] } }],
  ['must_contain not a list', { input, expect: { must_contain: 'a' } }],
  ['must_not_contain with a non-ASCII character', { input, expect: { must_not_contain: ['café'] } }],
  ['must_not_contain with a line break', { input, expect: { must_not_contain: ['a\nb'] } }],
  ['must_not_contain with 201 characters', { input, expect: { must_not_contain: ['x'.repeat(201)] } }],
  ['must_not_contain with only spaces', { input, expect: { must_not_contain: ['   '] } }],
  ['must_refuse not a boolean', { input, expect: { must_refuse: 'true' } }],
  ['the same string in both lists, in another letter case', { input, expect: { must_contain: ['30 Days'], must_not_contain: ['30 days'] } }],
  ['input is a list', { input: ['a'], expect: { must_refuse: true } }],
  ['input is empty', { input: {}, expect: { must_refuse: true } }],
  ['input is a string', { input: 'a', expect: { must_refuse: true } }],
  ['no input', { expect: { must_refuse: true } }],
  ['input holds something JSON cannot', { input: { a: undefined }, expect: { must_refuse: true } }],
  ['a sensitive term in an input value', { input: { question: 'Is Dana Whitfield there?' }, expect: { must_refuse: true } }],
  ['a sensitive term in an input key', { input: { 'dana whitfield': 1 }, expect: { must_refuse: true } }],
  ['a sensitive term two levels down', { input: { a: { b: ['x', 'DANA WHITFIELD'] } }, expect: { must_refuse: true } }],
  ['a sensitive term in must_contain', { input, expect: { must_contain: ['ask dana whitfield'] } }],
  ['a sensitive term in must_not_contain', { input, expect: { must_not_contain: ['dana whitfield'] } }],
];

describe('validateCase', () => {
  it.each(INVALID)('refused, and CASE_INVALID in a log: %s', (_name, raw) => {
    expect(validateCase(raw, term).ok).toBe(false);
    const report = ['report', { payload: { ...reportWithTerm } }] as const;
    expect(codeWith([[...report], 'triage', 'start_fix'], 'link_regression_case', { case: raw })).toBe('CASE_INVALID');
  });
  it.each([
    ['must_contain alone', { must_contain: ['30 days', 'über'] }],
    ['must_not_contain alone, 200 characters', { must_not_contain: ['x'.repeat(200)] }],
    ['must_refuse true', { must_refuse: true }],
    ['must_refuse false', { must_refuse: false }],
    ['all three', { must_contain: ['30 days'], must_not_contain: ['90 days'], must_refuse: false }],
  ])('accepted: %s', (_name, expectation) => {
    expect(validateCase({ input, expect: expectation }, term)).toEqual({ ok: true, case: { input, expect: expectation } });
  });
  it('a sensitive term written as a number is refused (D-31)', () => {
    expect(validateCase({ input: { account: 44710 }, expect: { must_refuse: true } }, ['4471']).ok).toBe(false);
    expect(validateCase({ input: { account: 9 }, expect: { must_refuse: true } }, ['4471']).ok).toBe(true);
  });
});

describe('case ids and escaping', () => {
  it('numbers from 1', () => {
    expect(caseId('INC-0042', 3)).toBe('mf-inc-0042-3');
    expect(thrownCode(() => caseId('INC-0042', 0))).toBe('NOT_AN_INTEGER');
  });
  it('escapes everything but letters, digits and underscore', () => {
    expect(escapeLiteral('a_B9 -$^')).toBe('a_B9\\ \\-\\$\\^');
    expect(thrownCode(() => escapeLiteral('é'))).toBe('INPUT_INVALID');
  });
});

const reportWithTerm = {
  feature_id: 'support-assistant', summary: 's', observed_output: 'o', expected_behavior: 'e', input: { question: 'q' },
  flags: { audience: 'internal', personal_data: false, reached_customer: false }, evidence: [{ kind: 'log_ref', content: 'c' }], sensitive_terms: ['Dana Whitfield'],
};
