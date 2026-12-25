import { describe, expect, it } from 'vitest';
import { clocks, EVENT_TYPES, type IncidentEvent, permittedEvents, replay, type Role, type State } from '../../src/lib/misfire';
import { build, codeWith, config, log, PEOPLE, run, T0, thrownCode, TO_VERIFIED } from './helpers';

describe('LOG_INVALID: a damaged log throws', () => {
  const broken: [string, (e: IncidentEvent[]) => unknown][] = [
    ['a gap in seq', (e) => { e[1]!.seq = 3; }],
    ['a repeated seq', (e) => { e[1]!.seq = 1; }],
    ['a bad at', (e) => { e[1]!.at = '2027-05-03 10:00'; }],
    ['an unknown event type', (e) => { e[1]!.type = 'escalate' as never; }],
    ['an event type that is only an object method', (e) => { e[1]!.type = 'toString' as never; }],
    ['an actor without id', (e) => { delete (e[1]!.actor as Partial<IncidentEvent['actor']>).id; }],
    ['an actor with a role outside the four', (e) => { e[1]!.actor = { ...e[1]!.actor, role: 'admin' as never }; }],
    ['an actor without team', (e) => { e[1]!.actor = { id: 'u', role: 'triager' } as never; }],
    ['a missing payload', (e) => { delete (e[1] as Partial<IncidentEvent>).payload; }],
    ['a null payload', (e) => { e[1]!.payload = null as never; }],
    ['a payload that is a list', (e) => { e[1]!.payload = [] as never; }],
    ['an event that is null', (e) => { e[1] = null as never; }],
  ];
  it.each(broken)('%s', (_name, damage) => {
    const events = build('report', 'triage');
    damage(events);
    expect(thrownCode(() => run(events))).toBe('LOG_INVALID');
  });
  it('a malformed incident id is INPUT_INVALID', () => {
    for (const id of ['INC-12', 'inc-0001', '', 'INC-0001 ']) expect(thrownCode(() => replay(id, [], config))).toBe('INPUT_INVALID');
  });
});

describe('MISSING_FIELD', () => {
  const flags = { audience: 'internal', personal_data: false, reached_customer: false };
  it.each([
    ['report', [], { evidence: 'a log' }], ['report', [], { evidence: null }], ['report', [], { evidence: [{ kind: 'photo', content: 'x' }] }],
    ['report', [], { summary: ' ' }], ['report', [], { input: {} }], ['report', [], { feature_id: 'nope' }], ['report', [], { sensitive_terms: ['ok', ' '] }],
    ['report', [], { flags: { ...flags, audience: 'nope' } }], ['report', [], { flags: { audience: 'internal', personal_data: false } }],
    ['request_evidence', ['report'], { question: undefined }],
    ['add_evidence', ['report'], { evidence: {} }], ['add_evidence', ['report'], { sensitive_terms: 'dana' }],
    ['triage', ['report'], { override_reason: '' }], ['triage', ['report'], { override_reason: null }], ['triage', ['report'], { flags: { ...flags, personal_data: 'no' } }],
    ['triage', ['report'], { type: 'nope' }], ['triage', ['report'], { severity: 'S9' }], ['triage', ['report'], { owner: { id: 'u-aiko', team: 'nope' } }],
    ['dismiss', ['report'], { reason_code: 'duplicate' }], ['dismiss', ['report'], { reason_code: 'duplicate', duplicate_of: 'INC-1001' }],
    ['dismiss', ['report'], { duplicate_of: 'INC-1' }], ['dismiss', ['report'], { note: undefined }],
    ['reclassify', ['report', 'triage'], { flags: {} }],
    ['reassign', ['report', 'triage'], { owner: { id: 'u-aiko', team: 'nope' } }],
    ['propose_fix', ['report', 'triage', 'start_fix'], { root_cause: 'bad luck' }], ['propose_fix', ['report', 'triage', 'start_fix'], { verification: '' }],
    ['approve_fix', TO_VERIFIED.slice(0, 4), { note: '' }], ['reject_fix', TO_VERIFIED.slice(0, 4), { reason: 7 }],
    ['link_regression_case', TO_VERIFIED, { case: undefined }], ['link_regression_case', TO_VERIFIED, { case: ['x'] }], ['link_regression_case', TO_VERIFIED, { case: 'x' }],
    ['waive_regression', TO_VERIFIED, { reason_code: 'covered_by_existing_case' }], ['waive_regression', TO_VERIFIED, { existing_case_id: ' ' }],
    ['reopen', ['report', 'dismiss'], { reason: undefined }],
  ] as const)('%s after %j with %j', (type, before, change) => {
    expect(codeWith([...before], type, change)).toBe('MISSING_FIELD');
  });
  it('the conditional ids are accepted when given, and unknown extra keys are ignored', () => {
    expect(codeWith(['report'], 'dismiss', { reason_code: 'duplicate', duplicate_of: 'INC-0001', extra: 1 })).toBe('OK');
    const v = run(build(...TO_VERIFIED, ['waive_regression', { payload: { reason_code: 'covered_by_existing_case', note: 'n', existing_case_id: 'mf-inc-0001-1' } }], 'close'));
    expect(v).toMatchObject({ state: 'closed', waiver: { existing_case_id: 'mf-inc-0001-1', seq: 6 } });
  });
});

