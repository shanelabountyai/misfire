import type { Config } from './config';
import { MisfireError } from './errors';

export type Flags = { audience: string; personal_data: boolean; reached_customer: boolean };

/** Position in the taxonomy's list, most severe first. */
function rank(severity: string, config: Config): number {
  const i = config.taxonomy.severities.indexOf(severity);
  if (i < 0) throw new MisfireError('INPUT_INVALID', `unknown severity "${severity}"`);
  return i;
}

export const isLessSevere = (a: string, b: string, config: Config): boolean => rank(a, config) > rank(b, config);

/** PRD 6.2: every matching rule counts, and the most severe minimum wins. No match gives the least severe. */
export function severityFloor(input: { type: string; flags: Flags }, config: Config): { floor: string; matched: string[] } {
  const { type, flags } = input;
  if (!config.taxonomy.types.some((t) => t.id === type)) throw new MisfireError('INPUT_INVALID', `unknown type "${type}"`);
  if (!config.taxonomy.audiences.includes(flags.audience)) throw new MisfireError('INPUT_INVALID', `unknown audience "${flags.audience}"`);
  const hits = config.severityRules.rules.filter(({ when }) =>
    (when.type?.includes(type) ?? true) &&
    (when.audience?.includes(flags.audience) ?? true) &&
    (when.personal_data === undefined || when.personal_data === flags.personal_data) &&
    (when.reached_customer === undefined || when.reached_customer === flags.reached_customer));
  const least = config.taxonomy.severities.at(-1)!; // never empty: policy names one of them
  return {
    floor: hits.reduce((floor, r) => (isLessSevere(floor, r.min_severity, config) ? r.min_severity : floor), least),
    matched: hits.map((r) => r.id),
  };
}
