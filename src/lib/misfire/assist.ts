import { lowerAscii } from './canonical';
import type { Config } from './config';

export type Suggestion = { type: string | null; matched: string[] };
export interface ModelPort {
  suggest(text: string): Suggestion;
}

/** The only implementation in this repository (D-4): a keyword matcher. It is not a model and makes no call. */
export class FakeModel implements ModelPort {
  constructor(private readonly config: Config) {}

  suggest(text: string): Suggestion {
    const tokens = ` ${(lowerAscii(text).match(/[a-z0-9]+/g) ?? []).join(' ')} `;
    let best: Suggestion = { type: null, matched: [] };
    for (const { id } of this.config.taxonomy.types) {
      const { keywords } = this.config.assistKeywords;
      const matched = (Object.hasOwn(keywords, id) ? keywords[id]! : []).filter((k) => tokens.includes(` ${k} `));
      if (matched.length > best.matched.length) best = { type: id, matched }; // strictly more: a tie stays with the earlier type
    }
    return best;
  }
}

/** PRD 12. Anything but a usable suggestion gives the template fallback. The result decides nothing. */
export function suggestType(text: string, config: Config, port: ModelPort, enabled: boolean): Suggestion & { fallback: boolean; source: 'fake' } {
  const fallback = { type: null, matched: [], fallback: true, source: 'fake' as const };
  if (!enabled) return fallback;
  try {
    const { type, matched } = port.suggest(text);
    const usable = config.taxonomy.types.some((t) => t.id === type) && Array.isArray(matched) && matched.length > 0 && matched.every((m) => typeof m === 'string');
    return usable ? { type, matched: [...matched], fallback: false, source: 'fake' } : fallback;
  } catch {
    return fallback;
  }
}
