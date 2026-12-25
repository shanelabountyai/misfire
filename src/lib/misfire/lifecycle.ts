import { isPlainObject, lowerAscii } from './canonical';
import { type Flags, isLessSevere, severityFloor } from './classify';
import { COVERED, type Config, DUPLICATE } from './config';
import { MisfireError } from './errors';
import { caseId, type Expect, holdsSensitiveTerm, isJsonInput, validateCase } from './regression';
import { route } from './routing';
import { toMinutes } from './time';

export const ROLES = ['reporter', 'triager', 'owner', 'approver'] as const;
export type Role = (typeof ROLES)[number];
export type State = 'reported' | 'needs_evidence' | 'triaged' | 'fixing' | 'fix_proposed' | 'verified' | 'closed' | 'dismissed';
export type Actor = { id: string; role: Role; team: string | null };
export type Owner = { id: string; team: string };

/** PRD 7.5, in the order the checks run. */
export const RESULT_CODES = [
  'OUT_OF_ORDER', 'NO_SUCH_TRANSITION', 'NOT_PERMITTED', 'MISSING_FIELD', 'EVIDENCE_REQUIRED', 'SEVERITY_BELOW_FLOOR',
  'OVERRIDE_REASON_REQUIRED', 'SELF_APPROVAL', 'CASE_INVALID', 'REGRESSION_REQUIRED', 'OK',
] as const;
export type ResultCode = (typeof RESULT_CODES)[number];

/** PRD 7.3. `owner` in a list of senders means the assigned owner, not anyone with that role. */
const TRANSITIONS = {
  report: { from: [null], by: ['reporter'] },
  request_evidence: { from: ['reported'], by: ['triager'] },
  add_evidence: { from: ['reported', 'needs_evidence', 'triaged', 'fixing', 'fix_proposed', 'verified'], by: ['reporter', 'triager'] },
  triage: { from: ['reported'], by: ['triager'] },
  dismiss: { from: ['reported', 'needs_evidence'], by: ['triager'] },
  reclassify: { from: ['triaged', 'fixing', 'fix_proposed'], by: ['triager'] },
  reassign: { from: ['triaged', 'fixing'], by: ['triager'] },
  start_fix: { from: ['triaged'], by: ['owner'] },
  propose_fix: { from: ['fixing'], by: ['owner'] },
  reject_fix: { from: ['fix_proposed'], by: ['approver'] },
  approve_fix: { from: ['fix_proposed'], by: ['approver'] },
  link_regression_case: { from: ['fixing', 'fix_proposed', 'verified'], by: ['owner', 'triager'] },
  waive_regression: { from: ['verified'], by: ['approver'] },
  close: { from: ['verified'], by: ['approver'] },
  reopen: { from: ['closed', 'dismissed'], by: ['triager', 'approver'] },
} satisfies Record<string, { from: (State | null)[]; by: Role[] }>;
export type EventType = keyof typeof TRANSITIONS;
export const EVENT_TYPES = Object.keys(TRANSITIONS) as EventType[];

export type IncidentEvent = { seq: number; at: string; actor: Actor; type: EventType; payload: Record<string, unknown> };

type FixFields = { fix_kind: string; root_cause: string; summary: string; change_ref: string; verification: string };
export type LinkedCase = { case_id: string; seq: number; cycle: number; input: Record<string, unknown>; expect: Expect };
export type Incident = {
  state: State | null;
  cycle: number;
  results: { seq: number; code: ResultCode }[];
  feature_id: string | null;
  type: string | null;
  severity: string | null;
  flags: Flags | null;
  owner: Owner | null;
  evidence_count: number;
  sensitive_terms: string[];
  fix: (FixFields & { proposed_by: string; proposed_at: string }) | null;
  cases: (LinkedCase & { tainted: boolean })[];
  waiver: { reason_code: string; note: string; existing_case_id: string | null; seq: number } | null;
  facts: {
    reported_at: string | null;
    cycle_started_at: string | null;
    triaged_at: string | null;
    verified_at: string | null;
    ended_at: string | null;
    ended_as: 'closed' | 'dismissed' | null;
  };
};
type Current = Omit<Incident, 'results' | 'cases'> & { cases: LinkedCase[] };

