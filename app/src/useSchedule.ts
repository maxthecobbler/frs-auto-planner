import { useDeferredValue, useMemo } from 'react';
import { simulateFuel, type FuelSim } from '../../shared/fuel';
import { buildSchedule, type Schedule } from '../../shared/schedule';
import { robotKey, useStore } from './store';
import { gameOf, type Routine } from '../../shared/routine';
import type { GameDef } from '../../shared/field';

export function useRoutine(): Routine {
  return useStore((s) => s.routines.find((r) => r.id === s.currentId) ?? s.routines[0]);
}

export function useGame(): GameDef {
  return gameOf(useRoutine());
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