describe('what replay returns', () => {
  it('before any report is accepted', () => {
    const empty = {
      state: null, cycle: 1, results: [], feature_id: null, type: null, severity: null, flags: null, owner: null, evidence_count: 0, sensitive_terms: [], fix: null, cases: [], waiver: null,
      facts: { reported_at: null, cycle_started_at: null, triaged_at: null, verified_at: null, ended_at: null, ended_as: null },
    };
    expect(run([])).toEqual(empty);
    expect(run(build('triage'))).toEqual({ ...empty, results: [{ seq: 1, code: 'NO_SUCH_TRANSITION' }] });
  });
  it('sensitive terms are trimmed, in first-seen order, without repeats in another letter case', () => {
    const terms = (sensitive_terms: string[]) => ({ payload: { evidence: [{ kind: 'log_ref', content: 'c' }], sensitive_terms } });
    expect(run(build('report', ['add_evidence', terms([' Dana ', 'x1'])], ['add_evidence', terms(['DANA', 'y2'])])).sensitive_terms).toEqual(['Dana', 'x1', 'y2']);
  });
  it('the fix record stays after a rejection until a new one replaces it', () => {
    const steps = [...TO_VERIFIED.slice(0, 4), 'reject_fix'] as const;
    expect(run(build(...steps))).toMatchObject({ state: 'fixing', fix: { change_ref: 'c-1', proposed_by: 'u-aiko', proposed_at: '2027-05-03T12:00Z' } });
    expect(run(build(...steps, 'propose_fix')).fix?.proposed_at).toBe('2027-05-03T14:00Z');
  });
  it('reassign during a fix returns the incident to triaged, and the new owner must start', () => {
    const lena = { id: 'u-lena', team: 'support-ai' };
    const v = run(build('report', 'triage', 'start_fix', ['reassign', { payload: { owner: lena } }], 'start_fix', ['start_fix', { actor: { ...PEOPLE.aiko, id: 'u-lena' } }]));
    expect(v.results.map((r) => r.code)).toEqual(['OK', 'OK', 'OK', 'OK', 'NOT_PERMITTED', 'OK']);
    expect(v).toMatchObject({ state: 'fixing', owner: lena });
  });
  it('LC-03: the cycle is 1 up to seq 11 and 2 from seq 12', () => {
    const { incident_id, events } = log('LC-03');
    expect(events.map((_, k) => replay(incident_id, events.slice(0, k + 1), config).cycle)).toEqual([...Array(11).fill(1), ...Array(5).fill(2)]);
  });
});

describe('OUT_OF_ORDER', () => {
  it('is judged against the latest time of any earlier event, rejected ones included; an equal time is in order', () => {
    const codes = (...at: string[]) => run(build('report', ['close', { at: at[0]! }], ['triage', { at: at[1]! }])).results.map((r) => r.code);
    // The rejected close at 12:00 is the latest time seen, though the last accepted event is at 09:00.
    expect(codes('2027-05-03T12:00Z', '2027-05-03T11:59Z')).toEqual(['OK', 'NO_SUCH_TRANSITION', 'OUT_OF_ORDER']);
    expect(codes('2027-05-03T12:00Z', '2027-05-03T12:00Z')).toEqual(['OK', 'NO_SUCH_TRANSITION', 'OK']);
  });
});

