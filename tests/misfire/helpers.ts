// Shared by tests/misfire: the committed configuration and golden cases, event builders, and seeded sequences.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect } from 'vitest';
import { type Family, FAMILIES, type Golden, type Log, logOf, readConfig, readDocs, readGolden } from '../../scripts/misfire/cases';
import { addMinutes, type EventType, type IncidentEvent, MisfireError, permittedEvents, replay, type Role } from '../../src/lib/misfire';

export const docs = readDocs();
export const config = readConfig();
export const golden: Golden = readGolden();
export const LOG_IDS = golden.lifecycle.map((c) => c.id);
export const log = (id: string): Log => logOf(golden, id);
export const everyCase = FAMILIES.flatMap((family) => golden[family].map((c) => ({ family: family as Family, c })));
export const clone = <T>(v: T): T => structuredClone(v);

export function thrownCode(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof MisfireError) return e.code;
    throw e;
  }
  return 'nothing thrown';
}

export function deepFreeze<T>(v: T): T {
  if (typeof v === 'object' && v !== null && !Object.isFrozen(v)) {
    Object.freeze(v);
    Object.values(v).forEach(deepFreeze);
  }
  return v;
}

// ---- people (PRD section 9)

type Actor = IncidentEvent['actor'];
export const PEOPLE = {
  priya: { id: 'u-priya', role: 'reporter', team: null },
  tomasz: { id: 'u-tomasz', role: 'triager', team: null },
  aiko: { id: 'u-aiko', role: 'owner', team: 'support-ai' },
  dolores: { id: 'u-dolores', role: 'approver', team: null },
} satisfies Record<string, Actor>;
/** Who may send each event, for a log whose assigned owner is Aiko. */
export const SENDER: Record<EventType, Actor> = {
  report: PEOPLE.priya, request_evidence: PEOPLE.tomasz, add_evidence: PEOPLE.priya, triage: PEOPLE.tomasz, dismiss: PEOPLE.tomasz,
  reclassify: PEOPLE.tomasz, reassign: PEOPLE.tomasz, start_fix: PEOPLE.aiko, propose_fix: PEOPLE.aiko, reject_fix: PEOPLE.dolores,
  approve_fix: PEOPLE.dolores, link_regression_case: PEOPLE.aiko, waive_regression: PEOPLE.dolores, close: PEOPLE.dolores, reopen: PEOPLE.dolores,
};

/** A payload that is valid for every event in a log about the support assistant whose owner is Aiko. */
export const VALID: Record<EventType, Record<string, unknown>> = {
  report: {
    feature_id: 'support-assistant', summary: 'A wrong return window.', observed_output: 'Within 90 days.', expected_behavior: 'Says 30 days.',
    input: { question: 'How long do I have?' }, flags: { audience: 'internal', personal_data: false, reached_customer: false },
    evidence: [{ kind: 'log_ref', content: 'log-1' }],
  },
  request_evidence: { question: 'Which answer?' },
  add_evidence: { evidence: [{ kind: 'link_ref', content: 'https://kb.example.com/1' }] },
  triage: { type: 'wrong', severity: 'S3', owner: { id: 'u-aiko', team: 'support-ai' } },
  dismiss: { reason_code: 'working_as_intended', note: 'As designed.' },
  reclassify: { type: 'hallucinated', severity: 'S2' },
  reassign: { owner: { id: 'u-aiko', team: 'support-ai' } },
  start_fix: {},
  propose_fix: { fix_kind: 'prompt_change', root_cause: 'unknown', summary: 'Changed the prompt.', change_ref: 'c-1', verification: 'Asked again.' },
  reject_fix: { reason: 'The answer is still wrong.' },
  approve_fix: {},
  link_regression_case: { case: { input: { question: 'How long do I have?' }, expect: { must_contain: ['30 days'] } } },
  waive_regression: { reason_code: 'not_reproducible', note: 'Could not repeat it.' },
  close: {},
  reopen: { reason: 'It came back.' },
};

export const T0 = '2027-05-03T09:00Z';
type Step = EventType | [type: EventType, change?: { payload?: Record<string, unknown>; actor?: Actor; at?: string }];
/** A log one hour a step from T0; `payload` replaces the valid payload whole. */
export const build = (...steps: Step[]): IncidentEvent[] =>
  steps.map((s, i) => {
    const [type, change] = typeof s === 'string' ? [s, undefined] : s;
    return { seq: i + 1, at: change?.at ?? addMinutes(T0, 60 * i), actor: clone(change?.actor ?? SENDER[type]), type, payload: clone(change?.payload ?? VALID[type]) };
  });
