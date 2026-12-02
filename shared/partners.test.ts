import { describe, expect, it } from 'vitest';
import { applyAutoHandles, makeWaypoint, type Routine } from './routine';
import { buildSchedule } from './schedule';
import { findClashes, outline, overlaps, type FieldRobot } from './partners';

const C = { maxVel: 3, maxAccel: 3, maxAngVel: 4 };
const route = (pts: [number, number][], heading = 0): Routine => ({
  version: 1,
  id: 'r' + pts.join(),
  name: 'r',
  waypoints: applyAutoHandles(pts.map(([x, y]) => makeWaypoint(x, y, heading))),
  actions: [],
  constraints: C,
  updatedAt: 0,
});
const bot = (r: Routine, expand = 0): FieldRobot => ({ name: r.name, sched: buildSchedule(r), size: 0.86, expandAt: () => expand });

describe('alliance partners', () => {
  it('tells overlapping outlines apart from separate ones', () => {
    const a = outline({ x: 0, y: 0, heading: 0 }, 0.86, 0);
    expect(overlaps(a, outline({ x: 0.8, y: 0, heading: 0 }, 0.86, 0))).toBe(true);
    expect(overlaps(a, outline({ x: 1.0, y: 0, heading: 0 }, 0.86, 0))).toBe(false);
    // the hopper makes the front longer
    expect(overlaps(outline({ x: 0, y: 0, heading: 0 }, 0.86, 0.25), outline({ x: 1.0, y: 0, heading: 0 }, 0.86, 0))).toBe(true);
    // rotated 45°: the corner reaches farther
    expect(overlaps(outline({ x: 0, y: 0, heading: Math.PI / 4 }, 0.86, 0), outline({ x: 1.0, y: 0, heading: 0 }, 0.86, 0))).toBe(true);
  });

  it('finds robots crossing the same spot at the same time', () => {
    const a = route([[2, 2], [6, 6]]);
    const b = route([[2, 6], [6, 2]]);
    const clashes = findClashes([bot(a), bot(b)], 20);
    expect(clashes).toHaveLength(1);
    expect(clashes[0].x).toBeCloseTo(4, 0);
    expect(clashes[0].y).toBeCloseTo(4, 0);
    expect(clashes[0].t1).toBeGreaterThan(clashes[0].t0);
  });

  it('ignores paths that cross at different times', () => {
    const a = route([[2, 2], [6, 6]]);
    // b starts far away, so it reaches the crossing long after a has left
    const b = route([[14, 6], [12, 7], [4, 6], [4, 2]]);
    const clashes = findClashes([bot(a), bot(b)], 20);
    expect(clashes.every((c) => c.t0 > 0)).toBe(true);
    // a parks at (6,6); b passes (4,~4) well after a is gone
    expect(clashes.filter((c) => Math.hypot(c.x - 4, c.y - 4) < 0.5)).toHaveLength(0);
  });

  it('counts a robot parked where its auto ended', () => {
    const a = route([[2, 4], [5, 4]]);
    const b = route([[12, 4], [9, 4], [5.6, 4]]); // ends right next to where a stopped
    const clashes = findClashes([bot(a), bot(b)], 20);
    expect(clashes.length).toBeGreaterThan(0);
    expect(clashes[clashes.length - 1].t1).toBeGreaterThan(buildSchedule(b).total - 0.1);
  });

  it('lists nothing for robots that stay apart', () => {
    expect(findClashes([bot(route([[2, 2], [6, 2]])), bot(route([[2, 6], [6, 6]]))], 20)).toEqual([]);
  });
});
