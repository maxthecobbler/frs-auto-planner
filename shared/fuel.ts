// Rebuilt fuel (ball) simulation: where every ball goes during an auto.
//
// Numbers measured in FRS v50 (rebuilt.frsim.com, 2026-11-30) by logging the game's own ball
// positions (net view `view.fuel`) every frame. See docs/recon.md → "Fuel".
//   - 448 balls start on the field in a fixed layout (rotationally symmetric) + 8 preloaded per robot
//   - balls roll with a near-constant slowdown of ~0.26 m/s²; walls stop them almost dead
//   - Shoot spins up for ~0.8 s, then fires at the robot's fire rate. From your own alliance zone
//     (and >1.5 m from the hub) every shot scores: ~0.95 s flight, ~1.1–1.6 s inside the hub, then
//     the ball drops out of the hub's far side at ~0.9–1.35 m/s into the neutral zone
//   - from outside the alliance zone the shot becomes a pass that lands around (2.3, 3.4)
//   - outtake pushes balls out of the front at ~2.3 m/s
//   - bumpers carry balls at the robot's speed; driving through the pile at 4 m/s moved 121 balls
//     (median 3 m, farthest 9.5 m)

import { GAMES, type Pose } from './field';
import { gameOf, type Routine } from './routine';
import { ballStats, type BallStats } from './robots';
import { buildSchedule, buttonsAt, referenceAt, type Schedule } from './schedule';

export const FUEL_RADIUS = 0.075;
export const ROLL_DECEL = 0.26; // m/s²
export const PRELOAD = 8;

const G = GAMES.rebuilt;
const L = G.field.length;
const W = G.field.width;
const R = FUEL_RADIUS;

const SPIN_UP = 0.8;
const SHOT_FLIGHT = 0.95;
const HUB_TIME: [number, number] = [1.1, 1.6];
const MIN_SHOT_DIST = 1.5;
const ALLIANCE_LINE = 4.003294; // blue alliance zone is x < this
const BLUE_HUB = { x: 4.6256, y: 4.0347 };
const HUB_EXIT_X = 5.242; // blue hub's far face
const PASS_TARGET = { x: 2.3, y: 3.4 };
const OUTTAKE_SPEED = 2.3;
const OUTTAKE_RATE = 20;
const WALL_BOUNCE = 0.2;
const BALL_BOUNCE = 0.2; // tuned so a 4 m/s drive through the pile scatters like FRS (121 moved, median 3 m, some 6–9 m)
const MOUTH_DEPTH = 0.3; // how far the intake reaches past the bumper
// FRS catches only some of the balls that reach the mouth and deflects the rest: 2910 driven
// through the pile front-first picked up 23 (full speed) / 18–24 (slow), not the ~48 in its path
const CATCH = 0.45;

/** Solid things balls bounce off, blue side (red is the same rotated 180°). Bumps are ramps: balls roll over. */
const BLUE_SOLIDS: [number, number, number, number][] = [
  [4.0287, 3.4377, 5.2225, 4.6317], // hub
  [4.0287, 1.2787, 5.2225, 1.5837], // trench walls
  [4.0287, 6.4857, 5.2225, 6.7907],
  [0, 3.2497, 1.1477, 4.2407], // tower
  [0, 0, 0.12, 1.2917], // outpost
];
const SOLIDS = [...BLUE_SOLIDS, ...BLUE_SOLIDS.map(([x0, y0, x1, y1]) => [L - x1, W - y1, L - x0, W - y0] as [number, number, number, number])];