describe('reopening', () => {
  it('a dismissed incident: reported, cycle 2, feature and flags kept, clocks restarted and provisional', () => {
    const events = build('report', 'dismiss', 'reopen');
    const v = run(events);
    expect(v).toMatchObject({ state: 'reported', cycle: 2, feature_id: 'support-assistant', type: null, severity: null, owner: null, flags: { audience: 'internal' }, evidence_count: 1 });
    expect(v.facts).toEqual({ reported_at: T0, cycle_started_at: '2027-05-03T11:00Z', triaged_at: null, verified_at: null, ended_at: null, ended_as: null });
    expect(clocks('INC-1001', events, config, '2027-05-03T11:30Z')).toEqual({
      cycle: 2,
      triage: { status: 'on_track', started_at: '2027-05-03T11:00Z', target_min: 240, elapsed_min: 30, remaining_min: 210, due_at: '2027-05-03T15:00Z' },
      resolution: { status: 'on_track', started_at: '2027-05-03T11:00Z', target_min: 1440, elapsed_min: 30, remaining_min: 1410, due_at: '2027-05-04T11:00Z', provisional: true },
      loop: null,
    });
  });
  it('a closed incident keeps its type, severity, flags, owner and cases, and loses its fix and waiver', () => {
    const v = run(build(...TO_VERIFIED, 'link_regression_case', 'waive_regression', 'close', 'reopen'));
    expect(v).toMatchObject({ state: 'triaged', cycle: 2, type: 'wrong', severity: 'S3', owner: { id: 'u-aiko' }, fix: null, waiver: null, cases: [{ case_id: 'mf-inc-1001-1', cycle: 1 }] });
  });
});

describe('clocks', () => {
  it('LC-05: with no accepted report, all three are null, and now is still checked', () => {
    const { incident_id, events } = log('LC-05');
    const early = events.slice(0, 2);
    expect(clocks(incident_id, early, config, '2027-03-24T10:05Z')).toEqual({ cycle: 1, triage: null, resolution: null, loop: null });
    expect(thrownCode(() => clocks(incident_id, early, config, '2027-03-24T10:04Z'))).toBe('NOW_BEFORE_EVENT');
    expect(thrownCode(() => clocks(incident_id, early, config, 'today'))).toBe('BAD_TIME');
  });
});

describe('permittedEvents', () => {
  // Transcribed from PRD 7.3, one row per state; `owner` is the assigned owner.
  const TABLE: [State | null, Record<Role, string[]>][] = [
    [null, { reporter: ['report'], triager: [], owner: [], approver: [] }],
    ['reported', { reporter: ['add_evidence'], triager: ['request_evidence', 'add_evidence', 'triage', 'dismiss'], owner: [], approver: [] }],
    ['needs_evidence', { reporter: ['add_evidence'], triager: ['add_evidence', 'dismiss'], owner: [], approver: [] }],
    ['triaged', { reporter: ['add_evidence'], triager: ['add_evidence', 'reclassify', 'reassign'], owner: ['start_fix'], approver: [] }],
    ['fixing', { reporter: ['add_evidence'], triager: ['add_evidence', 'reclassify', 'reassign', 'link_regression_case'], owner: ['propose_fix', 'link_regression_case'], approver: [] }],
    ['fix_proposed', { reporter: ['add_evidence'], triager: ['add_evidence', 'reclassify', 'link_regression_case'], owner: ['link_regression_case'], approver: ['reject_fix', 'approve_fix'] }],
    ['verified', { reporter: ['add_evidence'], triager: ['add_evidence', 'link_regression_case'], owner: ['link_regression_case'], approver: ['waive_regression', 'close'] }],
    ['closed', { reporter: [], triager: ['reopen'], owner: [], approver: ['reopen'] }],
    ['dismissed', { reporter: [], triager: ['reopen'], owner: [], approver: ['reopen'] }],
  ];
  const owner = { id: 'u-aiko', team: 'support-ai' };
  it.each(TABLE)('in state %s', (state, byRole) => {
    for (const [role, events] of Object.entries(byRole)) expect([role, permittedEvents({ state, owner }, { id: 'u-aiko', role: role as Role })]).toEqual([role, events]);
    expect(permittedEvents({ state, owner }, { id: 'u-ravi', role: 'owner' })).toEqual([]);
  });
  it('covers every event type', () => {
    expect(new Set(TABLE.flatMap(([, r]) => Object.values(r).flat()))).toEqual(new Set(EVENT_TYPES));
  });
});
