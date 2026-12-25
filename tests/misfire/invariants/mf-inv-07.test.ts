// MF-INV-7, separation of duties: the proposer of the cycle's latest accepted fix neither approves it nor waives its case.
import { expect, it } from 'vitest';
import { replay } from '../../../src/lib/misfire';
import { build, config, lastCode, log, PEOPLE, run, TO_VERIFIED } from '../helpers';

const aikoApproves = { ...PEOPLE.aiko, role: 'approver' } as const;

it('mf-inv-7/self-approval', () => {
  const { incident_id, events } = log('LC-02');
  expect(replay(incident_id, events, config).results[7]).toEqual({ seq: 8, code: 'SELF_APPROVAL' });
  expect(lastCode('report', 'triage', 'start_fix', 'propose_fix', ['approve_fix', { actor: aikoApproves }])).toBe('SELF_APPROVAL');
});

it('mf-inv-7/self-waiver', () => expect(lastCode(...TO_VERIFIED, ['waive_regression', { actor: aikoApproves }])).toBe('SELF_APPROVAL'));

it('mf-inv-7/after-reject-and-repropose', () => {
  const lena = { id: 'u-lena', role: 'owner', team: 'support-ai' } as const;
  const before = [
    'report', 'triage', 'start_fix', 'propose_fix', 'reject_fix', ['reassign', { payload: { owner: { id: lena.id, team: lena.team } } }], ['start_fix', { actor: lena }], ['propose_fix', { actor: lena }],
  ] as Parameters<typeof build>;
  expect(run(build(...before))).toMatchObject({ state: 'fix_proposed', fix: { proposed_by: 'u-lena' } });
  expect(lastCode(...before, ['approve_fix', { actor: { ...lena, role: 'approver' } }])).toBe('SELF_APPROVAL');
  expect(lastCode(...before, ['approve_fix', { actor: aikoApproves }])).toBe('OK'); // the earlier proposer may
});