// Blue half of the starting layout, x.y in mm (base 36), sorted. The red half is this rotated 180°.
const HALF_LAYOUT =
  '24.4b4,24.4fd,24.4jl,24.4nt,24.4s2,24.4wa,6d.4b4,6d.4fd,6d.4jl,6d.4nt,6d.4s2,6d.4wa,al.4b4,al.4fd,al.4jl,al.4nt,al.4s2,al.4wa,et.4b4,et.4fd,et.4jl,et.4nt,et.4s2,et.4wa,' +
  '5qf.1mf,5qf.2bu,5qf.4hi,5qf.52n,5qg.1i8,5qg.1z6,5qg.23e,5qg.2ol,5qg.2ss,5qg.36w,5qg.3jl,5qg.3s3,5qg.44r,5qg.4ye,5qh.19r,5qh.1e0,5qh.1qo,5qh.1uw,5qh.27n,5qh.2g4,5qh.2kd,5qh.2x1,' +
  '5qh.318,5qh.3b4,5qh.3fe,5qh.3nu,5qh.3wa,5qh.40i,5qh.490,5qh.4d7,5qh.4lp,5qh.4pz,5qh.4u7,5uo.1e0,5uo.1uw,5uo.27m,5uo.2g3,5uo.2oj,5uo.2ss,5uo.2x1,5uo.36w,5uo.3nt,5uo.3s3,5uo.3wc,' +
  '5uo.40j,5uo.4lq,5uo.52n,5up.19r,5up.1i8,5up.1qq,5up.1z5,5up.23e,5up.2bv,5up.2kc,5up.319,5up.3b4,5up.3fc,5up.3jl,5up.44r,5up.490,5up.4d8,5up.4hh,5up.4u6,5uq.1mg,5uq.4py,5uq.4ye,' +
  '5yw.1dy,5yw.2g2,5yw.2sr,5yw.2x0,5yw.319,5yw.3b5,5yw.3s2,5yw.3wb,5yw.40i,5yw.4lo,5yw.4u7,5yx.19r,5yx.1qo,5yx.1ux,5yx.1z7,5yx.2bv,5yx.2ok,5yx.3fe,5yx.3nu,5yx.44s,5yx.490,5yx.4d8,' +
  '5yx.4hg,5yx.4pw,5yx.52m,5yy.1i8,5yy.1mh,5yy.23e,5yy.27n,5yy.2kb,5yy.36w,5yy.3jn,5yy.4ye,634.1e0,634.2ol,634.36v,634.3b4,634.4hi,634.52n,635.19r,635.1qp,635.1uw,635.1z6,635.23e,' +
  '635.2bv,635.2g4,635.2sr,635.2x2,635.319,635.3fd,635.3jl,635.3nu,635.40j,635.44r,635.4py,635.4u6,636.1i9,636.1mf,636.27n,636.3s2,636.3wc,636.491,636.4lq,636.4ye,637.2kb,637.4d8,' +
  '67d.15k,67d.1dz,67d.1mg,67d.1qq,67d.1z6,67d.23d,67d.2bu,67d.2g3,67d.31a,67d.36w,67d.3s3,67d.3wb,67d.4lq,67d.4px,67e.19q,67e.1i8,67e.27m,67e.2kc,67e.2ss,67e.3b4,67e.3fc,67e.3jm,' +
  '67e.3nv,67e.40i,67e.490,67e.4d7,67e.4hh,67e.4u7,67e.4yf,67f.1uy,67f.2ok,67f.2x1,67f.44s,67f.52m,6bl.19q,6bl.27n,6bl.2kc,6bl.2st,6bl.3b5,6bl.3nv,6bl.40j,6bl.48z,6bl.4u7,6bm.1dz,' +
  '6bm.1i9,6bm.1mg,6bm.1qp,6bm.1z5,6bm.2ok,6bm.319,6bm.3jk,6bm.3s2,6bm.4hg,6bm.4lp,6bm.4py,6bm.4yf,6bm.52m,6bn.15k,6bn.1ux,6bn.23d,6bn.2bw,6bn.2g4,6bn.2x1,6bn.36x,6bn.3fd,6bn.3wb,' +
  '6bn.44s,6bn.4d7';

