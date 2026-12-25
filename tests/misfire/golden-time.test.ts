import { describe, expect, it } from 'vitest';
import { diff, run } from '../../scripts/misfire/cases';
import { config, golden } from './helpers';

describe('golden: time', () => {
  it.each(golden.time.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    expect(diff(c.expected, run('time', c, golden, config))).toEqual([]);
  });
});
