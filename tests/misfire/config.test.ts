import { describe, expect, it } from 'vitest';
import { type ConfigDocs, loadConfig } from '../../src/lib/misfire';
import { clone, docs, thrownCode } from './helpers';

/* eslint-disable @typescript-eslint/no-explicit-any -- each case breaks one document in place */
type Docs = Record<keyof ConfigDocs, any>;
const CASES: [name: string, message: RegExp, change: (d: Docs) => void][] = [
  ['routing: the last rule has conditions', /routingRules\.rules/, (d) => { d.routingRules.rules[2].when = { type: ['wrong'] }; }],
  ['routing: no rules', /routingRules\.rules/, (d) => { d.routingRules.rules = []; }],
  ['routing: unknown type', /routingRules\.rules\.0\.when\.type/, (d) => { d.routingRules.rules[0].when.type = ['nope']; }],
  ['routing: unknown severity', /routingRules\.rules\.0\.when\.severity/, (d) => { d.routingRules.rules[0].when.severity = ['S9']; }],
  ['routing: unknown feature', /routingRules\.rules\.0\.when\.feature_id/, (d) => { d.routingRules.rules[0].when.feature_id = ['nope']; }],
  ['routing: unknown team', /routingRules\.rules\.0\.to\.team/, (d) => { d.routingRules.rules[0].to.team = 'nope'; }],
  ['routing: both kinds of target', /routingRules\.rules\.0\.to/, (d) => { d.routingRules.rules[0].to.feature_team = true; }],
  ['routing: feature_team false', /routingRules\.rules\.2\.to/, (d) => { d.routingRules.rules[2].to = { feature_team: false }; }],
  ['severity rule: unknown type', /severityRules\.rules\.0\.when\.type/, (d) => { d.severityRules.rules[0].when.type = ['nope']; }],
  ['severity rule: unknown audience', /severityRules\.rules\.1\.when\.audience/, (d) => { d.severityRules.rules[1].when.audience = ['nope']; }],
  ['severity rule: unknown severity', /severityRules\.rules\.0\.min_severity/, (d) => { d.severityRules.rules[0].min_severity = 'S9'; }],
  ['feature with an unknown team', /features\.features\.0\.team/, (d) => { d.features.features[0].team = 'nope'; }],
  ['feature id with a capital', /features\.features\.0\.id/, (d) => { d.features.features[0].id = 'Support'; }],
  ['missing resolve target', /policy\.resolve_target_min\.S3/, (d) => { delete d.policy.resolve_target_min.S3; }],
  ['resolve target for an unknown severity', /policy\.resolve_target_min/, (d) => { d.policy.resolve_target_min.S9 = 1; }],
  ['target of zero', /policy\.triage_target_min/, (d) => { d.policy.triage_target_min = 0; }],
  ['target not an integer', /policy\.resolve_target_min\.S1/, (d) => { d.policy.resolve_target_min.S1 = 1.5; }],
  ['target as text', /policy\.close_loop_target_min/, (d) => { d.policy.close_loop_target_min = '2880'; }],
  ['at_risk_bps above 10000', /policy\.at_risk_bps/, (d) => { d.policy.at_risk_bps = 10001; }],
  ['at_risk_bps below 0', /policy\.at_risk_bps/, (d) => { d.policy.at_risk_bps = -1; }],
  ['provisional_severity not a severity', /policy\.provisional_severity/, (d) => { d.policy.provisional_severity = 'S9'; }],
  ['keyword type not in the taxonomy', /assistKeywords\.keywords/, (d) => { d.assistKeywords.keywords.nope = ['x']; }],
  ['keyword with a capital', /assistKeywords\.keywords\.wrong\.0/, (d) => { d.assistKeywords.keywords.wrong[0] = 'Wrong'; }],
  ['keyword with a double space', /assistKeywords\.keywords\.wrong\.0/, (d) => { d.assistKeywords.keywords.wrong[0] = 'made  up'; }],
  ['repeated keyword', /assistKeywords\.keywords\.wrong/, (d) => { d.assistKeywords.keywords.wrong.push('wrong'); }],
  ['reasons without duplicate', /reasons\.dismiss_reasons/, (d) => { d.reasons.dismiss_reasons = ['not_ai_output']; }],
  ['reasons without covered_by_existing_case', /reasons\.waiver_reasons/, (d) => { d.reasons.waiver_reasons = ['feature_retired']; }],
  ['repeated type', /taxonomy\.types/, (d) => { d.taxonomy.types.push(d.taxonomy.types[0]); }],
  ['repeated severity', /taxonomy\.severities/, (d) => { d.taxonomy.severities.push('S1'); }],
  ['repeated audience', /taxonomy\.audiences/, (d) => { d.taxonomy.audiences.push('internal'); }],
  ['repeated evidence kind', /taxonomy\.evidence_kinds/, (d) => { d.taxonomy.evidence_kinds.push('log_ref'); }],
  ['repeated team', /teams\.teams/, (d) => { d.teams.teams.push('brand'); }],
  ['repeated feature', /features\.features/, (d) => { d.features.features.push(d.features.features[0]); }],
  ['repeated severity rule', /severityRules\.rules/, (d) => { d.severityRules.rules.push(d.severityRules.rules[0]); }],
  ['repeated routing rule', /routingRules\.rules/, (d) => { d.routingRules.rules.unshift(d.routingRules.rules[0]); }],
  ['repeated root cause', /reasons\.root_causes/, (d) => { d.reasons.root_causes.push('unknown'); }],
  ['unknown key in a document', /policy: .*extra/, (d) => { d.policy.extra = 1; }],
  ['unknown key in a rule', /severityRules\.rules\.0: .*extra/, (d) => { d.severityRules.rules[0].extra = 1; }],
  ['unknown key in a when', /severityRules\.rules\.0\.when: .*extra/, (d) => { d.severityRules.rules[0].when.extra = 1; }],
  ['a missing document', /^CONFIG_INVALID: teams:/, (d) => { delete d.teams; }],
];

describe('loadConfig', () => {
  it('accepts the committed documents', () => expect(thrownCode(() => loadConfig(docs))).toBe('nothing thrown'));
  it.each(CASES)('CONFIG_INVALID, naming the document and path: %s', (_name, message, change) => {
    const d = clone(docs) as Docs;
    change(d);
    expect(thrownCode(() => loadConfig(d))).toBe('CONFIG_INVALID');
    expect(() => loadConfig(d)).toThrow(message);
  });
});