/** Every ball on the field at the start of a match, in field meters. */
export function startingFuel(): { x: number; y: number }[] {
  const half = HALF_LAYOUT.split(',').map((s) => {
    const [x, y] = s.split('.');
    return { x: parseInt(x, 36) / 1000, y: parseInt(y, 36) / 1000 };
  });
  return [...half, ...half.map((p) => ({ x: L - p.x, y: W - p.y }))];
}

/** Ball state in a frame. */
export const Fuel = { Floor: 0, Air: 1, Held: 2, Hub: 3 } as const;

export interface FuelSim {
  /** seconds between frames */
  dt: number;
  frames: number;
  /** number of balls (field + preload) */
  n: number;
  /** x,y per ball per frame: xy[(f * n + i) * 2] */
  xy: Float32Array;
  state: Uint8Array;
  held: Uint16Array;
  scored: Uint16Array;
  passed: Uint16Array;
  capacity: number;
  fireRate: number;
}

const NONE: ReadonlySet<string> = new Set();

export function fuelFrame(sim: FuelSim, t: number): number {
  return Math.max(0, Math.min(sim.frames - 1, Math.round(t / sim.dt)));
}

/** Seeded random numbers so the same auto always gives the same picture. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Flight {
  t0: number;
  t1: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** scored shots go into the hub; passes land and keep rolling */
  hub: boolean;
}

/**
 * Simulate every ball through the auto (plus a few seconds of rolling afterwards).
 * Only meaningful for Rebuilt routines.
 */