const INCIDENT_ID = /^INC-\d{4,}$/;
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

// ---- the log's shape: a damaged log throws, it is not rejected event by event (PRD 7.1)

function checkLog(incidentId: string, events: readonly IncidentEvent[]): void {
  if (typeof incidentId !== 'string' || !INCIDENT_ID.test(incidentId)) throw new MisfireError('INPUT_INVALID', `incident id "${incidentId}"`);
  if (!Array.isArray(events)) throw new MisfireError('LOG_INVALID', 'the log is not a list');
  Array.from(events as unknown[]).forEach((e, i) => {
    const bad = (why: string): never => {
      throw new MisfireError('LOG_INVALID', `${incidentId} event ${i + 1}: ${why}`);
    };
    if (!isPlainObject(e)) return bad('not an object');
    if (e.seq !== i + 1) bad(`seq is ${String(e.seq)}`);
    try {
      toMinutes(e.at as string);
    } catch {
      bad(`at is ${String(e.at)}`);
    }
    const a = e.actor;
    if (!isPlainObject(a) || !isText(a.id) || !(ROLES as readonly unknown[]).includes(a.role) || !(a.team === null || isText(a.team))) bad('malformed actor');
    if (!(EVENT_TYPES as unknown[]).includes(e.type)) bad(`type is ${String(e.type)}`);
    if (!isPlainObject(e.payload)) bad('payload is not an object');
  });
}

// ---- check 4, MISSING_FIELD: is the payload well formed? (PRD 7.4)

/** An optional field may be absent. One that is present must be valid. */
const optional = (v: unknown, ok: (x: unknown) => boolean): boolean => v === undefined || ok(v);

function payloadOk(type: EventType, p: Record<string, unknown>, incidentId: string, config: Config): boolean {
  const { taxonomy, reasons } = config;
  const oneOf = (list: readonly string[], v: unknown): v is string => (list as readonly unknown[]).includes(v);
  const isType = (v: unknown) => taxonomy.types.some((t) => t.id === v);
  const isOwner = (v: unknown) => isPlainObject(v) && isText(v.id) && oneOf(config.teams.teams, v.team);
  const isFlags = (v: unknown) =>
    isPlainObject(v) && oneOf(taxonomy.audiences, v.audience) && typeof v.personal_data === 'boolean' && typeof v.reached_customer === 'boolean';
  const isTerms = (v: unknown) => Array.isArray(v) && Array.from(v).every(isText);
  // Absent and empty evidence pass here: they have their own code, checked next.
  const isEvidence = (v: unknown) =>
    Array.isArray(v) && Array.from(v as unknown[]).every((e) => isPlainObject(e) && oneOf(taxonomy.evidence_kinds, e.kind) && isText(e.content));

  switch (type) {
    case 'report':
      return config.features.features.some((f) => f.id === p.feature_id) && isText(p.summary) && isText(p.observed_output) &&
        isText(p.expected_behavior) && isJsonInput(p.input) && isFlags(p.flags) && optional(p.evidence, isEvidence) && optional(p.sensitive_terms, isTerms);
    case 'request_evidence':
      return isText(p.question);
    case 'add_evidence':
      return optional(p.evidence, isEvidence) && optional(p.sensitive_terms, isTerms);
    case 'triage':
      return isType(p.type) && oneOf(taxonomy.severities, p.severity) && isOwner(p.owner) && optional(p.flags, isFlags) &&
        optional(p.override_reason, isText) && optional(p.sensitive_terms, isTerms);
    case 'dismiss':
      return oneOf(reasons.dismiss_reasons, p.reason_code) && isText(p.note) && (p.reason_code !== DUPLICATE || p.duplicate_of !== undefined) &&
        optional(p.duplicate_of, (v) => typeof v === 'string' && INCIDENT_ID.test(v) && v !== incidentId);
    case 'reclassify':
      return isType(p.type) && oneOf(taxonomy.severities, p.severity) && optional(p.flags, isFlags);
    case 'reassign':
      return isOwner(p.owner) && optional(p.override_reason, isText);
    case 'propose_fix':
      return oneOf(reasons.fix_kinds, p.fix_kind) && oneOf(reasons.root_causes, p.root_cause) && isText(p.summary) && isText(p.change_ref) && isText(p.verification);
    case 'reject_fix':
    case 'reopen':
      return isText(p.reason);
    case 'approve_fix':
      return optional(p.note, isText);
    case 'link_regression_case':
      return isPlainObject(p.case);
    case 'waive_regression':
      return oneOf(reasons.waiver_reasons, p.reason_code) && isText(p.note) && (p.reason_code !== COVERED || p.existing_case_id !== undefined) &&
        optional(p.existing_case_id, isText);
    case 'start_fix':
    case 'close':
      return true;
  }
}

