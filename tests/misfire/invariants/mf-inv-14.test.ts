// MF-INV-14, the assist never decides.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { clocks, exportSuites, FakeModel, replay, route, severityFloor, suggestType } from '../../../src/lib/misfire';
import { config, golden } from '../helpers';

const source = (f: string) => readFileSync(`src/lib/misfire/${f}`, 'utf8');

it('mf-inv-14/no-assist-argument', () => {
  // The parameters are exactly the plan's, and no deciding module can name a suggestion.
  expect([replay.length, severityFloor.length, route.length, clocks.length, exportSuites.length]).toEqual([3, 2, 2, 4, 2]);
  for (const f of ['lifecycle.ts', 'classify.ts', 'routing.ts', 'clocks.ts', 'export.ts', 'regression.ts']) expect([f, /assist['"]|Suggest|ModelPort/i.test(source(f))]).toEqual([f, false]);
});

it('mf-inv-14/source-fake', () => {
  const fake = new FakeModel(config);
  const answers = golden.assist.flatMap((c) => [true, false].map((on) => suggestType(c.input.text as string, config, fake, on)));
  answers.push(suggestType('wrong', config, { suggest: () => { throw new Error('down'); } }, true));
  expect(new Set(answers.map((a) => a.source))).toEqual(new Set(['fake']));
  expect(new Set(answers.map((a) => a.fallback))).toEqual(new Set([true, false]));
});

it('mf-inv-14/no-provider', () => {
  const files = readdirSync('src/lib/misfire', { recursive: true }) as string[];
  expect(files.length).toBeGreaterThan(0);
  for (const f of files) expect([f, /anthropic|openai|api_?key/i.test(source(f))]).toEqual([f, false]);
});
