// MF-INV-3, one code per event, in the stated precedence; a rejected event changes only its own entry in `results`.
import { expect, it } from 'vitest';
import { replay, type ResultCode } from '../../../src/lib/misfire';
import { build, config, golden, LOG_IDS, log, PEOPLE, run, T0, TO_VERIFIED } from '../helpers';

// Transcribed from PRD 7.5, not imported.
const CLOSED_SET = [
  'OUT_OF_ORDER', 'NO_SUCH_TRANSITION', 'NOT_PERMITTED', 'MISSING_FIELD', 'EVIDENCE_REQUIRED', 'SEVERITY_BELOW_FLOOR', 'OVERRIDE_REASON_REQUIRED', 'SELF_APPROVAL', 'CASE_INVALID',
  'REGRESSION_REQUIRED', 'OK',
];

it('mf-inv-3/one-code', () => {
  const seen = new Set<string>();
  for (const id of LOG_IDS) {
    const { incident_id, events } = log(id);
    const { results } = replay(incident_id, events, config);
    expect(results.map((r) => r.seq)).toEqual(events.map((e) => e.seq));
    for (const r of results) {
      expect(Object.keys(r).sort()).toEqual(['code', 'seq']);
      expect(CLOSED_SET).toContain(r.code);
      seen.add(r.code);
    }
  }
  expect([...seen].sort()).toEqual([...CLOSED_SET].sort()); // the golden logs show every code at least once
});

it('mf-inv-3/rejected-changes-nothing', () => {
  let removed = 0;
  for (const c of golden.lifecycle) {
    const { incident_id, events } = log(c.id);
    const full = replay(incident_id, events, config);
    for (const { seq, code } of full.results) {
      if (code === 'OK') continue;
      removed++;
      const without = replay(incident_id, events.filter((e) => e.seq !== seq).map((e, i) => ({ ...e, seq: i + 1 })), config);
      // Renumbering moves the `seq` a case or waiver records; put it back before comparing (D-32).
      const back = <T extends { seq: number }>(x: T): T => ({ ...x, seq: x.seq >= seq ? x.seq + 1 : x.seq });
      expect({ ...without, cases: without.cases.map(back), waiver: without.waiver && back(without.waiver), results: without.results.map(back) })
        .toEqual({ ...full, results: full.results.filter((r) => r.seq !== seq) });
    }
  }
  expect(removed).toBe(golden.lifecycle.flatMap((c) => (c.expected as { codes: string[] }).codes).filter((x) => x !== 'OK').length);
});

it('mf-inv-3/precedence', () => {
  const leaked = { type: 'leaked', severity: 'S4', owner: { id: 'u-aiko', team: 'support-ai' } }; // below the floor, and off the routed team
  const early = '2027-05-01T00:00Z';
  // Each last event fails the check named first and also the one named second.
  const rows: [first: ResultCode, second: ResultCode, events: Parameters<typeof build>][] = [
    ['OUT_OF_ORDER', 'NO_SUCH_TRANSITION', ['report', ['close', { at: early }]]],
    ['NO_SUCH_TRANSITION', 'NOT_PERMITTED', ['report', ['close', { actor: PEOPLE.priya }]]],
    ['NOT_PERMITTED', 'MISSING_FIELD', ['report', ['triage', { actor: PEOPLE.priya, payload: {} }]]],
    ['MISSING_FIELD', 'EVIDENCE_REQUIRED', [['report', { payload: { summary: 'only a summary', evidence: [] } }]]],
    ['SEVERITY_BELOW_FLOOR', 'OVERRIDE_REASON_REQUIRED', ['report', ['triage', { payload: leaked }]]],
    // The pairs below are not neighbours in the list: their neighbours belong to different events and cannot fail together.
    ['MISSING_FIELD', 'SEVERITY_BELOW_FLOOR', ['report', ['triage', { payload: { ...leaked, override_reason: '' } }]]],
    ['MISSING_FIELD', 'OVERRIDE_REASON_REQUIRED', ['report', 'triage', ['reassign', { payload: { owner: { id: 'u-x', team: 'brand' }, override_reason: ' ' } }]]],
    ['MISSING_FIELD', 'SELF_APPROVAL', [...TO_VERIFIED, ['waive_regression', { actor: { ...PEOPLE.aiko, role: 'approver' }, payload: {} }]]],
    ['NOT_PERMITTED', 'CASE_INVALID', [...TO_VERIFIED, ['link_regression_case', { actor: PEOPLE.priya, payload: { case: {} } }]]],
    ['NOT_PERMITTED', 'REGRESSION_REQUIRED', [...TO_VERIFIED, ['close', { actor: PEOPLE.tomasz }]]],
    ['OUT_OF_ORDER', 'REGRESSION_REQUIRED', [...TO_VERIFIED, ['close', { at: T0 }]]],
  ];
  for (const [first, second, events] of rows) expect([first, second, run(build(...events)).results.at(-1)!.code]).toEqual([first, second, first]);
});
