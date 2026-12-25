import { describe, expect, it } from 'vitest';
import { diff, run } from '../../scripts/misfire/cases';
import { config, golden } from './helpers';

describe('golden: lifecycle', () => {
  it.each(golden.lifecycle.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    expect(diff(c.expected, run('lifecycle', c, golden, config))).toEqual([]);
  });
});
