import type { Config } from './config';
import { MisfireError } from './errors';
import { type IncidentEvent, replay } from './lifecycle';
import { toYardstickItem, type YardstickItem } from './regression';

export type Provenance = { case_id: string; incident_id: string; cycle: number; seq: number; closed_at: string };
export type Suite = { name: string; description: string; scorers: Record<string, unknown>[]; items: YardstickItem[] };
export type SuiteExport = { feature_id: string; file_name: string; suite: Suite; provenance: Provenance[] };

const SCORERS = () => [
  { name: 'contains-all' },
  { name: 'regex', key: 'must-not-contain', options: { fullmatch: true, ignore_case: true } },
  { name: 'refusal-expected' },
];
const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** PRD 11.2: one Yardstick suite per feature, from the untainted cases of incidents that are closed now. */
export function exportSuites(incidents: readonly { incident_id: string; events: readonly IncidentEvent[] }[], config: Config): SuiteExport[] {
  if (new Set(incidents.map((i) => i.incident_id)).size !== incidents.length) throw new MisfireError('INPUT_INVALID', 'an incident id is listed twice');
  const byFeature = new Map<string, { item: YardstickItem; from: Provenance }[]>();
  for (const { incident_id, events } of incidents) {
    const view = replay(incident_id, events, config);
    if (view.state !== 'closed') continue;
    for (const c of view.cases) {
      if (c.tainted) continue;
      const rows = byFeature.get(view.feature_id!) ?? [];
      rows.push({
        item: toYardstickItem(c, c.case_id, view.type!),
        from: { case_id: c.case_id, incident_id, cycle: c.cycle, seq: c.seq, closed_at: view.facts.ended_at! },
      });
      byFeature.set(view.feature_id!, rows);
    }
  }
  return [...byFeature.entries()].sort(([a], [b]) => byCodeUnit(a, b)).map(([feature_id, unsorted]) => {
    const rows = [...unsorted].sort((a, b) => byCodeUnit(a.item.id, b.item.id));
    return {
      feature_id,
      file_name: `misfire-${feature_id}.suite.json`,
      suite: {
        name: `misfire-${feature_id}`,
        description: `Regression cases exported by Misfire from closed incidents on feature ${feature_id}. Synthetic data.`,
        scorers: SCORERS(),
        items: rows.map((r) => r.item),
      },
      provenance: rows.map((r) => r.from),
    };
  });
}
