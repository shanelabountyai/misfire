// MF-INV-6, severity floor: no accepted `triage` or `reclassify` leaves a severity less severe than the floor.
import { expect, it } from 'vitest';
import { build, config, lastCode, run, VALID } from '../helpers';
import { severityFloor } from '../../../src/lib/misfire';

const { types, audiences, severities } = config.taxonomy;
const bools = [true, false];

it('mf-inv-6/floor-all-combinations', () => {
  let combinations = 0;
  for (const { id: type } of types) for (const audience of audiences) for (const personal_data of bools) for (const reached_customer of bools) {
    const flags = { audience, personal_data, reached_customer };
    const { floor } = severityFloor({ type, flags }, config);
    const report = ['report', { payload: { ...VALID.report, flags } }] as const;
    severities.forEach((severity, i) => {
      const below = i > severities.indexOf(floor); // later in the list is less severe (PRD 6.1)
      const triage = { ...VALID.triage, type, severity, override_reason: 'They know this one.' };
      const got = [lastCode([...report], ['triage', { payload: triage }]), lastCode([...report], ['triage', { payload: { ...triage, type: 'other', severity: 'S1' } }], ['reclassify', { payload: { type, severity } }])];
      expect([type, flags, severity, ...got]).toEqual([type, flags, severity, ...Array(2).fill(below ? 'SEVERITY_BELOW_FLOOR' : 'OK')]);
      combinations++;
    });
  }
  expect(combinations).toBe(6 * 2 * 2 * 2 * 4);
});

it('mf-inv-6/flags-in-payload', () => {
  const flags = { audience: 'external', personal_data: false, reached_customer: true }; // `wrong` now has floor S2 (SR-5)
  expect(lastCode('report', 'triage')).toBe('OK'); // S3 is allowed under the report's flags
  expect(lastCode('report', ['triage', { payload: { ...VALID.triage, flags } }])).toBe('SEVERITY_BELOW_FLOOR');
  expect(lastCode('report', 'triage', ['reclassify', { payload: { type: 'wrong', severity: 'S3', flags } }])).toBe('SEVERITY_BELOW_FLOOR');
  // Flags accepted with a triage stay in force for the next event that sends none.
  const v = run(build('report', ['triage', { payload: { ...VALID.triage, severity: 'S2', flags } }], ['reclassify', { payload: { type: 'wrong', severity: 'S3' } }]));
  expect(v).toMatchObject({ flags, severity: 'S2', results: [{ code: 'OK' }, { code: 'OK' }, { code: 'SEVERITY_BELOW_FLOOR' }] });
});
