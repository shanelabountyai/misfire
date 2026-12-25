import { describe, expect, it } from 'vitest';
import { canonicalJson } from '../../src/lib/misfire';
import { thrownCode } from './helpers';

describe('canonicalJson', () => {
  it('sorts keys by UTF-16 code unit at every depth, keeps array order, writes no whitespace', () => {
    expect(canonicalJson({ b: [2, 1, { z: null, a: true }], a: 'x\n"é', B: -0, '10': 1, '9': 2 })).toBe('{"10":1,"9":2,"B":0,"a":"x\\n\\"é","b":[2,1,{"a":true,"z":null}]}');
  });
  it('INPUT_INVALID for what JSON cannot hold', () => {
    for (const v of [undefined, () => 1, NaN, Infinity, 1n, Symbol('x'), { a: undefined }, [undefined], new Array(1), new Map()]) expect(thrownCode(() => canonicalJson(v))).toBe('INPUT_INVALID');
  });
});
