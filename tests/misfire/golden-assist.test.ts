import { describe, expect, it } from 'vitest';
import { diff, run } from '../../scripts/misfire/cases';
import { config, golden } from './helpers';

describe('golden: assist', () => {
  it.each(golden.assist.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    expect(diff(c.expected, run('assist', c, golden, config))).toEqual([]);
  });
});
