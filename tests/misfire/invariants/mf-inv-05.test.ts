// MF-INV-5, only the table: for every state, event and role the code is the one PRD 7.3 and 7.5 give.
import { expect, it } from 'vitest';
import type { EventType, Role, State } from '../../../src/lib/misfire';
import { build, lastCode, PEOPLE, run, SENDER, TO_VERIFIED, VALID } from '../helpers';

// PRD 7.3, transcribed by hand: event | from | actor. Not taken from the engine.
const PRD_7_3 = `
report               | null                                                         | reporter
request_evidence     | reported                                                     | triager
add_evidence         | reported needs_evidence triaged fixing fix_proposed verified | reporter triager
triage               | reported                                                     | triager
dismiss              | reported needs_evidence                                      | triager
reclassify           | triaged fixing fix_proposed                                  | triager
reassign             | triaged fixing                                               | triager
start_fix            | triaged                                                      | owner
propose_fix          | fixing                                                       | owner
reject_fix           | fix_proposed                                                 | approver
approve_fix          | fix_proposed                                                 | approver
link_regression_case | fixing fix_proposed verified                                 | owner triager
waive_regression     | verified                                                     | approver
close                | verified                                                     | approver
reopen               | closed dismissed                                             | triager approver`;
const TABLE = PRD_7_3.trim().split('\n').map((row) => row.split('|').map((cell) => cell.trim().split(' '))) as [[EventType], string[], string[]][];

/** A log that ends in each state. `verified` holds a linked case, so its `close` fails no later check. */
const verified = [...TO_VERIFIED, 'link_regression_case'] as const;
const REACH: Record<State | 'null', readonly Parameters<typeof build>[number][]> = {
  null: [], reported: ['report'], needs_evidence: ['report', 'request_evidence'], triaged: ['report', 'triage'], fixing: ['report', 'triage', 'start_fix'],
  fix_proposed: ['report', 'triage', 'start_fix', 'propose_fix'], verified, closed: [...verified, 'close'], dismissed: ['report', 'dismiss'],
};
const ROLES: Role[] = ['reporter', 'triager', 'owner', 'approver'];
// An `owner` here is Aiko, the assigned owner; the others are not the person who proposed the fix.
const AS: Record<Role, (typeof SENDER)[EventType]> = { reporter: PEOPLE.priya, triager: PEOPLE.tomasz, owner: PEOPLE.aiko, approver: PEOPLE.dolores };

it('mf-inv-5/every-cell', () => {
  expect(TABLE.map(([[t]]) => t).sort()).toEqual(Object.keys(VALID).sort());
  let cells = 0;
  for (const [state, steps] of Object.entries(REACH)) {
    expect(String(run(build(...steps)).state)).toBe(state);
    for (const [[event], from, by] of TABLE) {
      for (const role of ROLES) {
        const want = !from.includes(state) ? 'NO_SUCH_TRANSITION' : !by.includes(role) ? 'NOT_PERMITTED' : 'OK';
        expect([state, event, role, lastCode(...steps, [event, { actor: AS[role] }])]).toEqual([state, event, role, want]);
        cells++;
      }
    }
  }
  expect(cells).toBe(9 * 15 * 4);
});

it('mf-inv-5/transitions-land-where-the-table-says', () => {
  const lands: [EventType, State | 'null', State][] = [
    ['report', 'null', 'reported'], ['request_evidence', 'reported', 'needs_evidence'], ['triage', 'reported', 'triaged'],
    ['add_evidence', 'reported', 'reported'], ['add_evidence', 'needs_evidence', 'reported'], ['add_evidence', 'triaged', 'triaged'], ['add_evidence', 'fixing', 'fixing'],
    ['add_evidence', 'fix_proposed', 'fix_proposed'], ['add_evidence', 'verified', 'verified'],
    ['dismiss', 'reported', 'dismissed'], ['dismiss', 'needs_evidence', 'dismissed'],
    ['reclassify', 'triaged', 'triaged'], ['reclassify', 'fixing', 'fixing'], ['reclassify', 'fix_proposed', 'fix_proposed'],
    ['reassign', 'triaged', 'triaged'], ['reassign', 'fixing', 'triaged'], ['start_fix', 'triaged', 'fixing'], ['propose_fix', 'fixing', 'fix_proposed'],
    ['reject_fix', 'fix_proposed', 'fixing'], ['approve_fix', 'fix_proposed', 'verified'],
    ['link_regression_case', 'fixing', 'fixing'], ['link_regression_case', 'fix_proposed', 'fix_proposed'], ['link_regression_case', 'verified', 'verified'],
    ['waive_regression', 'verified', 'verified'], ['close', 'verified', 'closed'], ['reopen', 'closed', 'triaged'], ['reopen', 'dismissed', 'reported'],
  ];
  expect(lands).toHaveLength(TABLE.reduce((n, [, from]) => n + from.length, 0));
  for (const [event, from, to] of lands) expect([event, from, run(build(...REACH[from], event)).state]).toEqual([event, from, to]);
});

it('mf-inv-5/assigned-owner-only', () => {
  const other = { id: 'u-ravi', role: 'owner', team: 'support-ai' } as const;
  expect(lastCode(...REACH.triaged, ['start_fix', { actor: other }])).toBe('NOT_PERMITTED');
  expect(lastCode(...REACH.fixing, ['propose_fix', { actor: other }])).toBe('NOT_PERMITTED');
  for (const s of ['fixing', 'fix_proposed', 'verified'] as const) expect(lastCode(...REACH[s], ['link_regression_case', { actor: other }])).toBe('NOT_PERMITTED');
});