// ---- the eleven checks, in the order of PRD 7.5; the first that fails gives the code

const hasTransition = (cur: { state: State | null }, type: EventType): boolean => (TRANSITIONS[type].from as (State | null)[]).includes(cur.state);

const isPermitted = (cur: { owner: Owner | null }, type: EventType, actor: { id: string; role: Role }): boolean =>
  (TRANSITIONS[type].by as Role[]).includes(actor.role) && (actor.role !== 'owner' || actor.id === cur.owner?.id);

type Classified = { type: string; severity: string; flags?: Flags };
type Assigned = { owner: Owner; override_reason?: string };

function resultCode(cur: Current, latest: number, e: IncidentEvent, incidentId: string, config: Config): ResultCode {
  const p = e.payload;
  if (toMinutes(e.at) < latest) return 'OUT_OF_ORDER';
  if (!hasTransition(cur, e.type)) return 'NO_SUCH_TRANSITION';
  if (!isPermitted(cur, e.type, e.actor)) return 'NOT_PERMITTED';
  if (!payloadOk(e.type, p, incidentId, config)) return 'MISSING_FIELD';
  if ((e.type === 'report' || e.type === 'add_evidence') && !(p.evidence as unknown[] | undefined)?.length) return 'EVIDENCE_REQUIRED';
  if (e.type === 'triage' || e.type === 'reclassify') {
    const to = p as Classified;
    if (isLessSevere(to.severity, severityFloor({ type: to.type, flags: to.flags ?? cur.flags! }, config).floor, config)) return 'SEVERITY_BELOW_FLOOR';
  }
  if (e.type === 'triage' || e.type === 'reassign') {
    const { type, severity } = e.type === 'triage' ? (p as Classified) : { type: cur.type!, severity: cur.severity! };
    const { owner, override_reason } = p as Assigned;
    if (owner.team !== route({ type, severity, feature_id: cur.feature_id! }, config).team && override_reason === undefined) return 'OVERRIDE_REASON_REQUIRED';
  }
  if ((e.type === 'approve_fix' || e.type === 'waive_regression') && e.actor.id === cur.fix?.proposed_by) return 'SELF_APPROVAL';
  if (e.type === 'link_regression_case' && !validateCase(p.case, cur.sensitive_terms).ok) return 'CASE_INVALID';
  if (e.type === 'close' && !cur.waiver && !cur.cases.some((c) => c.cycle === cur.cycle && !holdsSensitiveTerm(c, cur.sensitive_terms))) return 'REGRESSION_REQUIRED';
  return 'OK';
}

// ---- what an accepted event changes

function mergeTerms(held: readonly string[], added: unknown): string[] {
  const out = [...held];
  for (const term of ((added ?? []) as string[]).map((t) => t.trim())) {
    if (!out.some((h) => lowerAscii(h) === lowerAscii(term))) out.push(term);
  }
  return out;
}
const pickFlags = (f: Flags): Flags => ({ audience: f.audience, personal_data: f.personal_data, reached_customer: f.reached_customer });
const pickOwner = (o: Owner): Owner => ({ id: o.id, team: o.team });

