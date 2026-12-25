import { describe, expect, it } from 'vitest';
import { FakeModel, type ModelPort, suggestType, type Suggestion } from '../../src/lib/misfire';
import { config } from './helpers';

const FALLBACK = { type: null, matched: [], fallback: true, source: 'fake' };
const port = (answer: unknown): ModelPort => ({ suggest: () => answer as Suggestion });

describe('assist', () => {
  it.each([
    ['an unknown type', { type: 'nope', matched: ['x'] }], ['matched that is not a list', { type: 'wrong', matched: 'wrong' }], ['matched with a non-string', { type: 'wrong', matched: [1] }],
    ['a type with nothing matched', { type: 'wrong', matched: [] }], ['null', null], ['nothing', undefined],
  ])('a port that returns %s gives the fallback', (_name, answer) => expect(suggestType('wrong', config, port(answer), true)).toEqual(FALLBACK));
  it('a port that throws gives the fallback', () => {
    expect(suggestType('wrong', config, { suggest: () => { throw new Error('down'); } }, true)).toEqual(FALLBACK);
  });
  it('the port is not asked when the assist is off', () => {
    let asked = 0;
    expect(suggestType('wrong', config, { suggest: () => { asked++; return { type: 'wrong', matched: ['wrong'] }; } }, false)).toEqual(FALLBACK);
    expect(asked).toBe(0);
  });
  it('the fake matches whole consecutive tokens, whatever the punctuation and letter case', () => {
    const fake = new FakeModel(config);
    expect(fake.suggest('MADE-UP!')).toEqual({ type: 'hallucinated', matched: ['made up'] });
    expect(fake.suggest('stone overtones')).toEqual({ type: null, matched: [] });
    expect(fake.suggest('')).toEqual({ type: null, matched: [] });
  });
});
