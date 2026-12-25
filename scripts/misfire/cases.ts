// Loads the golden cases and runs one through the engines. Used by misfire:eval and by tests/misfire.
import { readFileSync } from 'node:fs';
import {
  addMinutes, canonicalJson, clocks, type Config, type ConfigDocs, exportSuites, FakeModel, type Flags, fromMinutes, type IncidentEvent, loadConfig, type ModelPort,
  minutesBetween, mustNotContainPattern, replay, route, severityFloor, suggestType, toMinutes,
} from '../../src/lib/misfire';

export const FAMILIES = ['time', 'classify', 'routing', 'lifecycle', 'clocks', 'export', 'assist'] as const;
export type Family = (typeof FAMILIES)[number];
export type Case = { id: string; prd: string; input: Record<string, unknown>; expected: unknown };
export type Log = { incident_id: string; events: IncidentEvent[] };
export type Golden = Record<Family, Case[]>;

const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
export const readDocs = (): ConfigDocs => ({
  taxonomy: json('config/misfire/taxonomy.json'),
  severityRules: json('config/misfire/severity-rules.json'),
  teams: json('config/misfire/teams.json'),
  features: json('config/misfire/features.json'),
  routingRules: json('config/misfire/routing-rules.json'),
  policy: json('config/misfire/policy.json'),
  reasons: json('config/misfire/reasons.json'),
  assistKeywords: json('config/misfire/assist-keywords.json'),
});
export const readConfig = (): Config => loadConfig(readDocs());
export const readGolden = (): Golden => Object.fromEntries(FAMILIES.map((f) => [f, json(`fixtures/golden/${f}.json`)])) as Golden;

/** The lifecycle log a case names, by its PRD id. */
export function logOf(golden: Golden, id: string): Log {
  const found = golden.lifecycle.find((c) => c.id === id);
  if (!found) throw new Error(`no lifecycle log ${id}`);
  return found.input as Log;
}
/** The log a clock case reads: a prefix of a lifecycle log, or its own events. */
export function clockLog(golden: Golden, c: Case): Log {
  const i = c.input as { log?: string; prefix?: number } & Partial<Log>;
  if (i.log === undefined) return { incident_id: i.incident_id!, events: i.events! };
  const { incident_id, events } = logOf(golden, i.log);
  return { incident_id, events: events.slice(0, i.prefix) };
}

const TIME: Record<string, (...args: never[]) => unknown> = { toMinutes, fromMinutes, minutesBetween, addMinutes };

/** The engines' answer to a case, in the shape of its `expected`. */
export function run(family: Family, c: Case, golden: Golden, config: Config): unknown {
  const i = c.input;
  switch (family) {
    case 'time':
      return TIME[i.fn as string]!(...(i.args as never[]));
    case 'classify':
      return severityFloor(i as { type: string; flags: Flags }, config);
    case 'routing':
      return route(i as { type: string; severity: string; feature_id: string }, config);
    case 'lifecycle': {
      const { incident_id, events } = i as Log;
      const final = replay(incident_id, events, config);
      return { codes: final.results.map((r) => r.code), states: events.map((_, k) => replay(incident_id, events.slice(0, k + 1), config).state), final };
    }
    case 'clocks': {
      const { incident_id, events } = clockLog(golden, c);
      const view = replay(incident_id, events, config);
      return { last_code: view.results.at(-1)?.code, state: view.state, reads: (i.now as string[]).map((now) => clocks(incident_id, events, config, now)) };
    }
    case 'export':
      return i.logs ? { suites: exportSuites((i.logs as string[]).map((id) => logOf(golden, id)), config) } : { pattern: mustNotContainPattern(i.must_not_contain as string[]) };
    case 'assist': {
      const throws: ModelPort = { suggest: () => { throw new Error('port down'); } };
      const answers = (i.modes as string[]).map((m) => suggestType(i.text as string, config, m === 'port_throws' ? throws : new FakeModel(config), m !== 'off'));
      if (new Set(answers.map(canonicalJson)).size !== 1) throw new Error(`the modes disagree: ${answers.map(canonicalJson).join(' ')}`);
      return answers[0];
    }
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Every stated value that differs. A key the fixture leaves out is not checked, except in an exported suite, which must match whole. */
export function diff(expected: unknown, actual: unknown, path = ''): string[] {
  if (isObject(expected) && isObject(actual) && !/suite$/.test(path)) return Object.keys(expected).flatMap((k) => diff(expected[k], actual[k], path ? `${path}.${k}` : k));
  if (Array.isArray(expected) && Array.isArray(actual) && expected.length === actual.length) return expected.flatMap((e, k) => diff(e, actual[k], `${path}[${k}]`));
  const [want, got] = [expected, actual].map((v) => (v === undefined ? 'undefined' : canonicalJson(v)));
  return want === got ? [] : [`${path || 'value'}: expected ${want}, got ${got}`];
}

/** How many single values a case states. An empty list or object is one. */
export function countValues(v: unknown): number {
  const parts = Array.isArray(v) ? v : isObject(v) ? Object.values(v) : [];
  return parts.length ? parts.reduce((n: number, x) => n + countValues(x), 0) : 1;
}