function apply(cur: Current, e: IncidentEvent, incidentId: string): Current {
  const p = e.payload;
  const withEvidence = () => ({
    evidence_count: cur.evidence_count + (p.evidence as unknown[]).length,
    sensitive_terms: mergeTerms(cur.sensitive_terms, p.sensitive_terms),
  });
  const classified = () => {
    const to = p as Classified;
    return { type: to.type, severity: to.severity, flags: to.flags ? pickFlags(to.flags) : cur.flags };
  };
  switch (e.type) {
    case 'report':
      return {
        ...cur, ...withEvidence(), state: 'reported', feature_id: p.feature_id as string, flags: pickFlags(p.flags as Flags),
        facts: { ...cur.facts, reported_at: e.at, cycle_started_at: e.at },
      };
    case 'request_evidence':
      return { ...cur, state: 'needs_evidence' };
    case 'add_evidence':
      return { ...cur, ...withEvidence(), state: cur.state === 'needs_evidence' ? 'reported' : cur.state };
    case 'triage':
      return {
        ...cur, ...classified(), state: 'triaged', owner: pickOwner((p as Assigned).owner),
        sensitive_terms: mergeTerms(cur.sensitive_terms, p.sensitive_terms), facts: { ...cur.facts, triaged_at: e.at },
      };
    case 'dismiss':
      return { ...cur, state: 'dismissed', facts: { ...cur.facts, ended_at: e.at, ended_as: 'dismissed' } };
    case 'reclassify':
      return { ...cur, ...classified() };
    case 'reassign':
      return { ...cur, state: 'triaged', owner: pickOwner((p as Assigned).owner) };
    case 'start_fix':
    case 'reject_fix':
      return { ...cur, state: 'fixing' };
    case 'propose_fix': {
      const { fix_kind, root_cause, summary, change_ref, verification } = p as FixFields;
      return { ...cur, state: 'fix_proposed', fix: { fix_kind, root_cause, summary, change_ref, verification, proposed_by: e.actor.id, proposed_at: e.at } };
    }
    case 'approve_fix':
      return { ...cur, state: 'verified', facts: { ...cur.facts, verified_at: e.at } };
    case 'link_regression_case': {
      const { input, expect } = p.case as LinkedCase;
      return { ...cur, cases: [...cur.cases, { case_id: caseId(incidentId, cur.cases.length + 1), seq: e.seq, cycle: cur.cycle, input, expect }] };
    }
    case 'waive_regression':
      return { ...cur, waiver: { reason_code: p.reason_code as string, note: p.note as string, existing_case_id: (p.existing_case_id as string | undefined) ?? null, seq: e.seq } };
    case 'close':
      return { ...cur, state: 'closed', facts: { ...cur.facts, ended_at: e.at, ended_as: 'closed' } };
    case 'reopen':
      return {
        ...cur, state: cur.state === 'closed' ? 'triaged' : 'reported', cycle: cur.cycle + 1, fix: null, waiver: null,
        facts: { reported_at: cur.facts.reported_at, cycle_started_at: e.at, triaged_at: null, verified_at: null, ended_at: null, ended_as: null },
      };
  }
}

const EMPTY: Current = {
  state: null, cycle: 1, feature_id: null, type: null, severity: null, flags: null, owner: null, evidence_count: 0, sensitive_terms: [],
  fix: null, cases: [], waiver: null,
  facts: { reported_at: null, cycle_started_at: null, triaged_at: null, verified_at: null, ended_at: null, ended_as: null },
};

/** The one place an incident's state comes from (PRD 7). A rejected event is listed in `results` and changes nothing else. */
export function replay(incidentId: string, events: readonly IncidentEvent[], config: Config): Incident {
  checkLog(incidentId, events);
  let cur = EMPTY;
  let latest = 0;
  const results: Incident['results'] = [];
  for (const e of events) {
    const code = resultCode(cur, latest, e, incidentId, config);
    results.push({ seq: e.seq, code });
    latest = Math.max(latest, toMinutes(e.at)); // rejected events count too
    if (code === 'OK') cur = apply(cur, e, incidentId);
  }
  // Tainting is judged against the terms held at the end of the log (PRD 10).
  return {
    ...cur, results, sensitive_terms: [...cur.sensitive_terms], facts: { ...cur.facts },
    cases: cur.cases.map((c) => ({ ...c, tainted: holdsSensitiveTerm(c, cur.sensitive_terms) })),
  };
}

/** The events whose transition and permission checks pass for this actor, in PRD 7.3's order. For Phase 2's screens. */
export function permittedEvents(view: Pick<Incident, 'state' | 'owner'>, actor: { id: string; role: Role }): EventType[] {
  return EVENT_TYPES.filter((t) => hasTransition(view, t) && isPermitted(view, t, actor));
}
