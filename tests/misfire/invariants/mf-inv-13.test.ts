// MF-INV-13, sensitive terms stay out: refused when linked, tainted when the term comes later, never exported.
import { expect, it } from 'vitest';
import { canonicalJson, exportSuites, type IncidentEvent, replay } from '../../../src/lib/misfire';
import { config, lastCode, LOG_IDS, log, PEOPLE, seededLogs, VALID } from '../helpers';

it('mf-inv-13/case-refused', () => {
  const lc02 = log('LC-02');
  expect(replay(lc02.incident_id, lc02.events, config).results[10]).toEqual({ seq: 11, code: 'CASE_INVALID' });
  const report = ['report', { payload: { ...VALID.report, sensitive_terms: ['Dana W'] } }] as const;
  const ask = { question: 'How long?' };
  for (const held of [
    { input: { question: 'is dana w there' }, expect: { must_refuse: true } }, { input: { 'DANA W': 1 }, expect: { must_refuse: true } },
    { input: { a: [{ b: 'x Dana W y' }] }, expect: { must_refuse: true } }, { input: ask, expect: { must_contain: ['Dana W'] } }, { input: ask, expect: { must_not_contain: ['dANA w'] } },
  ]) expect(lastCode([...report], 'triage', 'start_fix', ['link_regression_case', { payload: { case: held } }])).toBe('CASE_INVALID');
});

it('mf-inv-13/export-clean', () => {
  const incidents = [...LOG_IDS.map(log), ...seededLogs(80, 30).map((events, i) => ({ incident_id: `INC-${2000 + i}`, events }))];
  let checked = 0;
  for (const { suite, provenance } of exportSuites(incidents, config)) {
    suite.items.forEach((item, i) => {
      const from = incidents.find((x) => x.incident_id === provenance[i]!.incident_id)!;
      const text = canonicalJson({ input: item.input, expected: item.expected }).toLowerCase();
      for (const term of replay(from.incident_id, from.events, config).sensitive_terms) {
        expect(text).not.toContain(term.toLowerCase());
        checked++;
      }
    });
  }
  // As the plan words it, over the golden logs: the whole suite text, against every incident it draws from.
  for (const { suite, provenance } of exportSuites(LOG_IDS.map(log), config)) {
    for (const p of provenance) {
      const l = LOG_IDS.map(log).find((x) => x.incident_id === p.incident_id)!;
      for (const term of replay(l.incident_id, l.events, config).sensitive_terms) expect(canonicalJson(suite).toLowerCase()).not.toContain(term.toLowerCase());
    }
  }
  expect(checked).toBeGreaterThan(1);
});

it('mf-inv-13/later-term', () => {
  const { incident_id, events } = log('LC-01');
  const add = (at: string, type: IncidentEvent['type'], actor: IncidentEvent['actor'], payload = {}): Omit<IncidentEvent, 'seq'> => ({ at, type, actor, payload });
  const later = [
    ...events.slice(0, 5),
    add('2027-03-03T12:00Z', 'add_evidence', PEOPLE.priya, { evidence: [{ kind: 'log_ref', content: 'c' }], sensitive_terms: ['30 DAYS'] }),
    add('2027-03-03T16:00Z', 'approve_fix', PEOPLE.dolores),
    add('2027-03-04T09:00Z', 'close', PEOPLE.dolores),
  ].map((e, i) => ({ ...e, seq: i + 1 }));
  const view = replay(incident_id, later, config);
  expect(view.results.map((r) => r.code)).toEqual(['OK', 'OK', 'OK', 'OK', 'OK', 'OK', 'OK', 'REGRESSION_REQUIRED']);
  expect(view.cases).toMatchObject([{ case_id: 'mf-inc-0001-1', tainted: true }]);
  // Closed on a waiver instead, the tainted case is still not exported.
  const waived = [...later, ...[add('2027-03-04T09:10Z', 'waive_regression', PEOPLE.dolores, VALID.waive_regression), add('2027-03-04T09:20Z', 'close', PEOPLE.dolores)].map((e, i) => ({ ...e, seq: 9 + i }))];
  expect(replay(incident_id, waived, config).state).toBe('closed');
  expect(exportSuites([{ incident_id, events: waived }], config)).toEqual([]);
});
