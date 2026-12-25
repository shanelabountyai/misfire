// MF-INV-11, rules are data: rename every id the configuration defines and the engines answer the same under the new names.
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, it } from 'vitest';
import { diff, type Golden, run } from '../../../scripts/misfire/cases';
import { type ConfigDocs, loadConfig } from '../../../src/lib/misfire';
import { config, docs, golden } from '../helpers';

const { taxonomy, teams, features, reasons } = config;
const types = taxonomy.types.map((t) => t.id);
const featureIds = features.features.map((f) => f.id);

it('mf-inv-11/rename', () => {
  const ids = [...types, ...taxonomy.severities, ...teams.teams, ...featureIds, ...reasons.fix_kinds, ...reasons.root_causes, ...reasons.dismiss_reasons, ...reasons.waiver_reasons]
    .filter((id) => id !== 'duplicate' && id !== 'covered_by_existing_case'); // the two ids PRD 6.6 names
  const names = new Map([...new Set(ids)].map((id, i) => [id, `renamed${i}`]));
  const rename = (v: unknown): unknown => {
    if (typeof v === 'string') return names.get(v) ?? v;
    if (Array.isArray(v)) return v.map(rename);
    if (typeof v !== 'object' || v === null) return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [names.get(k) ?? k, rename(x)]));
  };
  const renamedDocs = rename(docs) as ConfigDocs;
  const renamedConfig = loadConfig(renamedDocs);
  const renamed = rename(golden) as Golden;
  for (const id of names.keys()) expect(JSON.stringify(renamedDocs)).not.toContain(`"${id}"`);
  for (const family of ['lifecycle', 'clocks', 'classify', 'routing'] as const) {
    for (const c of renamed[family]) expect([c.id, diff(c.expected, run(family, c, renamed, renamedConfig))]).toEqual([c.id, []]);
  }
});

it('mf-inv-11/no-literals', () => {
  const ids = new Set([...types, ...taxonomy.severities, ...teams.teams, ...featureIds]);
  const found: string[] = [];
  const files = readdirSync('src/lib/misfire').filter((f) => f.endsWith('.ts'));
  for (const f of files) {
    const visit = (n: ts.Node): void => {
      if ((ts.isStringLiteralLike(n) || ts.isIdentifier(n)) && ids.has(n.text)) found.push(`${f}: ${n.text}`);
      ts.forEachChild(n, visit);
    };
    visit(ts.createSourceFile(f, readFileSync(`src/lib/misfire/${f}`, 'utf8'), ts.ScriptTarget.Latest, true));
  }
  expect(files.length).toBeGreaterThan(0);
  expect(found).toEqual([]);
});
