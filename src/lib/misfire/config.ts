import { z } from 'zod';
import { MisfireError } from './errors';

const text = z.string().refine((s) => s.trim() !== '', 'blank string');
const slug = z.string().regex(/^[a-z0-9-]+$/);
const positive = z.number().int().positive();
const noRepeats = (ids: readonly string[]): boolean => new Set(ids).size === ids.length;
const ids = z.array(text).refine(noRepeats, 'repeated id');
const idsOfItems = (items: readonly { id: string }[]): boolean => noRepeats(items.map((i) => i.id));

const SCHEMAS = {
  taxonomy: z.strictObject({
    types: z.array(z.strictObject({ id: text, label: text })).refine(idsOfItems, 'repeated id'),
    severities: ids,
    evidence_kinds: ids,
    audiences: ids,
  }),
  severityRules: z.strictObject({
    rules: z.array(z.strictObject({
      id: text,
      when: z.strictObject({ type: ids.optional(), audience: ids.optional(), personal_data: z.boolean().optional(), reached_customer: z.boolean().optional() }),
      min_severity: text,
    })).refine(idsOfItems, 'repeated id'),
  }),
  teams: z.strictObject({ teams: z.array(slug).refine(noRepeats, 'repeated id') }),
  features: z.strictObject({ features: z.array(z.strictObject({ id: slug, label: text, team: slug })).refine(idsOfItems, 'repeated id') }),
  routingRules: z.strictObject({
    rules: z.array(z.strictObject({
      id: text,
      when: z.strictObject({ type: ids.optional(), severity: ids.optional(), feature_id: ids.optional() }),
      to: z.union([z.strictObject({ team: slug }), z.strictObject({ feature_team: z.literal(true) })]),
    })).refine(idsOfItems, 'repeated id'),
  }),
  policy: z.strictObject({
    triage_target_min: positive,
    resolve_target_min: z.record(z.string(), positive),
    close_loop_target_min: positive,
    at_risk_bps: z.number().int().min(0).max(10000),
    provisional_severity: text,
  }),
  reasons: z.strictObject({ fix_kinds: ids, root_causes: ids, dismiss_reasons: ids, waiver_reasons: ids }),
  assistKeywords: z.strictObject({
    keywords: z.record(z.string(), z.array(z.string().regex(/^[a-z0-9]+( [a-z0-9]+)*$/)).refine(noRepeats, 'repeated keyword')),
  }),
};
type DocName = keyof typeof SCHEMAS;

/** Each value is the parsed JSON of one file under config/misfire/. */
export type ConfigDocs = Record<DocName, unknown>;
export type Config = { readonly [K in DocName]: z.infer<(typeof SCHEMAS)[K]> };

/** The two reason ids the engines give a meaning to (PRD 6.6). */
export const DUPLICATE = 'duplicate';
export const COVERED = 'covered_by_existing_case';

export function loadConfig(docs: ConfigDocs): Config {
  const fail = (doc: DocName, path: string, why: string): never => {
    throw new MisfireError('CONFIG_INVALID', `${doc}${path && `.${path}`}: ${why}`);
  };
  const parse = <K extends DocName>(doc: K): Config[K] => {
    const r = SCHEMAS[doc].safeParse(docs[doc]);
    if (r.success) return r.data as Config[K];
    const issue = r.error.issues[0];
    return fail(doc, (issue?.path ?? []).join('.'), issue?.message ?? 'invalid');
  };
  const cfg: Config = {
    taxonomy: parse('taxonomy'), severityRules: parse('severityRules'), teams: parse('teams'), features: parse('features'),
    routingRules: parse('routingRules'), policy: parse('policy'), reasons: parse('reasons'), assistKeywords: parse('assistKeywords'),
  };

  const known = (doc: DocName, path: string, values: readonly string[] | undefined, allowed: readonly string[]) => {
    for (const v of values ?? []) if (!allowed.includes(v)) fail(doc, path, `unknown id "${v}"`);
  };
  const { severities, audiences } = cfg.taxonomy;
  const types = cfg.taxonomy.types.map((t) => t.id);
  const { teams } = cfg.teams;

  cfg.severityRules.rules.forEach((r, i) => {
    known('severityRules', `rules.${i}.when.type`, r.when.type, types);
    known('severityRules', `rules.${i}.when.audience`, r.when.audience, audiences);
    known('severityRules', `rules.${i}.min_severity`, [r.min_severity], severities);
  });
  cfg.features.features.forEach((f, i) => known('features', `features.${i}.team`, [f.team], teams));
  cfg.routingRules.rules.forEach((r, i) => {
    known('routingRules', `rules.${i}.when.type`, r.when.type, types);
    known('routingRules', `rules.${i}.when.severity`, r.when.severity, severities);
    known('routingRules', `rules.${i}.when.feature_id`, r.when.feature_id, cfg.features.features.map((f) => f.id));
    if ('team' in r.to) known('routingRules', `rules.${i}.to.team`, [r.to.team], teams);
  });
  const last = cfg.routingRules.rules.at(-1);
  if (!last || Object.keys(last.when).length > 0) fail('routingRules', 'rules', 'the last rule must have an empty "when"');

  known('policy', 'resolve_target_min', Object.keys(cfg.policy.resolve_target_min), severities);
  for (const s of severities) if (!Object.hasOwn(cfg.policy.resolve_target_min, s)) fail('policy', `resolve_target_min.${s}`, 'missing target');
  known('policy', 'provisional_severity', [cfg.policy.provisional_severity], severities);
  if (!cfg.reasons.dismiss_reasons.includes(DUPLICATE)) fail('reasons', 'dismiss_reasons', `"${DUPLICATE}" is required`);
  if (!cfg.reasons.waiver_reasons.includes(COVERED)) fail('reasons', 'waiver_reasons', `"${COVERED}" is required`);
  known('assistKeywords', 'keywords', Object.keys(cfg.assistKeywords.keywords), types);
  return cfg;
}
