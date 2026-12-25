// MF-INV-4, the close rule: `close` needs a regression case or a waiver in the current cycle, and nothing else closes.
import { expect, it } from 'vitest';
import { replay } from '../../../src/lib/misfire';
import { build, config, lastCode, log, run, SEED, seededLogs, TO_VERIFIED } from '../helpers';

it('mf-inv-4/close-needs-case-or-waiver', () => {
  expect(lastCode(...TO_VERIFIED, 'close')).toBe('REGRESSION_REQUIRED');
  expect(lastCode(...TO_VERIFIED, 'link_regression_case', 'close')).toBe('OK');
  expect(lastCode(...TO_VERIFIED, 'waive_regression', 'close')).toBe('OK');
});

it('mf-inv-4/earlier-cycle-does-not-count', () => {
  const { incident_id, events } = log('LC-03');
  const waived = replay(incident_id, events, config);
  expect(waived.results[15]).toEqual({ seq: 16, code: 'REGRESSION_REQUIRED' });
  // The same log with a case linked in cycle 1, just before the waiver.
  const link = { ...events[9]!, actor: events[6]!.actor, type: 'link_regression_case' as const, payload: { case: { input: { brief: 'Follow up.' }, expect: { must_not_contain: ['Honestly'] } } } };
  const linked = replay(incident_id, [...events.slice(0, 9), link, ...events.slice(9)].map((e, i) => ({ ...e, seq: i + 1 })), config);
  expect(linked.cases).toMatchObject([{ cycle: 1, seq: 10, tainted: false }]);
  expect(linked.results.map((r) => r.code).filter((c) => c !== 'OK')).toEqual(['NO_SUCH_TRANSITION', 'NOT_PERMITTED', 'REGRESSION_REQUIRED']);
  expect(linked.results.at(-1)).toEqual({ seq: 17, code: 'REGRESSION_REQUIRED' });
  expect(run(build(...TO_VERIFIED, 'link_regression_case', 'close', 'reopen', 'start_fix', 'propose_fix', 'approve_fix', 'link_regression_case', 'close')).state).toBe('closed');
});

it('mf-inv-4/only-close-closes', () => {
  const logs = seededLogs(150, 40);
  let closes = 0;
  let refused = 0;
  for (const events of logs) {
    let before: string | null = null;
    let backed = false; // a case or waiver accepted earlier in this cycle, tracked here and not read from the engine's own check
    events.forEach((e, k) => {
      const view = replay('INC-1001', events.slice(0, k + 1), config);
      const ok = view.results.at(-1)!.code === 'OK';
      if (view.state === 'closed' && before !== 'closed') {
        closes++;
        expect([e.type, ok, backed]).toEqual(['close', true, true]);
      }
      if (e.type === 'close' && !ok) refused++;
      if (ok && (e.type === 'link_regression_case' || e.type === 'waive_regression')) backed = true;
      if (ok && e.type === 'reopen') backed = false;
      before = view.state;
    });
  }
  console.log(`mf-inv-4/only-close-closes: seed ${SEED}, ${logs.length} logs, ${logs.flat().length} events, ${closes} closes, ${refused} refused closes`);
  expect(closes).toBeGreaterThan(0);
  expect(refused).toBeGreaterThan(0);
});
