import type { Config } from './config';
import { MisfireError } from './errors';

/** PRD 6.4: the first matching rule, in file order. The last rule always matches (loadConfig checks it). */
export function route(input: { type: string; severity: string; feature_id: string }, config: Config): { rule_id: string; team: string } {
  const feature = config.features.features.find((f) => f.id === input.feature_id);
  if (!feature || !config.taxonomy.types.some((t) => t.id === input.type) || !config.taxonomy.severities.includes(input.severity)) {
    throw new MisfireError('INPUT_INVALID', `unknown type, severity or feature in ${JSON.stringify(input)}`);
  }
  const rule = config.routingRules.rules.find(({ when }) =>
    (when.type?.includes(input.type) ?? true) &&
    (when.severity?.includes(input.severity) ?? true) &&
    (when.feature_id?.includes(input.feature_id) ?? true))!;
  return { rule_id: rule.id, team: 'team' in rule.to ? rule.to.team : feature.team };
}
