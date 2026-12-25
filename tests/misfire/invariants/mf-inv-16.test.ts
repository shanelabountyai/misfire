// MF-INV-16, evidence: no report without it, and the count never falls.
import { expect, it } from 'vitest';
import { replay } from '../../../src/lib/misfire';
import { build, codeWith, config, LOG_IDS, log, run, seededLogs, VALID } from '../helpers';

it('mf-inv-16/report-needs-evidence', () => {
  const lc05 = log('LC-05');
  expect(replay(lc05.incident_id, lc05.events.slice(0, 1), config)).toMatchObject({ state: null, evidence_count: 0, results: [{ code: 'EVIDENCE_REQUIRED' }] });
  expect(run(build(['report', { payload: Object.fromEntries(Object.entries(VALID.report).filter(([k]) => k !== 'evidence')) }]))).toMatchObject({ state: null, results: [{ code: 'EVIDENCE_REQUIRED' }] });
  expect([codeWith(['report'], 'add_evidence', { evidence: [] }), codeWith(['report'], 'add_evidence', { evidence: undefined })]).toEqual(['EVIDENCE_REQUIRED', 'EVIDENCE_REQUIRED']);
});

it('mf-inv-16/count-monotone', () => {
  for (const { incident_id, events } of [...LOG_IDS.map(log), ...seededLogs(40, 25).map((e) => ({ incident_id: 'INC-1001', events: e }))]) {
    const counts = events.map((_, k) => replay(incident_id, events.slice(0, k + 1), config).evidence_count);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
  }
});
