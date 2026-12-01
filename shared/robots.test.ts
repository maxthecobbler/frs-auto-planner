import { describe, expect, it } from 'vitest';
import { PLANNER_ROBOTS, ballStats, expansionAt, plannerRobot } from './robots';

describe('robot roster', () => {
  it('has every FRS v50 robot, including the newer ones', () => {
    expect(PLANNER_ROBOTS).toHaveLength(24);
    for (const id of [118, 5460, 9496, 25401]) expect(plannerRobot(id)).toBeDefined();
    expect(new Set(PLANNER_ROBOTS.map((r) => r.id)).size).toBe(PLANNER_ROBOTS.length);
  });

  it('knows how and when each hopper slides out', () => {
    expect(plannerRobot(2910)).toMatchObject({ expand: 0.245, expandOn: 'start' });
    expect(plannerRobot(9785)?.expandOn).toBe('intake');
    expect(plannerRobot(5000)).toMatchObject({ expand: 0, expandOn: 'none' });
  });
});

describe('hopper expansion', () => {
  it('slides out at the start of the match', () => {
    const s = ballStats(2910);
    expect(expansionAt(s, 0, null)).toBe(0);
    expect(expansionAt(s, 0.25, null)).toBeCloseTo(0.245 / 2, 3);
    expect(expansionAt(s, 2, null)).toBe(0.245);
  });

  it('waits for the intake on robots that expand then', () => {
    const s = ballStats(6329);
    expect(expansionAt(s, 3, null)).toBe(0);
    expect(expansionAt(s, 3, 2.95)).toBe(0);
    expect(expansionAt(s, 3, 1)).toBe(s.expand);
  });

  it('uses your own distance, and 0 turns it off', () => {
    expect(ballStats(2910, { expand: 0.4 }).expand).toBe(0.4);
    expect(expansionAt(ballStats(2910, { expand: 0 }), 5, null)).toBe(0);
    // a robot that never expanded slides out at the start once given a distance
    const s = ballStats(5000, { expand: 0.2 });
    expect(s.expandOn).toBe('start');
    expect(expansionAt(s, 1, null)).toBe(0.2);
  });
});

describe('measured acceleration', () => {
  it('uses what FRS robots actually reach, not the roster number', () => {
    expect(plannerRobot(2910)?.maxAccel).toBe(6.2);
    for (const r of PLANNER_ROBOTS) {
      expect(r.maxAccel).toBeGreaterThanOrEqual(5.5);
      expect(r.maxAccel).toBeLessThanOrEqual(8.5);
    }
  });
});
