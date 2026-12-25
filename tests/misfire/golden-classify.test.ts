import { describe, expect, it } from 'vitest';
import { diff, run } from '../../scripts/misfire/cases';
import { config, golden } from './helpers';

describe('golden: classify', () => {
  it.each(golden.classify.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    expect(diff(c.expected, run('classify', c, golden, config))).toEqual([]);
  });
});
