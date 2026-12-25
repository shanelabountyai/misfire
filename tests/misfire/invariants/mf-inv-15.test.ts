// MF-INV-15, routing always answers, and an override is explained.
import { expect, it } from 'vitest';
import { type ConfigDocs, loadConfig, route } from '../../../src/lib/misfire';
import { clone, config, docs, lastCode, thrownCode, VALID } from '../helpers';

it('mf-inv-15/always-a-team', () => {
  let asked = 0;
  for (const { id: type } of config.taxonomy.types) for (const severity of config.taxonomy.severities) for (const { id: feature_id } of config.features.features) {
    expect(config.teams.teams).toContain(route({ type, severity, feature_id }, config).team);
    asked++;
  }
  expect(asked).toBe(6 * 4 * 3);
});

it('mf-inv-15/fallback-required', () => {
  const d = clone(docs) as ConfigDocs & { routingRules: { rules: { when: object }[] } };
  d.routingRules.rules.at(-1)!.when = { severity: ['S4'] };
  expect(thrownCode(() => loadConfig(d))).toBe('CONFIG_INVALID');
});

it('mf-inv-15/override', () => {
  const owner = { id: 'u-lena', team: 'brand' }; // the route is support-ai
  for (const [before, type] of [[['report'], 'triage'], [['report', 'triage'], 'reassign']] as const) {
    const payload = { ...VALID[type], owner };
    expect(lastCode(...before, [type, { payload }])).toBe('OVERRIDE_REASON_REQUIRED');
    expect(lastCode(...before, [type, { payload: { ...payload, override_reason: 'Lena wrote the page.' } }])).toBe('OK');
  }
});
