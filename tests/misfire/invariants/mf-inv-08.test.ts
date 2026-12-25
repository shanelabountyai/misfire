// MF-INV-8, clocks are pure and monotone.
import { expect, it } from 'vitest';
import { clockLog } from '../../../scripts/misfire/cases';
import { addMinutes, type Clock, clocks, type Clocks, toMinutes } from '../../../src/lib/misfire';
import { config, golden, LOG_IDS, log, seededLogs, thrownCode } from '../helpers';

const NAMES = ['triage', 'resolution', 'loop'] as const;
const LADDER = [0, 1, 59, 60, 239, 240, 241, 1440, 1441, 2880, 2881, 4320, 10081, 20161, 400000];
const latest = (events: { at: string }[]) => events.map((e) => e.at).reduce((a, b) => (toMinutes(b) > toMinutes(a) ? b : a));

/** The clocks of every golden log and prefix, and of seeded logs, at a ladder of times from the latest event onward. */
function* ladders(): Generator<Clocks[]> {
  const logs = [...LOG_IDS.map(log).flatMap(({ incident_id, events }) => events.map((_, k) => ({ incident_id, events: events.slice(0, k + 1) }))), clockLog(golden, golden.clocks.find((c) => c.id === 'CK-08')!),
    ...seededLogs(60, 20).map((events) => ({ incident_id: 'INC-1001', events }))];
  for (const { incident_id, events } of logs) yield LADDER.map((n) => clocks(incident_id, events, config, addMinutes(latest(events), n)));
}

it('mf-inv-8/now-before-event', () => {
  const { incident_id, events } = log('LC-04');
  const first3 = events.slice(0, 3); // seq 2, at 08:10, was rejected and is the latest time; seq 3 is earlier
  expect(thrownCode(() => clocks(incident_id, first3, config, '2027-03-22T08:05Z'))).toBe('NOW_BEFORE_EVENT');
  expect(thrownCode(() => clocks(incident_id, first3, config, '2027-03-22T08:10Z'))).toBe('nothing thrown');
  for (const l of LOG_IDS.map(log)) {
    const now = addMinutes('2027-01-01T00:00Z', toMinutes(latest(l.events)) - toMinutes('2027-01-01T00:00Z') - 1);
    expect(thrownCode(() => clocks(l.incident_id, l.events, config, now))).toBe('NOW_BEFORE_EVENT');
  }
});

it('mf-inv-8/elapsed-monotone', () => {
  for (const reads of ladders()) for (const name of NAMES) {
    const elapsed = reads.map((r) => r[name]?.elapsed_min ?? -1);
    expect(elapsed).toEqual([...elapsed].sort((a, b) => a - b));
  }
});

it('mf-inv-8/stopped-stays', () => {
  const seen = new Set<string>();
  for (const reads of ladders()) for (const name of NAMES) {
    const first = reads[0]![name] as Clock | null;
    if (!first || !['met', 'missed', 'cancelled'].includes(first.status)) continue;
    seen.add(first.status);
    for (const r of reads) expect(r[name]).toEqual(first);
  }
  expect([...seen].sort()).toEqual(['cancelled', 'met', 'missed']);
});

it('mf-inv-8/boundary', () => {
  const { incident_id, events } = log('LC-01');
  const at = (now: string) => clocks(incident_id, events.slice(0, 1), config, now).triage;
  expect(at('2027-03-01T18:00Z')).toMatchObject({ status: 'at_risk', elapsed_min: 240, target_min: 240 });
  expect(at('2027-03-01T18:01Z')).toMatchObject({ status: 'breached', elapsed_min: 241, target_min: 240 });
});
