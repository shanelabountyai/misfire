// MF-INV-10, purity: the engines import only each other and zod, and read no clock, chance, environment, network or database.
import { expect, it } from 'vitest';
import { expectLintCatches, lint } from '../helpers';

it('mf-inv-10/lint-clean', () => {
  const { ok, output } = lint();
  expect(output).toMatch(/misfire:lint: [1-9]\d* files under src\/lib\/misfire, 0 problems/);
  expect(ok).toBe(true);
});

it('mf-inv-10/lint-catches', () => {
  expectLintCatches({
    'new-date': 'export const x = new Date();',
    'date-now': 'export const x = Date.now();',
    random: 'export const x = Math.random();',
    'random-computed': "export const x = Math['random']();",
    env: 'export const x = process.env.HOME;',
    fetch: "export const x = fetch('https://example.com');",
    core: "import '@/core/clock';",
    app: "import '@/app/modules';",
    modules: "import '@/modules/sso/x';",
    next: "import 'next';",
    prisma: "import '@prisma/client';",
    fs: "export { readFileSync } from 'node:fs';",
    up: "import '../../core/clock';",
    dynamic: "export const x = import('zod');",
    'type-import': "export type X = import('node:fs').Stats;",
  });
});
