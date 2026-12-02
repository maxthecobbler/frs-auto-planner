import { useDeferredValue, useMemo } from 'react';
import { simulateFuel, type FuelSim } from '../../shared/fuel';
import { buildSchedule, type Schedule } from '../../shared/schedule';
import { robotKey, useStore } from './store';
import { gameOf, type Routine } from '../../shared/routine';
import { ballStats, expansionAt, type BallStats } from '../../shared/robots';
import { findClashes, type Clash, type FieldRobot } from '../../shared/partners';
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

export const PARTNER_COLORS = ['#38bdf8', '#f472b6'];

export interface PartnerView {
  routine: Routine;
  sched: Schedule;
  color: string;
  robot: FieldRobot;
}

/**
 * The current auto's alliance partners and every spot where two of the three robots would hit
 * each other. Partners' hoppers expand by their own robot's numbers.
 */
export function usePartners(): { partners: PartnerView[]; me: FieldRobot; clashes: Clash[] } {
  const r = useDeferredValue(useRoutine());
  const routines = useStore((s) => s.routines);
  const overrides = useStore((s) => s.ballOverrides);
  return useMemo(() => {
    const game = gameOf(r);
    const fieldRobot = (x: Routine, sched: Schedule): FieldRobot => {
      const stats = game.id === 'rebuilt' ? ballStats(x.robotId, overrides[robotKey(x.robotId)]) : null;
      const intake = stats ? firstIntakeTime(sched, game) : null;
      return { name: x.name, sched, size: game.robotSize, expandAt: (t) => (stats ? expansionAt(stats, t, intake) : 0) };
    };
    const me = fieldRobot(r, buildSchedule(r));
    const partners: PartnerView[] = [];
    for (const id of r.partners ?? []) {
      const p = routines.find((x) => x.id === id && x.id !== r.id && gameOf(x).id === game.id);
      if (!p || partners.length >= 2) continue;
      const sched = buildSchedule(p);
      partners.push({ routine: p, sched, color: PARTNER_COLORS[partners.length], robot: fieldRobot(p, sched) });
    }
    const clashes = partners.length ? findClashes([me, ...partners.map((p) => p.robot)], game.autoLength) : [];
    return { partners, me, clashes };
  }, [r, routines, overrides]);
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
