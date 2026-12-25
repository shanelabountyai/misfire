// MF-INV-1, append-only: no engine mutates its inputs or edits an event, and a prefix replays to the state after that prefix.
import { expect, it } from 'vitest';
import { diff, run } from '../../../scripts/misfire/cases';
import * as misfire from '../../../src/lib/misfire';
import { clone, config, deepFreeze, everyCase, golden, seededLogs } from '../helpers';

it('mf-inv-1/inputs-frozen', () => {
  const frozenConfig = deepFreeze(clone(config));
  const frozenGolden = deepFreeze(clone(golden));
  for (const { family, c } of everyCase) {
    const same = frozenGolden[family].find((x) => x.id === c.id)!;
    expect([c.id, diff(c.expected, run(family, same, frozenGolden, frozenConfig))]).toEqual([c.id, []]);
  }
  expect(frozenGolden).toEqual(golden);
  expect(frozenConfig).toEqual(config);
});

it('mf-inv-1/prefix-consistency', () => {
  const logs = [
    ...golden.lifecycle.map((c) => ({ ...(c.input as { incident_id: string; events: misfire.IncidentEvent[] }), states: (c.expected as { states: (string | null)[] }).states })),
    ...seededLogs(20, 25).map((events) => ({ incident_id: 'INC-1001', events, states: undefined })),
  ];
  for (const { incident_id, events, states } of logs) {
    const full = misfire.replay(incident_id, events, config).results;
    for (let k = 1; k <= events.length; k++) {
      const prefix = misfire.replay(incident_id, events.slice(0, k), config);
      expect(prefix.results).toEqual(full.slice(0, k));
      if (states) expect(prefix.state).toBe(states[k - 1]);
    }
  }
});

it('mf-inv-1/no-mutating-export', () => {
  const names = Object.keys(misfire);
  expect(names).toContain('replay');
  expect(names.filter((n) => /^(edit|update|delete|remove)/i.test(n))).toEqual([]);
});
