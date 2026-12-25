import { describe, expect, it } from 'vitest';
import { diff, run } from '../../scripts/misfire/cases';
import { config, golden } from './helpers';

describe('golden: clocks', () => {
  it.each(golden.clocks.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    expect(diff(c.expected, run('clocks', c, golden, config))).toEqual([]);
  });
});
