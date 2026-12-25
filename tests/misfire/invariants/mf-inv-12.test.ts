// MF-INV-12, export validity: Yardstick's rules as PRD 11.1 states them. Yardstick itself is not run here.
import { expect, it } from 'vitest';
import { exportSuites, mustNotContainPattern, replay } from '../../../src/lib/misfire';
import { build, config, golden, LOG_IDS, log, seededLogs } from '../helpers';

const incidents = [...LOG_IDS.map(log), ...seededLogs(80, 30).map((events, i) => ({ incident_id: `INC-${2000 + i}`, events }))];
const exported = exportSuites(incidents, config);
const ex01 = exportSuites(['LC-01', 'LC-02', 'LC-03', 'LC-04'].map(log), config);
const view = (id: string) => {
  const i = incidents.find((x) => x.incident_id === id)!;
  return replay(i.incident_id, i.events, config);
};
const keys = (o: object) => Object.keys(o).sort();

it('mf-inv-12/yardstick-rules', () => {
  expect(exported.flatMap((e) => e.suite.items).length).toBeGreaterThan(ex01.flatMap((e) => e.suite.items).length);
  for (const { suite } of [...exported, ...ex01]) {
    expect(keys(suite)).toEqual(['description', 'items', 'name', 'scorers']);
    const scorerKeys = suite.scorers.map((s) => (s.key ?? s.name) as string);
    for (const k of scorerKeys) expect(k).toMatch(/^[A-Za-z0-9_.+-]+$/);
    const ids = suite.items.map((i) => i.id);
    expect(ids.every((id) => id.trim() !== '')).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of suite.items) {
      expect(keys(item)).toEqual(['expected', 'id', 'input', 'slices']);
      expect(keys(item.expected).length).toBeGreaterThan(0);
      for (const k of keys(item.expected)) expect(scorerKeys).toContain(k);
    }
  }
});

it('mf-inv-12/closed-only', () => {
  for (const p of exported.flatMap((e) => e.provenance)) expect([p.incident_id, view(p.incident_id).state]).toEqual([p.incident_id, 'closed']);
  expect(incidents.some((i) => view(i.incident_id).state !== 'closed' && view(i.incident_id).cases.length > 0)).toBe(true); // there was something to leave out
  const from = ex01.flatMap((e) => e.provenance.map((p) => p.incident_id));
  expect(from).toEqual(['INC-0001', 'INC-0002']);
});

it('mf-inv-12/trace', () => {
  for (const { suite, provenance } of exported) {
    expect(provenance.map((p) => p.case_id)).toEqual(suite.items.map((i) => i.id));
    for (const p of provenance) {
      const { events } = incidents.find((i) => i.incident_id === p.incident_id)!;
      expect(events[p.seq - 1]!.type).toBe('link_regression_case');
      expect(view(p.incident_id).results[p.seq - 1]).toEqual({ seq: p.seq, code: 'OK' });
      expect(p.closed_at).toBe(view(p.incident_id).facts.ended_at);
    }
  }
});

it('mf-inv-12/pattern-compiles', () => {
  const lists = [
    ...golden.export.flatMap((c) => (c.input.must_not_contain ? [c.input.must_not_contain as string[]] : [])),
    ['90 days'], ['a|b', '(x)', '[y]*', '$5.00?', '^z', 'back\\slash', '{1,2}', '-_-', '"quoted"', '/path/#frag~`!%&=<>,;:'],
  ];
  for (const strings of lists) {
    const pattern = mustNotContainPattern(strings);
    expect(pattern.startsWith('(?s)')).toBe(true);
    const whole = new RegExp(`^(?:${pattern.slice(4)})$`, 'si'); // a stand-in for Python's fullmatch
    expect(whole.test('A clean answer.\nOver two lines.')).toBe(true);
    for (const s of strings) expect([s, whole.test(`First line.\nthen ${s.toUpperCase()} here\nlast`)]).toEqual([s, false]);
  }
});

it('a closed incident whose cases sit in two cycles exports both, each with its own cycle', () => {
  const again = build('report', 'triage', 'start_fix', 'propose_fix', 'approve_fix', 'link_regression_case', 'close', 'reopen', 'start_fix', 'propose_fix', 'approve_fix', 'waive_regression', 'link_regression_case', 'close');
  const [suite] = exportSuites([{ incident_id: 'INC-1001', events: again }], config);
  expect(suite!.provenance).toMatchObject([{ case_id: 'mf-inc-1001-1', cycle: 1, seq: 6 }, { case_id: 'mf-inc-1001-2', cycle: 2, seq: 13 }]);
  expect(exportSuites([{ incident_id: 'INC-1001', events: again.slice(0, 8) }], config)).toEqual([]); // reopened: out of the export
});
