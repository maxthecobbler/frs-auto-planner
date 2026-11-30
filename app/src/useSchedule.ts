import { useDeferredValue, useMemo } from 'react';
import { simulateFuel, type FuelSim } from '../../shared/fuel';
import { buildSchedule, type Schedule } from '../../shared/schedule';
import { robotKey, useStore } from './store';
import { gameOf, type Routine } from '../../shared/routine';
import { ballStats, type BallStats } from '../../shared/robots';
import type { GameDef } from '../../shared/field';

export function useRoutine(): Routine {
  return useStore((s) => s.routines.find((r) => r.id === s.currentId) ?? s.routines[0]);
}

export function useGame(): GameDef {
  return gameOf(useRoutine());
}

/** Rebuilt: the current auto's robot numbers with the user's per-robot changes (null in other games). */
export function useBallStats(): BallStats | null {
  const r = useRoutine();
  const over = useStore((s) => s.ballOverrides[robotKey(r.robotId)]);
  return useMemo(() => (gameOf(r).id === 'rebuilt' ? ballStats(r.robotId, over) : null), [r, over]);
}

/** When the auto first runs the intake (null if it never does). */
export function firstIntakeTime(sched: Schedule, game: GameDef): number | null {
  let t: number | null = null;
  for (const sp of sched.spans) if (sp.button === game.roles.intake && (t === null || sp.t0 < t)) t = sp.t0;
  return t;
}

export function useSchedule(): Schedule {
  const r = useRoutine();
  return useMemo(() => buildSchedule(r), [r]);
}

/**
 * Rebuilt ball simulation for the current auto (null for other games or when hidden).
 * Runs on a deferred copy of the routine so dragging a waypoint stays smooth.
 */
export function useFuelSim(): FuelSim | null {
  const r = useDeferredValue(useRoutine());
  const show = useStore((s) => s.showFuel);
  const stats = useStore((s) => s.ballOverrides[robotKey(r.robotId)]);
  return useMemo(() => (show && gameOf(r).id === 'rebuilt' ? simulateFuel(r, buildSchedule(r), { stats }) : null), [r, show, stats]);
}

export const fmtDeg = (rad: number) => Math.round((((rad * 180) / Math.PI) % 360 + 540) % 360 - 180);
