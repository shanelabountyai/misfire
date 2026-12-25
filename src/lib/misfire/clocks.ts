import type { Config } from './config';
import { MisfireError } from './errors';
import { type IncidentEvent, replay } from './lifecycle';
import { addMinutes, minutesBetween, toMinutes } from './time';

export type ClockStatus = 'cancelled' | 'met' | 'missed' | 'breached' | 'at_risk' | 'on_track';
export type Clock = { status: ClockStatus; started_at: string; target_min: number; elapsed_min: number; remaining_min: number; due_at: string };
export type Clocks = { cycle: number; triage: Clock | null; resolution: (Clock & { provisional: boolean }) | null; loop: Clock | null };
type End = { at: string; how: 'stopped' | 'cancelled' } | null;

const BPS = 10000;

function clock(started_at: string, end: End, target_min: number, now: string, at_risk_bps: number): Clock {
  const elapsed_min = minutesBetween(started_at, end?.at ?? now);
  const remaining_min = target_min - elapsed_min;
  const status = (): ClockStatus => {
    if (end?.how === 'cancelled') return 'cancelled';
    if (end) return elapsed_min <= target_min ? 'met' : 'missed';
    if (elapsed_min > target_min) return 'breached';
    return remaining_min * BPS <= target_min * at_risk_bps ? 'at_risk' : 'on_track';
  };
  return { status: status(), started_at, target_min, elapsed_min, remaining_min, due_at: addMinutes(started_at, target_min) };
}

/** PRD 8: the three clocks of the current cycle at `now`. */
export function clocks(incidentId: string, events: readonly IncidentEvent[], config: Config, now: string): Clocks {
  const view = replay(incidentId, events, config);
  const nowMin = toMinutes(now);
  if (events.some((e) => toMinutes(e.at) > nowMin)) throw new MisfireError('NOW_BEFORE_EVENT', now);

  const { policy } = config;
  const { cycle_started_at: start, triaged_at, verified_at, ended_at, ended_as } = view.facts;
  if (start === null) return { cycle: view.cycle, triage: null, resolution: null, loop: null };

  const cancelled: End = ended_as === 'dismissed' && ended_at ? { at: ended_at, how: 'cancelled' } : null;
  const stop = (at: string | null): End => (at === null ? cancelled : { at, how: 'stopped' });
  // A cycle that already has a severity without a triage of its own began by reopening a closed incident.
  const beganTriaged = triaged_at === null && view.severity !== null;
  // The severity in force is also the one at the stop: nothing reclassifies an incident once its fix is approved.
  const provisional = view.severity === null;
  const resolveTarget = policy.resolve_target_min[view.severity ?? policy.provisional_severity]!;

  return {
    cycle: view.cycle,
    triage: beganTriaged ? null : clock(start, stop(triaged_at), policy.triage_target_min, now, policy.at_risk_bps),
    resolution: { ...clock(start, stop(verified_at), resolveTarget, now, policy.at_risk_bps), provisional },
    loop: verified_at === null ? null : clock(verified_at, stop(ended_at), policy.close_loop_target_min, now, policy.at_risk_bps),
  };
}
