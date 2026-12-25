// MF-INV-2, deterministic: byte-identical canonical JSON on every run and under every key order.
import { expect, it } from 'vitest';
import { type Golden, run } from '../../../scripts/misfire/cases';
import { canonicalJson, type ConfigDocs, exportSuites, loadConfig } from '../../../src/lib/misfire';
import { config, docs, everyCase, golden, log, rng } from '../helpers';

const text = (g: Golden, cfg = config) => everyCase.map(({ family, c }) => canonicalJson(run(family, g[family].find((x) => x.id === c.id)!, g, cfg)));

function reorder(v: unknown, order: (keys: string[]) => string[]): unknown {
  if (Array.isArray(v)) return v.map((x) => reorder(x, order));
  if (typeof v !== 'object' || v === null) return v;
  return Object.fromEntries(order(Object.keys(v)).map((k) => [k, reorder((v as Record<string, unknown>)[k], order)]));
}

it('mf-inv-2/twice-identical', () => expect(text(golden)).toEqual(text(golden)));

it('mf-inv-2/key-shuffle', () => {
  const r = rng();
  const shuffle = (keys: string[]) => {
    const left = [...keys];
    return keys.map(() => left.splice(r.next(left.length), 1)[0]!);
  };
  const want = text(golden);
  for (const order of [(k: string[]) => [...k].reverse(), shuffle, shuffle, shuffle]) {
    const g = reorder(golden, order) as Golden;
    expect(JSON.stringify(g)).not.toBe(JSON.stringify(golden));
    expect(text(g, loadConfig(reorder(docs, order) as ConfigDocs))).toEqual(want);
  }
});

it('mf-inv-2/export-order', () => {
  const permutations = <T>(xs: T[]): T[][] => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => permutations(xs.filter((_, j) => j !== i)).map((p) => [x, ...p])));
  const outputs = permutations(['LC-01', 'LC-02', 'LC-03', 'LC-04']).map((ids) => canonicalJson(exportSuites(ids.map(log), config)));
  expect(outputs).toHaveLength(24);
  expect(new Set(outputs).size).toBe(1);
});