export const run = (events: IncidentEvent[], id = 'INC-1001') => replay(id, events, config);
export const lastCode = (...steps: Step[]) => run(build(...steps)).results.at(-1)!.code;
/** The code of `type` with some payload keys changed, after `before`. A key set to undefined is left out. */
export function codeWith(before: Step[], type: EventType, change: Record<string, unknown>) {
  const payload = Object.fromEntries(Object.entries({ ...clone(VALID[type]), ...change }).filter(([, v]) => v !== undefined));
  return lastCode(...before, [type, { payload }]);
}

export const TO_VERIFIED: Step[] = ['report', 'triage', 'start_fix', 'propose_fix', 'approve_fix'];

// ---- seeded sequences: a linear congruential generator, so a failure can be run again

export const SEED = 20261224;
export function rng(seed = SEED) {
  let s = seed >>> 0;
  const next = (n: number): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 2 ** 32) * n);
  };
  return { next, pick: <T>(list: readonly T[]): T => list[next(list.length)]! };
}

/** Random logs that mostly take permitted steps, so they get deep, and sometimes any step by anyone, or a step back in time. */
export function seededLogs(count: number, length: number): IncidentEvent[][] {
  const r = rng();
  const types = Object.keys(VALID) as EventType[];
  const roles: Role[] = ['reporter', 'triager', 'owner', 'approver'];
  const ids = ['u-aiko', 'u-ravi', 'u-dolores'];
  return Array.from({ length: count }, () => {
    const events: IncidentEvent[] = [];
    let at = T0;
    for (let i = 0; i < length; i++) {
      const view = replay('INC-1001', events, config);
      const actor: Actor = { id: r.pick(ids), role: r.pick(roles), team: null };
      let type = r.pick(types);
      if (r.next(10) < 8) {
        const open = roles.flatMap((role) => permittedEvents(view, { id: view.owner?.id ?? '', role }).map((t) => ({ t, role })));
        const step = r.pick(open);
        type = step.t;
        actor.role = step.role;
        if (step.role === 'owner') actor.id = view.owner!.id;
      }
      const payload = clone(VALID[type]);
      if (type === 'triage' || type === 'reassign') payload.owner = { id: r.pick(ids), team: r.pick(['support-ai', 'brand']) };
      if ((type === 'triage' || type === 'reassign') && r.next(2)) payload.override_reason = 'They know this one.';
      if (type === 'triage' || type === 'reclassify') Object.assign(payload, { type: r.pick(['wrong', 'leaked', 'unsafe', 'off_brand']), severity: r.pick(['S1', 'S2', 'S3', 'S4']) });
      if (type === 'add_evidence' && r.next(3) === 0) payload.sensitive_terms = [r.pick(['30 DAYS', 'order 77', 'dana'])];
      if (type === 'link_regression_case' && r.next(3) === 0) payload.case = { input: { question: 'And for order 77?' }, expect: { must_refuse: true } };
      if (r.next(12) === 0) delete payload[Object.keys(payload)[0] ?? ''];
      const earlier = r.next(15) === 0;
      if (!earlier) at = addMinutes(at, r.next(600));
      events.push({ seq: i + 1, at: earlier ? T0 : at, actor, type, payload });
    }
    return events;
  });
}

// ---- misfire:lint, run as the command runs it

export function lint(dir?: string): { ok: boolean; output: string } {
  try {
    return { ok: true, output: execFileSync('npx', ['tsx', 'scripts/misfire/lint.ts', ...(dir ? [dir] : [])], { encoding: 'utf8', stdio: 'pipe' }) };
  } catch (e) {
    return { ok: false, output: String((e as { stdout?: string }).stdout) };
  }
}
/** Lints a temporary copy of the engines with one file per snippet, and expects a problem in every planted file and nowhere else. */
export function expectLintCatches(snippets: Record<string, string>): void {
  const dir = mkdtempSync(join(tmpdir(), 'misfire-lint-'));
  cpSync('src/lib/misfire', dir, { recursive: true });
  for (const [name, code] of Object.entries(snippets)) writeFileSync(join(dir, `planted-${name}.ts`), code);
  const { ok, output } = lint(dir);
  expect(ok).toBe(false);
  const flagged = new Set([...output.matchAll(/\/([\w-]+)\.ts:\d+:/g)].map((m) => m[1]));
  expect([...flagged].sort()).toEqual(Object.keys(snippets).map((n) => `planted-${n}`).sort());
}