export function simulateFuel(r: Routine, sched: Schedule = buildSchedule(r), opts: { extra?: number; stats?: Partial<BallStats> } = {}): FuelSim {
  const game = gameOf(r);
  const { capacity, intakeHalf, intakeRate, fireRate } = ballStats(r.robotId, opts.stats);
  const half = game.robotSize / 2;
  const start = sched.path.samples[0];
  const red = !!start && start.x > L / 2;
  // alliance-relative helpers: blue numbers, rotated 180° for red
  const P = (x: number, y: number) => (red ? { x: L - x, y: W - y } : { x, y });
  const V = (x: number, y: number) => (red ? { x: -x, y: -y } : { x, y });
  const hub = P(BLUE_HUB.x, BLUE_HUB.y);
  const inZone = (x: number) => (red ? x > L - ALLIANCE_LINE : x < ALLIANCE_LINE);

  const field = startingFuel();
  const n = field.length + PRELOAD;
  const x = new Float64Array(n), y = new Float64Array(n), vx = new Float64Array(n), vy = new Float64Array(n);
  const st = new Uint8Array(n);
  const release = new Float64Array(n); // hub balls: when they drop out
  const flight: (Flight | null)[] = new Array(n).fill(null);
  // 0 = not at the mouth yet, 1 = will be caught, 2 = deflected (until it gets clear of the robot)
  const mouth = new Uint8Array(n);
  field.forEach((p, i) => {
    x[i] = p.x;
    y[i] = p.y;
  });
  const heldIds: number[] = [];
  for (let i = field.length; i < n; i++) {
    st[i] = Fuel.Held;
    heldIds.push(i);
  }

  const step = 1 / 60;
  const every = 3; // record at 20 Hz
  const end = Math.max(sched.total, game.autoLength) + (opts.extra ?? 3);
  const frames = Math.floor(end / (step * every)) + 1;
  const out: FuelSim = {
    dt: step * every,
    frames,
    n,
    xy: new Float32Array(frames * n * 2),
    state: new Uint8Array(frames * n),
    held: new Uint16Array(frames),
    scored: new Uint16Array(frames),
    passed: new Uint16Array(frames),
    capacity,
    fireRate,
  };
  const rand = rng(0x5eed + n);
  let scored = 0, passed = 0;
  let spin = 0, fireBudget = 0, intakeBudget = 0, outBudget = 0;

  const launch = (t: number, pose: Pose) => {
    const i = heldIds.pop()!;
    const fx = pose.x + Math.cos(pose.heading) * 0.1, fy = pose.y + Math.sin(pose.heading) * 0.1;
    st[i] = Fuel.Air;
    x[i] = fx;
    y[i] = fy;
    if (inZone(pose.x)) {
      flight[i] = { t0: t, t1: t + SHOT_FLIGHT, x0: fx, y0: fy, x1: hub.x + (rand() - 0.5) * 0.5, y1: hub.y + (rand() - 0.5) * 0.5, hub: true };
    } else {
      const tgt = P(PASS_TARGET.x + (rand() - 0.5) * 0.9, PASS_TARGET.y + (rand() - 0.5) * 0.9);
      const d = Math.hypot(tgt.x - fx, tgt.y - fy);
      flight[i] = { t0: t, t1: t + 1 + d * 0.06, x0: fx, y0: fy, x1: tgt.x, y1: tgt.y, hub: false };
    }
  };

  // spatial hash for ball-on-ball contacts: head[bucket] → first ball, next[ball] → next ball
  const cell = 2 * R + 0.01;
  const BUCKETS = 2048;
  const head = new Int32Array(BUCKETS);
  const next = new Int32Array(n);
  const bucket = (cx: number, cy: number) => ((cx * 73856093) ^ (cy * 19349663)) & (BUCKETS - 1);

  let k = 0;
  for (let f = 0; f < frames; f++) {
    // record
    for (let i = 0; i < n; i++) {
      out.xy[(f * n + i) * 2] = x[i];
      out.xy[(f * n + i) * 2 + 1] = y[i];
      out.state[f * n + i] = st[i];
    }
    out.held[f] = heldIds.length;
    out.scored[f] = scored;
    out.passed[f] = passed;
    if (f === frames - 1) break;

    for (let sub = 0; sub < every; sub++, k++) {
      const t = k * step;
      const ref = referenceAt(sched, Math.min(t, sched.total));
      const pose = ref.pose;
      const moving = t < sched.total;
      const rvx = moving ? ref.vx : 0, rvy = moving ? ref.vy : 0;
      const buttons = t < sched.total ? buttonsAt(sched, t) : NONE;
      const c = Math.cos(pose.heading), s = Math.sin(pose.heading);

      // shooter
      if (buttons.has(game.roles.score)) {
        spin += step;
        const tooClose = inZone(pose.x) && Math.hypot(hub.x - pose.x, hub.y - pose.y) < MIN_SHOT_DIST;
        if (spin >= SPIN_UP && heldIds.length && !tooClose) {
          fireBudget += fireRate * step;
          while (fireBudget >= 1 && heldIds.length) {
            fireBudget -= 1;
            launch(t, pose);
          }
        }
      } else {
        spin = 0;
        fireBudget = 0;
      }

      // outtake
      if (buttons.has('outtake') && heldIds.length) {
        outBudget += OUTTAKE_RATE * step;
        while (outBudget >= 1 && heldIds.length) {
          outBudget -= 1;
          const i = heldIds.pop()!;
          const lat = (rand() - 0.5) * 2 * intakeHalf * 0.6;
          st[i] = Fuel.Floor;
          x[i] = pose.x + c * (half + R + 0.02) - s * lat;
          y[i] = pose.y + s * (half + R + 0.02) + c * lat;
          vx[i] = rvx + c * OUTTAKE_SPEED;
          vy[i] = rvy + s * OUTTAKE_SPEED;
        }
      } else outBudget = 0;

      const intaking = buttons.has(game.roles.intake) && heldIds.length < capacity;
      if (intaking) intakeBudget = Math.min(intakeBudget + intakeRate * step, 3);
      else intakeBudget = 0;

      // flights and the hub
      for (let i = 0; i < n; i++) {
        if (st[i] === Fuel.Air) {
          const fl = flight[i]!;
          const u = Math.min(1, (t - fl.t0) / (fl.t1 - fl.t0));
          x[i] = fl.x0 + (fl.x1 - fl.x0) * u;
          y[i] = fl.y0 + (fl.y1 - fl.y0) * u;
          if (u >= 1) {
            flight[i] = null;
            if (fl.hub) {
              st[i] = Fuel.Hub;
              scored++;
              release[i] = t + HUB_TIME[0] + rand() * (HUB_TIME[1] - HUB_TIME[0]);
            } else {
              st[i] = Fuel.Floor;
              passed++;
              const T = fl.t1 - fl.t0;
              vx[i] = ((fl.x1 - fl.x0) / T) * 0.45;
              vy[i] = ((fl.y1 - fl.y0) / T) * 0.45;
            }
          }
        } else if (st[i] === Fuel.Hub && t >= release[i]) {
          const lat = (rand() - 0.5) * 0.84;
          const p = P(HUB_EXIT_X + 0.15, BLUE_HUB.y + lat);
          const v = V(0.9 + rand() * 0.45, lat * 1.0 + (rand() - 0.5) * 0.8);
          st[i] = Fuel.Floor;
          x[i] = p.x;
          y[i] = p.y;
          vx[i] = v.x;
          vy[i] = v.y;
        }
      }

      // rolling, walls, structures
      for (let i = 0; i < n; i++) {
        if (st[i] !== Fuel.Floor) continue;
        let sp = Math.hypot(vx[i], vy[i]);
        if (sp > 0) {
          const ns = Math.max(0, sp - ROLL_DECEL * step);
          if (ns < 0.01) vx[i] = vy[i] = 0;
          else {
            vx[i] *= ns / sp;
            vy[i] *= ns / sp;
          }
          x[i] += vx[i] * step;
          y[i] += vy[i] * step;
          sp = ns;
        }
        if (sp === 0) continue;
        if (x[i] < R) (x[i] = R), (vx[i] = Math.abs(vx[i]) * WALL_BOUNCE);
        if (x[i] > L - R) (x[i] = L - R), (vx[i] = -Math.abs(vx[i]) * WALL_BOUNCE);
        if (y[i] < R) (y[i] = R), (vy[i] = Math.abs(vy[i]) * WALL_BOUNCE);
        if (y[i] > W - R) (y[i] = W - R), (vy[i] = -Math.abs(vy[i]) * WALL_BOUNCE);
        for (const [x0, y0, x1, y1] of SOLIDS) {
          if (x[i] <= x0 - R || x[i] >= x1 + R || y[i] <= y0 - R || y[i] >= y1 + R) continue;
          // push out along the shallowest side
          const p0 = x[i] - (x0 - R), p1 = x1 + R - x[i], p2 = y[i] - (y0 - R), p3 = y1 + R - y[i];
          const lo = Math.min(p0, p1, p2, p3);
          const m = lo === p0 ? 0 : lo === p1 ? 1 : lo === p2 ? 2 : 3;
          if (m === 0) (x[i] = x0 - R), (vx[i] = -Math.abs(vx[i]) * WALL_BOUNCE);
          else if (m === 1) (x[i] = x1 + R), (vx[i] = Math.abs(vx[i]) * WALL_BOUNCE);
          else if (m === 2) (y[i] = y0 - R), (vy[i] = -Math.abs(vy[i]) * WALL_BOUNCE);
          else (y[i] = y1 + R), (vy[i] = Math.abs(vy[i]) * WALL_BOUNCE);
        }
      }

      // the robot: intake balls at its mouth, shove the rest out of the way
      const reach = half + MOUTH_DEPTH + R;
      for (let i = 0; i < n; i++) {
        if (st[i] !== Fuel.Floor) continue;
        const dx = x[i] - pose.x, dy = y[i] - pose.y;
        if (Math.abs(dx) > reach + 0.1 || Math.abs(dy) > reach + 0.1) {
          mouth[i] = 0;
          continue;
        }
        const fwd = dx * c + dy * s, side = -dx * s + dy * c;
        if (intaking && fwd > half - 0.05 && fwd < reach && Math.abs(side) < intakeHalf) {
          if (!mouth[i]) mouth[i] = rand() < CATCH ? 1 : 2;
          if (mouth[i] === 1 && intakeBudget >= 1 && heldIds.length < capacity) {
            intakeBudget -= 1;
            st[i] = Fuel.Held;
            vx[i] = vy[i] = 0;
            heldIds.push(i);
            continue;
          }
          if (mouth[i] === 2) {
            // knocked aside: off toward the nearer edge of the mouth, at least as fast as we're driving
            const out = Math.sign(side || (i & 1 ? 1 : -1));
            const lx = -s * out, ly = c * out;
            const vl = vx[i] * lx + vy[i] * ly;
            const want = Math.max(vl, Math.max(0.8, Math.hypot(rvx, rvy) * 0.6));
            vx[i] += (want - vl) * lx;
            vy[i] += (want - vl) * ly;
          }
        }
        const lim = half + R;
        if (Math.abs(fwd) >= lim || Math.abs(side) >= lim) continue;
        // inside the bumpers: push out the nearest side and carry it along at the robot's speed
        // (FRS: driving through the pile at 4 m/s sends balls up to 9.5 m)
        const pf = lim - Math.abs(fwd), ps = lim - Math.abs(side);
        let nx: number, ny: number, nf = fwd, ns = side;
        if (pf < ps) {
          nf = Math.sign(fwd || 1) * lim;
          nx = c * Math.sign(fwd || 1);
          ny = s * Math.sign(fwd || 1);
        } else {
          ns = Math.sign(side || 1) * lim;
          nx = -s * Math.sign(side || 1);
          ny = c * Math.sign(side || 1);
        }
        x[i] = pose.x + nf * c - ns * s;
        y[i] = pose.y + nf * s + ns * c;
        const vn = vx[i] * nx + vy[i] * ny;
        const rn = rvx * nx + rvy * ny;
        const want = Math.max(vn, rn);
        vx[i] += (want - vn) * nx;
        vy[i] += (want - vn) * ny;
      }

      // ball-on-ball: only pairs where something is moving
      let anyMoving = false;
      for (let i = 0; i < n; i++) if (st[i] === Fuel.Floor && (vx[i] !== 0 || vy[i] !== 0)) {
        anyMoving = true;
        break;
      }
      if (!anyMoving) continue;
      head.fill(-1);
      for (let i = 0; i < n; i++) {
        if (st[i] !== Fuel.Floor) continue;
        const b = bucket(Math.floor(x[i] / cell), Math.floor(y[i] / cell));
        next[i] = head[b];
        head[b] = i;
      }
      for (let i = 0; i < n; i++) {
        if (st[i] !== Fuel.Floor || (vx[i] === 0 && vy[i] === 0)) continue;
        const cx = Math.floor(x[i] / cell), cy = Math.floor(y[i] / cell);
        for (let gx = cx - 1; gx <= cx + 1; gx++)
          for (let gy = cy - 1; gy <= cy + 1; gy++) {
            for (let j = head[bucket(gx, gy)]; j !== -1; j = next[j]) {
              if (j === i) continue;
              const jMoving = vx[j] !== 0 || vy[j] !== 0;
              if (jMoving && j < i) continue; // handled from j's side
              const dx = x[j] - x[i], dy = y[j] - y[i];
              const d2 = dx * dx + dy * dy;
              if (d2 >= 4 * R * R || d2 === 0) continue;
              const d = Math.sqrt(d2);
              const nx = dx / d, ny = dy / d;
              const push = (2 * R - d) / 2;
              x[i] -= nx * push;
              y[i] -= ny * push;
              x[j] += nx * push;
              y[j] += ny * push;
              const rel = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
              if (rel <= 0) continue;
              const J = ((1 + BALL_BOUNCE) / 2) * rel;
              vx[i] -= J * nx;
              vy[i] -= J * ny;
              vx[j] += J * nx;
              vy[j] += J * ny;
            }
          }
      }
    }
  }
  return out;
}
