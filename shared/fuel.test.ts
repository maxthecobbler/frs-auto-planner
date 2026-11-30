import { describe, expect, it } from 'vitest';
import { Fuel, PRELOAD, ROLL_DECEL, fuelFrame, simulateFuel, startingFuel } from './fuel';
import { applyAutoHandles, blankRoutine, makeAction, makeWaypoint, type Routine } from './routine';
import { GAMES } from './field';

const G = GAMES.rebuilt;

function route(pts: [number, number, number | null][], actions: (r: Routine) => Routine['actions'] = () => []): Routine {
  const r = blankRoutine('t', 'rebuilt');
  r.waypoints = applyAutoHandles(pts.map(([x, y, h]) => makeWaypoint(x, y, h)));
  r.actions = actions(r);
  return r;
}

const count = (sim: ReturnType<typeof simulateFuel>, f: number, s: number) => {
  let c = 0;
  for (let i = 0; i < sim.n; i++) if (sim.state[f * sim.n + i] === s) c++;
  return c;
};

describe('fuel', () => {
  it('has FRS v50 starting layout: 448 balls, symmetric, on the field', () => {
    const b = startingFuel();
    expect(b).toHaveLength(448);
    for (const p of b) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(G.field.length);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(G.field.width);
    }
    // 24 in each depot, 400 in the neutral zone
    expect(b.filter((p) => p.x < 1).length).toBe(24);
    expect(b.filter((p) => p.x > 7 && p.x < 9.6).length).toBe(400);
  });

  it('does nothing to the balls when the robot sits still', () => {
    const r = route([[2, 1, 0]]);
    const sim = simulateFuel(r);
    const last = sim.frames - 1;
    expect(sim.held[last]).toBe(PRELOAD);
    for (let i = 0; i < 448; i++) {
      expect(sim.xy[(last * sim.n + i) * 2]).toBeCloseTo(sim.xy[i * 2], 5);
    }
  });

  it('scores the preload when shooting from the alliance zone, and the balls come out of the hub', () => {
    const r = route([[2.6, 4.0, 0], [2.8, 4.0, 0]], (r) => [makeAction('shoot', { seg: 0, u: 1 }, G)]);
    r.actions[0].duration = 2;
    const sim = simulateFuel(r);
    const last = sim.frames - 1;
    expect(sim.scored[last]).toBe(PRELOAD);
    expect(sim.held[last]).toBe(0);
    // every preloaded ball ended up on the floor past the hub
    for (let i = 448; i < sim.n; i++) {
      expect(sim.state[last * sim.n + i]).toBe(Fuel.Floor);
      expect(sim.xy[(last * sim.n + i) * 2]).toBeGreaterThan(5.2);
    }
  });

  it('passes instead of scoring from the neutral zone', () => {
    const r = route([[6.3, 0.9, Math.PI], [6.2, 0.9, Math.PI]], (r) => [makeAction('shoot', { seg: 0, u: 1 }, G)]);
    r.actions[0].duration = 2;
    const sim = simulateFuel(r);
    expect(sim.scored[sim.frames - 1]).toBe(0);
    expect(sim.passed[sim.frames - 1]).toBe(PRELOAD);
  });

  it('picks up balls when driving through the neutral zone with the intake on', () => {
    const r = route([[6.5, 3.0, 0], [9.5, 3.0, 0]], () => [makeAction('intakeOn', { seg: 0, u: 0 }, G)]);
    const sim = simulateFuel(r);
    const last = sim.frames - 1;
    expect(sim.held[last]).toBeGreaterThan(PRELOAD + 8);
    expect(sim.held[last]).toBeLessThanOrEqual(sim.capacity);
    expect(count(sim, last, Fuel.Held)).toBe(sim.held[last]);
  });

  it('rolls an outtaked ball about v²/2a on open carpet', () => {
    const r = route([[2.5, 1.2, Math.PI / 2], [2.5, 1.25, Math.PI / 2]], (r) => {
      const a = makeAction('button', { seg: 0, u: 1 }, G);
      a.button = 'outtake';
      a.duration = 0.1;
      a.stop = true;
      return [a];
    });
    const sim = simulateFuel(r, undefined, { extra: 12 });
    const last = sim.frames - 1;
    const out = [];
    for (let i = 448; i < sim.n; i++) if (sim.state[last * sim.n + i] === Fuel.Floor) out.push(sim.xy[(last * sim.n + i) * 2 + 1]);
    expect(out.length).toBeGreaterThan(0);
    // 2.3 m/s → ~10 m of free roll, so they reach the far wall (FRS: rolled 6 m to the wall at 1.1 m/s)
    expect(Math.max(...out)).toBeGreaterThan(7.5);
    expect(2.3 ** 2 / (2 * ROLL_DECEL)).toBeGreaterThan(6);
    expect(fuelFrame(sim, 1e9)).toBe(last);
  });
});

describe('ball settings', () => {
  it('fires at the set balls/s', () => {
    const r = route([[2.6, 4.0, 0], [2.8, 4.0, 0]], () => [makeAction('shoot', { seg: 0, u: 1 }, G)]);
    r.actions[0].duration = 3;
    r.robotId = 5000; // 8.6 balls/s in FRS
    const firstHub = (sim: ReturnType<typeof simulateFuel>) => {
      for (let f = 0; f < sim.frames; f++) if (sim.scored[f] === PRELOAD) return f * sim.dt;
      return Infinity;
    };
    const slow = simulateFuel(r);
    const fast = simulateFuel(r, undefined, { stats: { fireRate: 40 } });
    expect(slow.fireRate).toBe(8.6);
    expect(fast.fireRate).toBe(40);
    // 8 balls: ~0.93 s at 8.6/s vs 0.2 s at 40/s
    expect(firstHub(slow) - firstHub(fast)).toBeGreaterThan(0.5);
  });

  it('respects a smaller hopper', () => {
    const r = route([[6.5, 3.0, 0], [9.5, 3.0, 0]], () => [makeAction('intakeOn', { seg: 0, u: 0 }, G)]);
    const sim = simulateFuel(r, undefined, { stats: { capacity: 12 } });
    expect(sim.held[sim.frames - 1]).toBe(12);
  });
});
