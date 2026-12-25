// MF-INV-9, integers: every duration, target and remaining value is a whole number of minutes.
import { expect, it } from 'vitest';
import { clockLog } from '../../../scripts/misfire/cases';
import { addMinutes, clocks, toMinutes } from '../../../src/lib/misfire';
import { config, expectLintCatches, golden, rng, seededLogs } from '../helpers';

it('mf-inv-9/integers', () => {
  const r = rng();
  const reads = [
    ...golden.clocks.flatMap((c) => (c.input.now as string[]).map((now) => ({ ...clockLog(golden, c), now }))),
    ...seededLogs(60, 20).map((events) => {
      const last = events.map((e) => e.at).reduce((a, b) => (toMinutes(b) > toMinutes(a) ? b : a));
      return { incident_id: 'INC-1001', events, now: addMinutes(last, r.next(50000)) };
    }),
  ].map(({ incident_id, events, now }) => clocks(incident_id, events, config, now));
  const values = reads.flatMap((c) => [c.triage, c.resolution, c.loop]).flatMap((c) => (c ? [c.target_min, c.elapsed_min, c.remaining_min] : []));
  expect(values.length).toBeGreaterThan(100);
  expect(values.filter((v) => !Number.isInteger(v))).toEqual([]);
});

it('mf-inv-9/lint-floats', () => {
  expectLintCatches({
    literal: 'export const x = 1.5;',
    exponent: 'export const x = 2e-3;',
    parse: "export const x = parseFloat('1');",
    fixed: 'export const x = (n: number) => n.toFixed(2);',
    slash: 'export const x = (a: number, b: number) => a / b;',
    idiv: 'export function idiv(a: number, b: number) { return Math.floor(a / b); }', // the exception is for time.ts only
    round: 'export const x = (n: number) => Math.round(n);',
  });
});
