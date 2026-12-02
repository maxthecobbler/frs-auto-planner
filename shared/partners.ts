// Alliance partners: run several autos side by side and find where the robots would hit each other.
import type { Pose } from './field';
import { referenceAt, type Schedule } from './schedule';

/** One robot on the field: its schedule and its outline at a given time. */
export interface FieldRobot {
  name: string;
  sched: Schedule;
  /** bumper-to-bumper size, m (square) */
  size: number;
  /** how far the hopper sticks out past the front bumper at time t, m */
  expandAt: (t: number) => number;
}

export interface Clash {
  /** indexes into the robots list */
  a: number;
  b: number;
  t0: number;
  t1: number;
  /** where it happens (midpoint between the robots at the first moment of contact) */
  x: number;
  y: number;
}

const STEP = 0.05;
/** extra room between bumpers counted as a hit (FRS bumpers squish; paths aren't followed perfectly) */
export const CLASH_MARGIN = 0.1;

/** Where a robot is at time t (it holds its last spot once its auto is done). */
export function poseAt(r: FieldRobot, t: number): Pose | null {
  if (!r.sched.path.samples.length) return null;
  return referenceAt(r.sched, Math.min(t, r.sched.total)).pose;
}

/** Corners of the robot outline: a square, longer at the front by the hopper. */
export function outline(p: Pose, size: number, expand: number, margin = 0): [number, number][] {
  const h = size / 2 + margin;
  const front = h + expand;
  const c = Math.cos(p.heading), s = Math.sin(p.heading);
  const local: [number, number][] = [[-h, -h], [front, -h], [front, h], [-h, h]];
  return local.map(([fx, fy]) => [p.x + fx * c - fy * s, p.y + fx * s + fy * c]);
}

/** Do two convex outlines overlap? (separating axis test) */
export function overlaps(A: [number, number][], B: [number, number][]): boolean {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const [x0, y0] = poly[i];
      const [x1, y1] = poly[(i + 1) % poly.length];
      const nx = y0 - y1, ny = x1 - x0;
      let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
      for (const [x, y] of A) {
        const d = x * nx + y * ny;
        aMin = Math.min(aMin, d);
        aMax = Math.max(aMax, d);
      }
      for (const [x, y] of B) {
        const d = x * nx + y * ny;
        bMin = Math.min(bMin, d);
        bMax = Math.max(bMax, d);
      }
      if (aMax < bMin || bMax < aMin) return false;
    }
  }
  return true;
}

/**
 * Every stretch of time where two of the robots overlap, for the length of auto (or until the
 * last auto is done, if that's later). Each robot holds its final spot once its own auto ends.
 */
export function findClashes(robots: FieldRobot[], autoLength: number): Clash[] {
  const end = Math.max(autoLength, ...robots.map((r) => r.sched.total));
  const out: Clash[] = [];
  const open = new Map<string, Clash>();
  for (let t = 0; t <= end + 1e-9; t += STEP) {
    const shapes = robots.map((r) => {
      const p = poseAt(r, t);
      return p ? outline(p, r.size, r.expandAt(t), CLASH_MARGIN / 2) : null;
    });
    for (let a = 0; a < robots.length; a++) {
      for (let b = a + 1; b < robots.length; b++) {
        const key = a + ':' + b;
        const A = shapes[a], B = shapes[b];
        const hit = !!A && !!B && overlaps(A, B);
        const cur = open.get(key);
        if (hit && cur) cur.t1 = t;
        else if (hit) {
          const pa = poseAt(robots[a], t)!, pb = poseAt(robots[b], t)!;
          const c: Clash = { a, b, t0: t, t1: t, x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
          open.set(key, c);
          out.push(c);
        } else if (cur) open.delete(key);
      }
    }
  }
  return out.sort((p, q) => p.t0 - q.t0);
}
