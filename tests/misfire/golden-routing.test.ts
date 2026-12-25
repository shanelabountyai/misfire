import { describe, expect, it } from 'vitest';
import { diff, run } from '../../scripts/misfire/cases';
import { config, golden } from './helpers';

describe('golden: routing', () => {
  it.each(golden.routing.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    expect(diff(c.expected, run('routing', c, golden, config))).toEqual([]);
  });
});
