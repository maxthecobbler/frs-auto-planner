// Robot tweaks: change a Rebuilt robot's numbers (shooting rate, hopper, intake, top speed, turn
// rate) for your own Singleplayer matches.
//
// FRS runs the match in a Web Worker ("rebuilt-sim") that has its own copy of the robot roster and
// builds each robot from it when a match is created. The page can't reach into that worker, so
// when tweaks are on we start a second copy of the same worker with a small listener in front,
// and send FRS's messages there instead (see docs/recon.md). The swap only happens when a match is
// being set up, never mid-match. Outside Singleplayer the copy always gets FRS's own numbers.
import { GAME, readMode } from './game';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

export type TweakKey = 'fireRate' | 'capacity' | 'intakeRate' | 'maxSpeed' | 'turnRate';
/**
 * autoScore: 1 = every shot this robot takes is scored in our hub 1.5 s later.
 * fuelCount: balls on the field at the start (FRS: 504). preload: balls in the robot at the start (FRS: 8).
 * These three run the match on FRS's TypeScript engine (see copyCode).
 * moveShot: how fast the robot may drive while shooting, as a percent of its top speed
 * (FRS's brain.maxShotSpeed, in m/s; above it the driver assist slows you down and holds fire).
 * moveAim: 0-100, how much of the robot's motion that the aim didn't lead for is taken out of each
 * shot (100 = a moving shot flies like one taken standing still). TypeScript engine.
 */
export type SavedKey = TweakKey | 'autoScore' | 'fuelCount' | 'preload' | 'moveShot' | 'moveAim';
export type BallKey = 'fuelCount' | 'preload';

/** FRS's own numbers: 504 FUEL in a match, 8 preloaded (G303). */
export const BALLS: { key: BallKey; label: string; min: number; max: number; normal: number; hint: string }[] = [
  { key: 'fuelCount', label: 'Balls on field', min: 10, max: 2000, normal: 504, hint: 'Up to 504 runs at normal speed. Above 504, the extra balls are laid out on the carpet and the match runs on FRS\'s slower TypeScript engine.' },
  { key: 'preload', label: 'Balls preloaded', min: 0, max: 500, normal: 8, hint: 'Balls in your robot at the start. More than 8 fills the hopper as far as it goes.' },
];
export type Tweaks = Partial<Record<SavedKey, number>>;

export const TWEAKS: { key: TweakKey; label: string; step: number; min: number; max: number; path: [string, ...string[]] }[] = [
  { key: 'fireRate', label: 'Shooting (balls/s)', step: 1, min: 0.5, max: 200, path: ['shooter', 'fireRate'] },
  { key: 'capacity', label: 'Hopper (balls)', step: 1, min: 1, max: 500, path: ['hopper', 'capacity'] },
  { key: 'intakeRate', label: 'Intake (balls/s)', step: 1, min: 1, max: 300, path: ['intake', 'rate'] },
  { key: 'maxSpeed', label: 'Top speed (m/s)', step: 0.1, min: 0.5, max: 15, path: ['drive', 'feel', 'maxSpeed'] },
  { key: 'turnRate', label: 'Turn rate (rad/s)', step: 0.5, min: 1, max: 40, path: ['drive', 'feel', 'turnRate'] },
];

const KEY = 'frsAuto:robotTweaks';

function readAll(): Record<string, Tweaks> {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

let all = readAll();

export function tweaksFor(team: number | null | undefined): Tweaks {
  return team != null ? all[String(team)] ?? {} : {};
}

export function setTweak(team: number, key: SavedKey, value: number | null) {
  const cur = { ...tweaksFor(team) };
  if (value == null || !Number.isFinite(value)) delete cur[key];
  else cur[key] = value;
  if (Object.keys(cur).length) all[String(team)] = cur;
  else delete all[String(team)];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage blocked: keep them for this visit */
  }
}

export function clearTweaks(team: number) {
  for (const t of TWEAKS) setTweak(team, t.key, null);
  setTweak(team, 'autoScore', null);
  for (const b of BALLS) setTweak(team, b.key, null);
  setTweak(team, 'moveShot', null);
  setTweak(team, 'moveAim', null);
}

// ---------- match speed ----------

export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 10];
const SPEED_KEY = 'frsAuto:matchSpeed';
let speedSetting = (() => {
  try {
    const v = Number(localStorage.getItem(SPEED_KEY));
    return SPEEDS.includes(v) ? v : 1;
  } catch {
    return 1;
  }
})();

export const matchSpeed = () => speedSetting;
/** The speed FRS's match should run at right now: yours in Singleplayer, 1 anywhere else. */
const currentSpeed = () => (readMode().kind === 'singleplayer' ? speedSetting : 1);

export function setMatchSpeed(v: number) {
  speedSetting = SPEEDS.includes(v) ? v : 1;
  try {
    if (speedSetting === 1) localStorage.removeItem(SPEED_KEY);
    else localStorage.setItem(SPEED_KEY, String(speedSetting));
  } catch {
    /* storage blocked */
  }
  // a match already running on our copy changes speed straight away
  const h = w.__frsAutoSim;
  if (h?.copy && h.speedPost) h.speedPost(currentSpeed());
}

// ---------- bots ----------

export type BotSkill = 'easy' | 'normal' | 'hard';
export interface BotSettings {
  /** robots on your alliance (0-2) */
  partners: number;
  /** robots on the other alliance (0-3) */
  opponents: number;
  skill: BotSkill;
  /** a MadTown (1323) defender on the other alliance that guards your zone */
  defender: boolean;
}
const BOTS_KEY = 'frsAuto:bots';
let botSetting: BotSettings = (() => {
  const d: BotSettings = { partners: 0, opponents: 0, skill: 'normal', defender: false };
  try {
    const v = JSON.parse(localStorage.getItem(BOTS_KEY) || 'null');
    return v && typeof v === 'object' ? { ...d, ...v } : d;
  } catch {
    return d;
  }
})();
export const botSettings = (): BotSettings => ({ ...botSetting });
export function setBotSettings(patch: Partial<BotSettings>) {
  botSetting = { ...botSetting, ...patch };
  botSetting.partners = Math.max(0, Math.min(2, Math.round(botSetting.partners) || 0));
  botSetting.defender = !!botSetting.defender;
  // three robots per alliance: the defender takes one of the opponents' places
  botSetting.opponents = Math.max(0, Math.min(botSetting.defender ? 2 : 3, Math.round(botSetting.opponents) || 0));
  try {
    localStorage.setItem(BOTS_KEY, JSON.stringify(botSetting));
  } catch {
    /* storage blocked */
  }
}
const botsWanted = () => botSetting.partners > 0 || botSetting.opponents > 0 || botSetting.defender;
/** The bots FRS's match should get right now: yours in Singleplayer, none anywhere else. */
const currentBots = (): BotSettings => (readMode().kind === 'singleplayer' ? botSetting : { partners: 0, opponents: 0, skill: botSetting.skill, defender: false });

const hasAny = () => Object.keys(all).length > 0 || speedSetting !== 1 || botsWanted();

/** The numbers FRS would send right now: your tweaks in Singleplayer, nothing anywhere else. */
function currentPatch(): Record<string, Tweaks> {
  return readMode().kind === 'singleplayer' ? all : {};
}

// ---------- worker swap ----------

interface SimHook {
  /** the original Worker.prototype.postMessage */
  post: (this: Worker, m: unknown, t?: Any) => void;
  /** set by the newest runtime build */
  patch: () => Record<string, Tweaks>;
  wanted: () => boolean;
  /** our copy of the sim worker, once FRS's messages go to it */
  copy: Worker | null;
  /** what the copy last reported it applied, e.g. "2910 fireRate 2" */
  applied: string;
  failed: string;
  /** FRS's own match worker, and the panel build whose code runs in `copy` (older builds don't set these) */
  sim?: Worker;
  version?: string;
  /** set by the newest runtime build */
  swap?: (hook: SimHook, sim: Worker) => boolean;
  /** tell the copy how fast to run (set by builds with match speed) */
  speedPost?: (speed: number) => void;
  /** the current match is sped up or tweaked: keep it off FRS's leaderboard */
  modified?: boolean;
  speed?: () => number;
  bots?: () => BotSettings;
}

declare const __BUILD_ID__: string;
const BUILD = __BUILD_ID__;

const w = window as Window & { __frsAutoSim?: SimHook };

const SETUP = new Set(['prepare', 'create']);

/** The copy's code: FRS's own worker bootstrap, with a listener in front that edits the roster. */
function copyCode(params: string, origin: string): string {
  const paths = JSON.stringify(TWEAKS.map((t) => [t.key, t.path]));
  return `"use strict";
const ORIGIN = ${JSON.stringify(origin)};
const PATHS = ${paths};
// This copy runs from a blob: URL, so resolve FRS's site-relative fetches (the game engine) on FRS's site.
const realFetch = self.fetch;
self.fetch = function (x, o) { if (!(x instanceof Request)) x = new URL(String(x), ORIGIN); return realFetch.call(self, x, o); };
// ...and FRS's code chunks that load later (e.g. the TypeScript engine)
const realImport = self.importScripts;
self.importScripts = function () { return realImport.apply(self, Array.prototype.map.call(arguments, (x) => new URL(String(x), ORIGIN).toString())); };
// Match speed (Singleplayer). FRS steps the match against the clock (performance.now and
// setTimeout), so this copy gets a clock that runs \`speed\` times as fast. Frames going back to the
// page are stamped in page time again, and inputs from the page in this clock's time.
const realPerfNow = performance.now.bind(performance);
const realSetTimeout = self.setTimeout.bind(self);
const T0 = performance.timeOrigin;
let speed = 1, rBase = realPerfNow(), vBase = rBase;
const vnow = () => vBase + (realPerfNow() - rBase) * speed;
function setSpeed(s) {
  s = typeof s === 'number' && isFinite(s) && s > 0 ? s : 1;
  if (s === speed) return;
  const v = vnow(); rBase = realPerfNow(); vBase = v; speed = s;
}
const toVirt = (abs) => T0 + vBase + (abs - T0 - rBase) * speed;
const toReal = (abs) => T0 + rBase + (abs - T0 - vBase) / speed;
try { performance.now = vnow; } catch (_) {}
self.setTimeout = function (f, d) {
  const rest = Array.prototype.slice.call(arguments, 2);
  return realSetTimeout.apply(self, [f, typeof d === 'number' && speed !== 1 ? d / speed : d].concat(rest));
};
// A sped-up or tweaked match is kept off FRS's leaderboard: its run checkpoints and log stay here,
// and the page is told so it can hold back the score (see guardLeaderboard).
let modified = false;
function checkModified() {
  const mine = team != null && patch[String(team)];
  const now = speed !== 1 || !!(mine && Object.keys(mine).length) || botsOn();
  if (now && !modified) { modified = true; realPost.call(self, { t: 'frsAutoModified', on: true }); }
}
const realPost = self.postMessage;
self.postMessage = function (m, t) {
  if (m && typeof m === 'object') {
    if (m.t === 'frame' && speed !== 1 && typeof m.stepTime === 'number' && isFinite(m.stepTime)) m.stepTime = toReal(m.stepTime);
    if (modified && (m.t === 'runCp' || m.t === 'runLog')) return;
  }
  return t ? realPost.call(self, m, t) : realPost.call(self, m);
};
let patch = {};
let ctx = null;
let rosterExports = null;
function roster() {
  if (!ctx && self.TURBOPACK) {
    const id = 'frsauto-' + Math.random().toString(36).slice(2);
    try {
      self.TURBOPACK.push([id + '-a.js', id, (c) => { ctx = c; }]);
      self.TURBOPACK.push([id + '-b.js', { otherChunks: [], runtimeModuleIds: [id] }]);
    } catch (e) {}
  }
  if (!ctx || !ctx.c) return null;
  for (const m of ctx.c.values()) {
    let e; try { e = m && m.exports; } catch (_) { continue; }
    if (e && Array.isArray(e.ALL_TEAMS)) { rosterExports = e; return e.ALL_TEAMS; }
  }
  // Not loaded yet (the first match message): load the roster module now, before FRS builds the robot.
  if (ctx.M && typeof ctx.r === 'function') {
    for (const [mid, f] of ctx.M) {
      let src = '';
      try { src = String(f); } catch (_) { continue; }
      if (!src.includes('"ALL_TEAMS"')) continue;
      try {
        const e = ctx.r(mid);
        if (e && Array.isArray(e.ALL_TEAMS)) { rosterExports = e; return e.ALL_TEAMS; }
      } catch (_) {}
    }
  }
  return null;
}
// FRS shares some of these objects between robots, so originals are kept per object.
const original = new WeakMap();
const touched = [];
function resolve(team, path) {
  let o = team;
  for (let i = 0; i < path.length - 1 && o; i++) o = o[path[i]];
  const f = path[path.length - 1];
  return o && typeof o[f] === 'number' ? [o, f] : null;
}
function remember(o, f) {
  let m = original.get(o);
  if (!m) { m = new Map(); original.set(o, m); }
  if (!m.has(f)) m.set(f, o[f]);
  return m.get(f);
}
function set(o, f, v) {
  remember(o, f);
  touched.push([o, f]);
  o[f] = v;
}
// Balls only reach the shooter as fast as the feeder brings them: how many it hands up per
// second (feed.rate, 40 on 2910), how fast they glide up to the shooter (feed.glide) and how fast
// the hopper floor pushes them to the feeder (feed.floorSpeed / floorAccel). Every shot also
// drains the flywheel, which only fires above shooter.minOmega, so the shooter needs
// proportionally more motor (shooter.motors.count) to keep up. A faster shooting rate scales all
// of these by the same factor.
const WITH_FIRE_RATE = [['feed', 'rate'], ['feed', 'glide'], ['feed', 'floorSpeed'], ['feed', 'floorAccel'], ['shooter', 'motors', 'count']];
// Every shot scores, 1.5 s after it is shot. FRS's ball class is private to its match module, so
// wrap the exported match class's create() and patch the ball class through the first match's
// \`fuel\`. A robot's shot (fuel.launch from the shooter; the hub's own exits pass squash 0 and
// recover 0) is noted with the match time; our hub's step() then hands it to the hub's own takeIn()
// once 1.5 s have passed, unless it already went in. The hub counts it, scores it and lets it back
// out exactly like a ball that dropped through the opening.
const SCORE_AFTER = 1.5; // s
let autoScore = false;
let alliance = 'blue';
let team = null; // the robot in the match being set up
let matchHooked = false;
// More balls: the match options FRS builds for Singleplayer (504 FUEL, 8 preloaded) are changed
// just before the match is created. FRS's rooms already pass these two numbers; preloading more
// than 8 needs its "full hopper" rule, so the normal match rules go along with it.
// FRS's compiled engine (frs_match.wasm) takes the preload and fewer FUEL, but not more than 504
// ("not ported"), so only a bigger field (or Every shot scores) needs the slower TypeScript engine.
const WASM_MAX_FUEL = 504;
let ts = false; // run this match on FRS's TypeScript engine
let wasmHooked = false;
let lastApplied = '';
let fieldBalls = 0; // 0 = FRS's count
// Accuracy on the move: a shot leaves with the shooter's push plus the chassis's velocity at the
// release point. Generic brains lead the aim for part of that motion (the share h below); 2910's
// brain doesn't lead at all. moveAim takes that share of the rest back out of the ball.
let moveAim = 0; // 0..1
function leadShare(brain, speed) {
  if (!brain || brain.kind !== 'generic' || typeof brain.maxShotSpeed !== 'number' || speed <= 0) return 0;
  return Math.min(1, Math.max(0, (speed - 0.1) / 0.15)) * Math.min(1, brain.maxShotSpeed / speed);
}
function steadyShot(fuel, ball, lin) {
  const g = fuel.__frsMatch;
  if (!g || !Array.isArray(g.robots) || !Array.isArray(lin) || !fuel.pos) return lin;
  const px = fuel.pos[3 * ball], py = fuel.pos[3 * ball + 1], pz = fuel.pos[3 * ball + 2];
  // the robot that let go of it: the nearest one, within reach
  let best = -1, bestD = 2.5;
  for (let i = 0; i < g.robots.length; i++) {
    const c = g.robots[i] && g.robots[i].chassis;
    if (!c || typeof c.translation !== 'function') continue;
    const p = c.translation();
    const d = Math.hypot(p.x - px, p.z - pz);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best < 0) return lin;
  const c = g.robots[best].chassis;
  const init = g.inits && g.inits[best];
  if (!init || !init.team || init.team.number !== team) return lin;
  const v = c.linvel(), w = c.angvel(), p = c.translation();
  // the chassis's velocity at the release point (v + w x r), across the carpet
  const rx = px - p.x, ry = py - p.y, rz = pz - p.z;
  const vx = v.x + (w.y * rz - w.z * ry), vz = v.z + (w.x * ry - w.y * rx);
  const share = moveAim * (1 - leadShare(init.team.brain, Math.hypot(v.x, v.z)));
  dbg.steadied++;
  return [lin[0] - share * vx, lin[1], lin[2] - share * vz];
}
let preloadBalls = -1; // -1 = FRS's 8
const MATCH_RULES = { mode: 'match', fouls: true, foulsOff: 0, matchSeconds: 160, rankingPoints: true, autoRp: 0, towerRp: true, eventRp: null, hpAccuracy: 'real', hpUnloads: true, preload: 8, blackout: false, blackoutTags: true, practice: false, practiceBrownout: true, practiceBattery: 'used', practiceBeaching: true, practiceIntakeHits: true, voice: 0, hideScoreBar: false, uniqueRobots: false, hideOpponentRobots: false, hostSeesAll: false, camera: 'drivers', lockStation: false, blockadePens: false, blockadeWays: false };
function adjustOptions(o) {
  if (!o || typeof o !== 'object' || !o.solo || !Array.isArray(o.robots)) return;
  const r = o.robots.find((x) => x && x.local) || o.robots[0];
  if (!r || !r.team || r.team.number !== team) return;
  if (fieldBalls > 0) o.fuelCount = fieldBalls;
  if (preloadBalls >= 0) {
    r.preload = preloadBalls;
    if (preloadBalls > 8) o.rules = { ...(o.rules || { ...MATCH_RULES, mode: o.freeplay ? 'freeplay' : 'match' }), preload: 'full' };
  }
  dbg.adjusted++;
}
// counters for the panel's debug readout (frsAutoDebug)
const dbg = { bots: 0, steadied: 0, adjusted: 0, matches: 0, launches: 0, shots: 0, queued: 0, due: 0, takeIn: 0, taken: 0, wentIn: 0, carried: 0, full: 0, error: '' };
function patchFuel(proto) {
  if (!proto || proto.__frsAuto || typeof proto.launch !== 'function') return;
  proto.__frsAuto = true;
  const launch = proto.launch;
  // FRS builds matches ahead of time, so each match's state lives on its own balls (fuel).
  proto.launch = function (t, lin, ang, squash, axis, recover) {
    if (moveAim > 0 && (squash !== 0 || recover !== 0)) {
      try { arguments[1] = steadyShot(this, t, lin); } catch (e) { dbg.error = String(e && e.message); }
    }
    const r = launch.apply(this, arguments);
    try {
      const shot = squash !== 0 || recover !== 0;
      dbg.launches++;
      if (shot) dbg.shots++;
      if (autoScore && shot && typeof this.__frsTime === 'number') { (this.__frsPending || (this.__frsPending = [])).push({ ball: t, due: this.__frsTime + SCORE_AFTER }); dbg.queued++; }
    } catch (e) { dbg.error = String(e && e.message); }
    return r;
  };
}
function patchHub(hub, mine) {
  if (!hub || hub.__frsAuto || typeof hub.step !== 'function' || typeof hub.takeIn !== 'function') return;
  hub.__frsAuto = true;
  const step = hub.step;
  hub.step = function (t) {
    const fuel = this.fuel;
    if (typeof t === 'number') fuel.__frsTime = t;
    const pending = fuel.__frsPending;
    if (mine() && pending && pending.length) {
      for (let i = 0; i < pending.length; i++) {
        const p = pending[i];
        if (p.due > t) continue;
        try {
          // already in a hub (it went in by itself), or picked up by a robot: nothing to do
          dbg.due++;
          if (fuel.isHeld(p.ball)) { dbg.wentIn++; pending.splice(i--, 1); continue; }
          if (fuel.isCarried(p.ball)) { dbg.carried++; pending.splice(i--, 1); continue; }
          // spread over the hub's 4 lanes, entering just inside the opening
          const lane = (p.ball % 4) - 1.5;
          const before = this.inside.length;
          dbg.takeIn++;
          this.takeIn(p.ball, t, this.cx, 1.5, this.cz + lane * 0.15);
          if (this.inside.length > before) { dbg.taken++; pending.splice(i--, 1); }
          else if (fuel.isHeld(p.ball) || t - p.due > 5) pending.splice(i--, 1);
          else dbg.full++; // the hub is full right now: try again next step
        } catch (e) { dbg.error = String(e && e.message); pending.splice(i--, 1); }
      }
    }
    return step.apply(this, arguments);
  };
}
// ---------- bots (Singleplayer) ----------
// Extra robots, driven by the code below. FRS's match engines (compiled and TypeScript) build a
// match from a list of robots and step every robot from a map of controls by robot id, so bots
// are added to Singleplayer's list when the match is created and get their controls each step.
// In AUTO they run FRS's own auto for their robot (no controls = FRS's auto keeps driving).
// Field numbers are FRS's (metres, blue-origin "field" coordinates fx/fy).
let botCfg = { partners: 0, opponents: 0, skill: 'normal', defender: false };
const botsOn = () => botCfg.partners > 0 || botCfg.opponents > 0 || botCfg.defender;
const FIELD_L = 16.540988, FIELD_W = 8.069326, HUB_X = 4.028694, HUB_Y = 4.034663, START_LINE = 3.977894;
const BUMP_X = [4.0617, 5.1895]; // a bump's extent from the alliance wall
const LANES = [2.5105, 5.5585]; // the middle of each bump (robots cross the bumps here)
// Each alliance's tower stands against its wall (blue: x 0-1.148, y 3.250-4.241). Bots keep this
// far from it, never chase balls beside or behind it, and drive around its front.
const TOWER = [1.1477, 3.2497, 4.2407];
const TOWER_KEEP = 0.65;
const TOWER_BOX = [TOWER[0] + TOWER_KEEP, TOWER[1] - TOWER_KEEP, TOWER[2] + TOWER_KEEP]; // front, low side, high side
/** In the keep-out box of either tower (alliance coords; the far tower is the same box rotated 180 degrees). */
const nearTower = (x, y) => (x < TOWER_BOX[0] && y > TOWER_BOX[1] && y < TOWER_BOX[2])
  || (FIELD_L - x < TOWER_BOX[0] && FIELD_W - y > TOWER_BOX[1] && FIELD_W - y < TOWER_BOX[2]);
/** Does the straight drive from (x0,y0) to (x1,y1) pass through the own-side tower box? */
function crossesTower(x0, y0, x1, y1) {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 + 1], [dx, TOWER_BOX[0] - x0], [-dy, y0 - TOWER_BOX[1]], [dy, TOWER_BOX[2] - y0]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}
/**
 * Where to drive instead of (gx,gy) so the tower is never in the way: out of its box first if the
 * bot is already in it, a goal inside the box moved to the box's edge, and around the box's front
 * corner when the straight line would clip it. Works on the own-side tower; the far one is mirrored.
 */
function aroundTower(ax, ay, gx, gy) {
  const far = ax > FIELD_L / 2;
  if (far) { ax = FIELD_L - ax; ay = FIELD_W - ay; gx = FIELD_L - gx; gy = FIELD_W - gy; }
  const [front, lo, hi] = TOWER_BOX;
  const mid = (lo + hi) / 2;
  const inBox = (x, y) => x < front && y > lo && y < hi;
  let wx = gx, wy = gy;
  if (inBox(ax, ay)) {
    // stuck by the tower: straight out the nearest open side (sideways if it's beside the tower)
    if (ax < TOWER[0] + 0.1) { wx = ax; wy = ay < mid ? lo - 0.15 : hi + 0.15; }
    else { wx = front + 0.15; wy = ay; }
  } else {
    if (inBox(gx, gy)) {
      if (gx < TOWER[0] + 0.1) gy = gy < mid ? lo - 0.05 : hi + 0.05; else gx = front + 0.05;
      wx = gx; wy = gy;
    }
    if (crossesTower(ax, ay, wx, wy)) {
      // round the front corner on the bot's side
      wx = front + 0.15;
      wy = ay < mid ? lo - 0.15 : ay > hi ? hi + 0.15 : (gy < mid ? lo - 0.15 : hi + 0.15);
      if (ax >= front) wy = gy < mid ? lo - 0.15 : hi + 0.15;
    }
  }
  return far ? [FIELD_L - wx, FIELD_W - wy] : [wx, wy];
}
const SHOOT_X = BUMP_X[0] - 1.1; // FRS's own autos shoot from here (in front of the hub's bumps)
const TELEOP = new Set(['transition', 'shift1', 'shift2', 'shift3', 'shift4', 'endgame']);
// reaction: how old (s) the defender's picture of you is, like a human driver's reaction time
const SKILL = { easy: { speed: 0.55, full: 0.6, reaction: 0.4 }, normal: { speed: 0.8, full: 0.8, reaction: 0.28 }, hard: { speed: 1, full: 0.9, reaction: 0.2 } };
const DEFENDER_TEAM = 1323; // MadTown Robotics' ETR 22: it has a shot blocker (FRS's "block" control)
let playerAlliance = 'blue';
let bots = []; // per bot: { id, alliance, team, ...state }
const wrapA = (a) => { a %= 2 * Math.PI; if (a > Math.PI) a -= 2 * Math.PI; if (a <= -Math.PI) a += 2 * Math.PI; return a; };
function menuTeams() {
  roster();
  const list = rosterExports && Array.isArray(rosterExports.TEAMS) ? rosterExports.TEAMS : rosterExports && rosterExports.ALL_TEAMS;
  return Array.isArray(list) ? list.filter((t) => t && typeof t.number === 'number' && t.drive && !t.driveOnly) : [];
}
/** Add the bots to a Singleplayer match's robot list (before FRS builds the match). */
function addBots(o) {
  bots = [];
  if (!botsOn() || !o || typeof o !== 'object' || !o.solo || o.builderAuto || !Array.isArray(o.robots) || o.robots.length !== 1) return;
  const me = o.robots[0];
  if (!me || !me.team) return;
  const pool = menuTeams();
  if (!pool.length) { dbg.error = 'bots: no robots in the roster'; return; }
  const pick = () => pool[Math.floor(Math.random() * pool.length)];
  const myAl = me.alliance === 'red' ? 'red' : 'blue';
  playerAlliance = myAl;
  const other = myAl === 'blue' ? 'red' : 'blue';
  // starting spots across the alliance's starting line, away from the player
  const SPOTS = [1.1, 2.5, 5.6, 7.0];
  const myY = me.start && typeof me.start.fy === 'number' ? (myAl === 'blue' ? me.start.fy : FIELD_W - me.start.fy) : 4;
  const homeSpots = SPOTS.slice().sort((a, b) => Math.abs(b - myY) - Math.abs(a - myY));
  let id = 1;
  const place = (alliance, ay) => {
    const ax = START_LINE - 0.6;
    return alliance === 'blue' ? { fx: ax, fy: ay, headingDeg: 180 } : { fx: FIELD_L - ax, fy: FIELD_W - ay, headingDeg: 0 };
  };
  const add = (alliance, ay) => {
    const team = pick();
    o.robots.push({ id, team, alliance, start: place(alliance, ay), preload: 8, local: false });
    bots.push({ id, alliance, team, mode: 'collect', since: 0, wp: null, stuckAt: 0, last: null, backUntil: 0, back: [0, 0], tgt: -1, lane: ay < HUB_Y ? 0 : 1 });
    id++;
  };
  for (let i = 0; i < Math.min(2, botCfg.partners); i++) add(myAl, homeSpots[i]);
  const defend = botCfg.defender;
  // the other alliance: every robot gets its own spot (robots started on top of each other
  // keep FRS's match from starting)
  const theirSpots = [2.5, 5.6, 1.1, 7.0];
  for (let i = 0; i < Math.min(defend ? 2 : 3, botCfg.opponents); i++) add(other, theirSpots.shift());
  if (defend) {
    const all = (roster() || []).concat(menuTeams());
    const team = all.find((t) => t && t.number === DEFENDER_TEAM);
    if (!team) dbg.error = 'bots: MadTown (1323) is not in the roster';
    else {
      // it starts on its own starting line like any robot, then drives over to your zone
      o.robots.push({ id, team, alliance: other, start: place(other, theirSpots.shift()), preload: 0, local: false });
      bots.push({ id, alliance: other, frame: myAl, team, role: 'defend', mode: 'defend', since: 0, last: null, backUntil: 0, back: [0, 0], tgt: -1, lane: 1, seen: [], block: false });
      id++;
    }
  }
  dbg.bots = bots.length;
}
/** Wrap a new match's step(controls) so the bots drive. */
function driveBots(sim) {
  if (!sim || sim.__frsBots || typeof sim.step !== 'function' || !bots.length) return;
  sim.__frsBots = true;
  const mine = bots.slice();
  const step = sim.step;
  sim.step = function (inputs) {
    try { if (inputs && typeof inputs.set === 'function') botInputs(this, mine, inputs); } catch (e) { dbg.error = 'bots: ' + String(e && e.message); }
    return step.apply(this, arguments);
  };
}
function botInputs(sim, list, inputs) {
  const v = typeof sim.views === 'function' ? sim.views() : sim.view;
  if (!v || !Array.isArray(v.robots)) return;
  if (!TELEOP.has(v.phase)) { for (const b of list) inputs.delete(b.id); return; }
  const t = typeof v.elapsed === 'number' ? v.elapsed : 0;
  const sk = SKILL[botCfg.skill] || SKILL.normal;
  const fuel = v.fuel;
  countShots(sim, v, list, t);
  for (const b of list) {
    const r = v.robots.find((x) => x && x.id === b.id);
    if (!r || !r.pos || !r.quat) { inputs.delete(b.id); continue; }
    inputs.set(b.id, b.role === 'defend' ? defendDrive(b, r, v, t, sk, inputs) : botDrive(b, r, v, fuel, t, sk));
  }
}
/**
 * Shots, the way a driver sees them: a ball leaving a robot (FRS's "in a robot" -> "in the air")
 * within 1.5 m of a bot counts as that bot's shot.
 */
function countShots(sim, v, list, t) {
  const f = v.fuel;
  if (!f || !f.where || !f.pos) return;
  const prev = sim.__frsWhere;
  if (prev && prev.length === f.count) {
    for (let i = 0; i < f.count; i++) {
      if (prev[i] !== 2 || f.where[i] !== 1) continue;
      let who = null, best = 1.5;
      for (const b of list) {
        const r = v.robots.find((x) => x && x.id === b.id);
        if (!r || !r.pos) continue;
        const d = Math.hypot(f.pos[3 * i] - r.pos[0], f.pos[3 * i + 2] - r.pos[2]);
        if (d < best) { best = d; who = b; }
      }
      if (who) (who.shots || (who.shots = [])).push(t);
    }
  }
  if (!prev || prev.length !== f.count) sim.__frsWhere = new Uint8Array(f.count);
  sim.__frsWhere.set(f.where.subarray ? f.where.subarray(0, f.count) : f.where);
}
/**
 * Whether a bot keeps its shoot button down. Like a driver watching the balls come out, it keeps
 * the balls per second (over the last second) of this volley; once that has dropped below 35% of
 * the volley's best for half a second (or nothing came out at all for 2.5 s), it takes the robot
 * as empty and lets go (for 3 s, or until it picks up more).
 */
const DRY_SHARE = 0.35;
function fire(b, want, t) {
  if (!want || t < (b.dryUntil || 0)) { b.burst = null; return false; }
  const shots = b.shots || (b.shots = []);
  while (shots.length && shots[0] < t - 1) shots.shift();
  const bps = shots.length;
  const B = b.burst || (b.burst = { start: t, peak: 0, lowSince: -1 });
  if (t - B.start >= 1) B.peak = Math.max(B.peak, bps);
  // nothing at all came out in 2.5 s (time to spin up and aim): empty too
  const nothing = B.peak === 0 && bps === 0 && t - B.start >= 2.5;
  if (nothing || (B.peak >= 2 && bps < B.peak * DRY_SHARE)) {
    if (nothing) B.lowSince = t - 0.5;
    if (B.lowSince < 0) B.lowSince = t;
    if (t - B.lowSince >= 0.5) {
      b.dryUntil = t + 3;
      b.dryHeld = b.lastHeld ?? 0;
      b.burst = null;
      return false;
    }
  } else B.lowSince = -1;
  return true;
}
/** Empty, as far as the bot can tell: its hopper count, or its shots dried up (and nothing new came in). */
const seemsEmpty = (b, held, t) => held === 0 || (t < (b.dryUntil || 0) && held <= (b.dryHeld ?? 0));
/**
 * The defender: sits in YOUR alliance zone. While you're outside it, it shadows you along the
 * bumps and trenches so you can't drive in; once you're in, it parks between you and your hub,
 * facing you, and raises its shot blocker while you shoot. It reacts to where you were
 * \`reaction\` seconds ago, like a human driver.
 */
function defendDrive(b, r, v, t, sk, inputs) {
  const out = { x: 0, y: 0, turn: 0, intake: false, score: false, outtake: false, block: false, fieldRelative: true };
  const me = v.robots.find((x) => x && x.local) || v.robots.find((x) => x && x.id === 0);
  const fx = r.pos[0] + FIELD_L / 2, fy = FIELD_W / 2 - r.pos[2];
  const q = r.quat;
  const heading = Math.atan2(-(2 * (q[0] * q[2] - q[3] * q[1])), 1 - 2 * (q[1] * q[1] + q[2] * q[2]));
  const [ax, ay] = toA(b, fx, fy);
  if (!me || !me.pos) return out;
  // what you're doing now goes into its memory; it acts on what it saw a reaction time ago
  const mine = inputs.get(me.id);
  const shooting = !!(mine && mine.score) || me.state === 'scoring';
  b.seen.push({ t, x: me.pos[0] + FIELD_L / 2, y: FIELD_W / 2 - me.pos[2], shooting });
  while (b.seen.length > 2 && b.seen[1].t <= t - sk.reaction) b.seen.shift();
  const s0 = b.seen[0];
  const [px, py] = toA(b, s0.x, s0.y);
  // stuck on something (another robot, a bump edge): back off briefly
  if (!b.last || t - b.last.t > 1.5) {
    if (b.last && b.moving && Math.hypot(fx - b.last.fx, fy - b.last.fy) < 0.15 && !b.guarding) {
      b.backUntil = t + 0.6;
      b.back = [Math.cos(heading + Math.PI) * 0.6, Math.sin(heading + Math.PI) * 0.6];
    }
    b.last = { t, fx, fy };
  }
  if (t < b.backUntil) return stick(out, b, b.back[0], b.back[1], 0);
  // ETR 22's blocker flap rises at the robot's back (seen in FRS), so it backs up to you
  const faceYou = (x, y) => { const [fxx, fyy] = toA(b, px, py); const [mx, my] = toA(b, x, y); return Math.atan2(fyy - my, fxx - mx) + Math.PI; };
  const inZone = px < BUMP_X[0] - 0.2;
  // you passing into your zone (shooting from outside it): it goes and passes them back to its
  // own zone, shooting on the move at full speed, unless you are right at the bump (about to drive in)
  if (s0.shooting && !inZone) b.passSeenUntil = t + 5;
  const zoneBalls = floorBalls(b, v.fuel).filter((x) => x[3] === 0);
  if (!inZone && zoneBalls.length && (t < (b.passSeenUntil || 0) || zoneBalls.length >= 6) && px > BUMP_X[1] + 1 && ax < BUMP_X[0] - 0.15) {
    b.guarding = false;
    const held = heldBy(b, r, v.fuel);
    b.lastHeld = held;
    const pick = sectionBall(b, ax, ay, zoneBalls, t);
    // intake leading toward the ball (FRS's usual lead is right for ETR 22)
    const res = goTo(out, b, ax, ay, heading, pick[1], pick[2], 1, true);
    res.score = fire(b, !seemsEmpty(b, held, t), t); // out of its own zone, FRS's driver assist passes toward it
    res.block = false;
    return res;
  }
  let gx, gy;
  if (!inZone) {
    // goalkeeper: on your side of the bump/trench line, level with you (the hub itself is a wall)
    gx = BUMP_X[0] - 0.55;
    gy = Math.max(0.5, Math.min(FIELD_W - 0.5, py));
    const hubLo = HUB_Y - 0.6, hubHi = HUB_Y + 0.6;
    if (gy > hubLo - 0.45 && gy < hubHi + 0.45) gy = gy < HUB_Y ? hubLo - 0.45 : hubHi + 0.45;
    b.guarding = false;
  } else {
    // guard: between you and your hub, right in front of you, blocker side toward you
    const dx = HUB_X - px, dy = HUB_Y - py, d = Math.hypot(dx, dy) || 1;
    const gap = Math.min(1.05, d * 0.6);
    gx = px + (dx / d) * gap;
    gy = py + (dy / d) * gap;
    b.guarding = true;
  }
  // blocker up while you shoot (as seen a reaction time ago), down again once you stop
  b.block = inZone && s0.shooting;
  if (ax > BUMP_X[0] - 0.15) {
    // still on its way over to your zone (goTo takes it over the bumps)
    const res = goTo(out, b, ax, ay, heading, gx, gy, Math.max(sk.speed, 0.85), false);
    res.block = false;
    return res;
  }
  const res = goTo(out, b, ax, ay, heading, gx, gy, Math.max(sk.speed, 0.85), false, faceYou(ax, ay));
  res.block = b.block;
  return res;
}
/**
 * The defender's next ball when passing back: your alliance zone split into 8 equal sections
 * (2 deep x 4 across); it goes to the one with the most balls (ties: the closer one), then the
 * closest ball in it. It re-thinks every 1.5 s, or when its section runs out.
 */
const SECT_X = 2, SECT_Y = 4;
const sectionOf = (x, y) => Math.min(SECT_X - 1, Math.max(0, Math.floor(x / (BUMP_X[0] / SECT_X)))) * SECT_Y
  + Math.min(SECT_Y - 1, Math.max(0, Math.floor(y / (FIELD_W / SECT_Y))));
function sectionBall(b, ax, ay, balls, t) {
  const count = new Array(SECT_X * SECT_Y).fill(0), near = new Array(SECT_X * SECT_Y).fill(1e9);
  for (const [, bx, by] of balls) {
    const k = sectionOf(bx, by);
    count[k]++;
    near[k] = Math.min(near[k], Math.hypot(bx - ax, by - ay));
  }
  if (t - (b.sectAt ?? -9) > 1.5 || !(count[b.sect] > 0)) {
    let best = -1;
    for (let k = 0; k < count.length; k++) {
      if (!count[k]) continue;
      if (best < 0 || count[k] > count[best] || (count[k] === count[best] && near[k] < near[best])) best = k;
    }
    b.sect = best;
    b.sectAt = t;
  }
  let pick = balls[0], bestD = 1e9;
  for (const ball of balls) {
    if (sectionOf(ball[1], ball[2]) !== b.sect) continue;
    const d = Math.hypot(ball[1] - ax, ball[2] - ay) - (ball[0] === b.tgt ? 0.3 : 0);
    if (d < bestD) { bestD = d; pick = ball; }
  }
  b.tgt = pick[0];
  return pick;
}
/** Alliance coordinates: x from our own alliance wall, y mirrored with it. */
// A bot works in "alliance coordinates" of its frame (its own alliance, or for the defender yours);
// its controls are always from its own driver's view.
const frameOf = (b) => b.frame || b.alliance;
function toA(b, fx, fy) { return frameOf(b) === 'blue' ? [fx, fy] : [FIELD_L - fx, FIELD_W - fy]; }
const isTurret = (team) => /turret/i.test(String((team && team.archetype) || ''));
// Field areas, in a bot's alliance coordinates: 0 its own alliance zone, 1 the near half of the
// neutral zone, 2 the far half, 3 the other alliance's zone (-1: on a bump, or by a hub).
function areaOf(x) {
  if (x < BUMP_X[0] - 0.1) return 0;
  if (x > BUMP_X[1] + 0.1 && x < FIELD_L / 2) return 1;
  if (x >= FIELD_L / 2 && x < FIELD_L - BUMP_X[1] - 0.1) return 2;
  if (x > FIELD_L - BUMP_X[0] + 0.1) return 3;
  return -1;
}
/** Balls on the floor, in the bot's frame: [index, x, y, area]. */
function floorBalls(b, fuel) {
  const out = [];
  if (!fuel || !fuel.where || !fuel.pos) return out;
  for (let i = 0; i < fuel.count; i++) {
    if (fuel.where[i] !== 0) continue;
    const [bx, by] = toA(b, fuel.pos[3 * i] + FIELD_L / 2, FIELD_W / 2 - fuel.pos[3 * i + 2]);
    if (bx < 0.4 || bx > FIELD_L - 0.4 || by < 0.3 || by > FIELD_W - 0.3) continue; // against a wall
    if (nearTower(bx, by)) continue; // beside or behind a tower: never worth getting stuck for
    const area = areaOf(bx);
    if (area < 0) continue;
    out.push([i, bx, by, area]);
  }
  return out;
}
/**
 * The ball to go for. The bot picks the area (of \`areas\`) with the most balls; areas within 10
 * balls of the busiest count as a tie, and then the closest one wins. It re-thinks every 2 s.
 */
function pickBall(b, ax, ay, balls, areas, t) {
  if (t - (b.areaAt ?? -9) > 2 || !areas.includes(b.area)) {
    const count = [0, 0, 0, 0], near = [1e9, 1e9, 1e9, 1e9];
    for (const [, bx, by, a] of balls) { count[a]++; near[a] = Math.min(near[a], Math.hypot(bx - ax, by - ay)); }
    const most = Math.max(...areas.map((a) => count[a]));
    let best = -1;
    for (const a of areas) if (count[a] > 0 && count[a] >= most - 10 && (best < 0 || near[a] < near[best])) best = a;
    b.area = best;
    b.areaAt = t;
  }
  let pick = null, bestD = 1e9;
  for (const ball of balls) {
    if (ball[3] !== b.area) continue;
    // stick with the ball it was going for unless another is clearly closer
    const d = Math.hypot(ball[1] - ax, ball[2] - ay) - (ball[0] === b.tgt ? 0.5 : 0);
    if (d < bestD) { bestD = d; pick = ball; }
  }
  b.tgt = pick ? pick[0] : -1;
  return pick;
}
/** The closest ball in \`areas\` (used while shooting on the move: no detours to busier areas). */
function nearestBall(b, ax, ay, balls, areas) {
  let pick = null, bestD = 1e9;
  for (const ball of balls) {
    if (!areas.includes(ball[3])) continue;
    const d = Math.hypot(ball[1] - ax, ball[2] - ay) - (ball[0] === b.tgt ? 0.3 : 0);
    if (d < bestD) { bestD = d; pick = ball; }
  }
  b.tgt = pick ? pick[0] : -1;
  return pick;
}
/** How many balls the robot holds: FRS's count if it has one, else balls held near the robot. */
function heldBy(b, r, fuel) {
  let held = typeof r.hopperFuel === 'number' && r.hopperFuel > 0 ? r.hopperFuel : 0;
  if (!held && fuel && fuel.where && fuel.pos) {
    for (let i = 0; i < fuel.count; i++) if (fuel.where[i] === 2 && Math.hypot(fuel.pos[3 * i] - r.pos[0], fuel.pos[3 * i + 2] - r.pos[2]) < 1) held++;
  }
  return held;
}
const SHOOT_MOVE = 0.2; // turrets shooting at their hub on the move: 20% of top speed
const PASS_MOVE = 0.75; // turrets passing on the move: 75%
function botDrive(b, r, v, fuel, t, sk) {
  const out = { x: 0, y: 0, turn: 0, intake: false, score: false, outtake: false, fieldRelative: true };
  const fx = r.pos[0] + FIELD_L / 2, fy = FIELD_W / 2 - r.pos[2];
  const q = r.quat;
  const heading = Math.atan2(-(2 * (q[0] * q[2] - q[3] * q[1])), 1 - 2 * (q[1] * q[1] + q[2] * q[2]));
  const [ax, ay] = toA(b, fx, fy);
  const held = heldBy(b, r, fuel);
  b.lastHeld = held;
  const empty = seemsEmpty(b, held, t);
  const cap = typeof r.hopperCapacity === 'number' && r.hopperCapacity > 0 ? r.hopperCapacity : (b.team.hopper && b.team.hopper.capacity) || 30;
  const full = held >= cap * sk.full && !empty;
  const hub = v.hubs && v.hubs[b.alliance];
  const active = hub ? !!hub.active : true;
  const offShift = /^shift/.test(v.phase) && !active;
  const turret = isTurret(b.team);
  const area = areaOf(ax);
  // stuck: barely moved for 1.5 s while trying to drive: back off for a moment
  if (!b.last || t - b.last.t > 1.5) {
    if (b.last && b.moving && Math.hypot(fx - b.last.fx, fy - b.last.fy) < 0.2) {
      b.backUntil = t + 0.8;
      b.back = [Math.cos(heading + Math.PI) * 0.7, Math.sin(heading + Math.PI) * 0.7];
      b.tgt = -1;
      b.areaAt = -9;
      b.lane = 1 - b.lane;
    }
    b.last = { t, fx, fy };
  }
  if (t < b.backUntil) return stick(out, b, b.back[0], b.back[1], 0);
  const balls = floorBalls(b, fuel);
  const setMode = (m) => { if (b.mode !== m) { b.mode = m; b.since = t; } };

  // ---- off-shift, other alliance: pass balls from the neutral zone into its own zone
  if (offShift && b.alliance !== playerAlliance) {
    if (turret) {
      // shoot (= pass, out here) on the move while sweeping up neutral-zone balls, at 75%
      // (empty: stop shooting and sweep at full speed, still going for the closest balls)
      setMode('pass');
      const ball = nearestBall(b, ax, ay, balls, [1, 2]);
      out.score = fire(b, !empty && area !== 0, t);
      if (ball) return goTo(out, b, ax, ay, heading, ball[1], ball[2], out.score ? PASS_MOVE : sk.speed, true);
      if (area === 0 || area === 3) return goTo(out, b, ax, ay, heading, BUMP_X[1] + 1.2, LANES[b.lane], sk.speed, false);
      b.moving = false;
      return out;
    }
    // dumper: fill up in the neutral zone, then pass from where it stands until it's empty
    if (b.mode === 'pass' && !empty && (area === 1 || area === 2)) {
      b.moving = false;
      out.score = fire(b, true, t);
      if (out.score) return out;
    }
    if (b.mode === 'pass') setMode('fill');
    const ball = pickBall(b, ax, ay, balls, [1, 2], t);
    if ((full || (!empty && !ball)) && (area === 1 || area === 2)) {
      setMode('pass');
      b.moving = false;
      out.score = fire(b, true, t);
      if (out.score) return out;
      setMode('fill');
    }
    setMode('fill');
    if (ball) return goTo(out, b, ax, ay, heading, ball[1], ball[2], sk.speed, true);
    b.moving = false;
    return out;
  }
  if (b.mode === 'pass' || b.mode === 'fill') setMode(empty ? 'collect' : 'score');

  // ---- collect: go for the busiest part of the field
  if (b.mode === 'collect') {
    if (full || (active && held >= 5 && !empty && t - b.since > 10)) setMode('score');
    else {
      const ball = pickBall(b, ax, ay, balls, [0, 1, 2, 3], t);
      if (ball) return goTo(out, b, ax, ay, heading, ball[1], ball[2], sk.speed, true);
      if (!empty) setMode('score');
      else { b.moving = false; return goTo(out, b, ax, ay, heading, BUMP_X[1] + 1, LANES[b.lane], sk.speed * 0.5, false); }
    }
  }

  // ---- score
  const counts = active || v.phase === 'endgame' || v.phase === 'transition';
  if (turret) {
    // into our zone at full speed, then shoot on the move at 20% while picking up our zone's balls
    if (area !== 0) return goTo(out, b, ax, ay, heading, SHOOT_X, LANES[b.lane], sk.speed, false);
    const ball = nearestBall(b, ax, ay, balls, [0]);
    if (empty && !ball) { setMode('collect'); return out; }
    if (!counts) {
      // our hub is off: top up from our zone, or go get more
      if (full) { b.moving = false; return out; }
      if (ball) return goTo(out, b, ax, ay, heading, ball[1], ball[2], sk.speed, true);
      setMode('collect');
      return out;
    }
    // shooting on the move toward the closest ball in our zone; empty: stop shooting, full speed
    out.score = fire(b, !empty, t);
    if (ball) return goTo(out, b, ax, ay, heading, ball[1], ball[2], out.score ? SHOOT_MOVE : sk.speed, true);
    b.moving = false;
    return out;
  }
  // dumper: shoot standing at FRS's spot in front of the hub
  if (empty) { setMode('collect'); return out; }
  const spot = [SHOOT_X, LANES[b.lane]];
  if (Math.hypot(spot[0] - ax, spot[1] - ay) > 0.3) return goTo(out, b, ax, ay, heading, spot[0], spot[1], sk.speed, false);
  b.moving = false;
  // FRS's driver assist turns the robot to aim while it shoots
  out.score = fire(b, counts, t);
  if (counts && !out.score) { setMode('collect'); return out; } // its shots dried up: empty
  // our hub is off: top up meanwhile (unless there was nothing left to pick up a moment ago)
  if (!counts && !full && t - b.since > 3 && t > (b.emptyUntil || 0)) {
    if (!balls.length) b.emptyUntil = t + 5;
    else setMode('collect');
  }
  return out;
}
/** Drive toward (tx, ty) in alliance coordinates, crossing between zones over a bump's middle. */
function goTo(out, b, ax, ay, heading, tx, ty, speed, intake, face) {
  const home = (x) => x < BUMP_X[0] - 0.15, neutral = (x) => x > BUMP_X[1] + 0.15;
  const far = (x) => x > FIELD_L - BUMP_X[0] + 0.15; // the other alliance's zone
  const inHome = home(ax), tHome = home(tx);
  const lane = LANES[b.lane];
  let gx = tx, gy = ty, slow = 1;
  if (far(ax) !== far(tx) || (!far(ax) && ax > FIELD_L - BUMP_X[1] - 0.15)) {
    // leaving (or entering) the other alliance's zone: over the far bumps the same way
    const fy = FIELD_W - lane;
    if (ax > FIELD_L - BUMP_X[1] - 0.15 && !far(ax)) { gx = far(tx) ? FIELD_L - BUMP_X[0] + 0.8 : FIELD_L - BUMP_X[1] - 0.8; gy = fy; slow = 0.7; }
    else {
      const edge = far(ax) ? FIELD_L - BUMP_X[0] + 0.6 : FIELD_L - BUMP_X[1] - 0.6;
      if (Math.abs(ay - fy) > 0.3 || Math.abs(ax - edge) > 0.5) { gx = edge; gy = fy; }
      else { gx = far(ax) ? FIELD_L - BUMP_X[1] - 0.8 : FIELD_L - BUMP_X[0] + 0.8; gy = fy; slow = 0.7; }
    }
  } else if (!inHome && !neutral(ax)) {
    // on a bump: keep going straight over it
    gx = tHome ? BUMP_X[0] - 0.8 : BUMP_X[1] + 0.8; gy = lane; slow = 0.7;
  } else if (inHome !== tHome) {
    // line up with the bump's middle on our side first, then cross
    const edge = inHome ? BUMP_X[0] - 0.6 : BUMP_X[1] + 0.6;
    if (Math.abs(ay - lane) > 0.3 || Math.abs(ax - edge) > 0.5) { gx = edge; gy = lane; }
    else { gx = inHome ? BUMP_X[1] + 0.8 : BUMP_X[0] - 0.8; gy = lane; slow = 0.7; }
  }
  [gx, gy] = aroundTower(ax, ay, gx, gy);
  const dx = gx - ax, dy = gy - ay, d = Math.hypot(dx, dy);
  b.moving = d > 0.2;
  if (d < 0.05) return out;
  out.intake = intake;
  const k = speed * slow * Math.min(1, 0.25 + d) / d;
  // alliance coords -> field coords: the same for blue, flipped for red
  const s = frameOf(b) === 'blue' ? 1 : -1;
  // like FRS's own autos: the robot drives with its intake leading (unless told where to face)
  const lead = b.team.intake && b.team.intake.sides ? Math.PI / 2 : Math.PI;
  const want = typeof face === 'number' ? face : Math.atan2(dy * s, dx * s) + lead;
  return stick(out, b, dx * k * s, dy * k * s, Math.max(-1, Math.min(1, 1.5 * wrapA(want - heading))));
}
/** Field-direction velocity (fraction of top speed) -> FRS's controls (driver's view, flipped for red). */
function stick(out, b, vfx, vfy, turn) {
  const s = b.alliance === 'blue' ? 1 : -1;
  out.y = vfx * s;
  out.x = -vfy * s;
  out.turn = turn;
  return out;
}
function hookMatches() {
  if (matchHooked) return true;
  if (!ctx || !ctx.c) return false;
  for (const mod of ctx.c.values()) {
    let e; try { e = mod && mod.exports; } catch (_) { continue; }
    if (!e || typeof e !== 'object') continue;
    for (const k of Object.keys(e)) {
      let v; try { v = e[k]; } catch (_) { continue; }
      if (typeof v !== 'function' || typeof v.create !== 'function' || !v.prototype || typeof v.prototype.classify !== 'function') continue;
      const create = v.create;
      // MatchSim.create is async (it waits for the game engine): patch the match once it exists.
      const patchMatch = (g) => {
        dbg.matches++;
        try { driveBots(g); } catch (_) {}
        try { if (g && g.fuel) { g.fuel.__frsMatch = g; patchFuel(Object.getPrototypeOf(g.fuel)); } } catch (_) {}
        try {
          if (g && g.hubs) for (const side of ['blue', 'red']) patchHub(g.hubs[side], () => autoScore && side === alliance);
        } catch (_) {}
      };
      v.create = function () {
        try { adjustOptions(arguments[0]); } catch (e) { dbg.error = String(e && e.message); }
        try { addBots(arguments[0]); } catch (e) { dbg.error = 'bots: ' + String(e && e.message); }
        const g = create.apply(this, arguments);
        if (g && typeof g.then === 'function') g.then(patchMatch, () => {});
        else patchMatch(g);
        return g;
      };
      matchHooked = true;
      return true;
    }
  }
  return false;
}
// The compiled engine's class (exported by FRS's sim module; it has matchData() and create(options)).
function hookWasm() {
  if (wasmHooked) return true;
  if (!ctx || !ctx.c) return false;
  const find = () => {
    for (const mod of ctx.c.values()) {
      let e; try { e = mod && mod.exports; } catch (_) { continue; }
      if (!e || typeof e !== 'object') continue;
      for (const k of Object.keys(e)) {
        let v; try { v = e[k]; } catch (_) { continue; }
        if (typeof v === 'function' && v.prototype && typeof v.prototype.matchData === 'function' && typeof v.prototype.create === 'function') return v;
      }
    }
    return null;
  };
  let cls = find();
  if (!cls && ctx.M && typeof ctx.r === 'function') {
    for (const [mid, f] of ctx.M) {
      let src = '';
      try { src = String(f); } catch (_) { continue; }
      if (!src.includes('matchData(){')) continue;
      try { ctx.r(mid); } catch (_) {}
      cls = find();
      if (cls) break;
    }
  }
  if (!cls) return false;
  const create = cls.prototype.create;
  cls.prototype.create = function (o) {
    if (ts || (fieldBalls <= 0 && preloadBalls < 0 && !botsOn())) return create.call(this, o);
    const mine = o && Array.isArray(o.robots) ? { ...o, robots: o.robots.map((r) => ({ ...r })) } : o;
    try { adjustOptions(mine); } catch (e) { dbg.error = String(e && e.message); return create.call(this, o); }
    try { addBots(mine); } catch (e) { dbg.error = 'bots: ' + String(e && e.message); }
    try {
      const sim = create.call(this, mine);
      try { driveBots(sim); } catch (_) {}
      return sim;
    } catch (e) {
      // the engine refused our numbers: start FRS's normal match and say so in the panel
      dbg.error = String(e && e.message);
      self.postMessage({ t: 'frsAutoApplied', r: lastApplied.split(', ').filter((x) => !/ balls (on field|preloaded)/.test(x)).concat(team + ' more balls refused by the game engine: ' + dbg.error).filter(Boolean).join(', ') });
      return create.call(this, o);
    }
  };
  wasmHooked = true;
  return true;
}
function apply() {
  const R = roster();
  if (!R) return 'roster not found (' + (ctx ? 'modules ' + (ctx.M ? ctx.M.size : 'none') : 'no module access') + ')';
  // back to FRS's numbers
  while (touched.length) { const [o, f] = touched.pop(); o[f] = original.get(o).get(f); }
  const done = [];
  // only for the robot in this match (other robots' saved tweaks don't count)
  const me = team != null ? patch[team] : null;
  autoScore = !!(me && me.autoScore);
  fieldBalls = me && typeof me.fuelCount === 'number' && me.fuelCount > 0 ? Math.round(me.fuelCount) : 0;
  preloadBalls = me && typeof me.preload === 'number' && me.preload >= 0 ? Math.round(me.preload) : -1;
  moveAim = me && typeof me.moveAim === 'number' && me.moveAim > 0 ? Math.min(100, me.moveAim) / 100 : 0;
  ts = autoScore || fieldBalls > WASM_MAX_FUEL || moveAim > 0;
  const balls = fieldBalls > 0 || preloadBalls >= 0;
  const hooked = ts ? hookMatches() : balls || botsOn() ? hookWasm() : false;
  if (botsOn()) done.push(team + ' bots ' + botCfg.partners + '+' + botCfg.opponents + (botCfg.defender ? '+defender' : '') + (hooked ? '' : ' (not available)'));
  const how = !hooked ? ' (not available)' : ts ? ' (TypeScript engine)' : '';
  if (autoScore) done.push(team + ' every shot scores' + how);
  if (moveAim > 0) done.push(team + ' moveAim ' + Math.round(moveAim * 100) + '%' + how);
  if (fieldBalls > 0) done.push(team + ' ' + fieldBalls + ' balls on field' + how);
  if (preloadBalls >= 0) done.push(team + ' ' + preloadBalls + ' balls preloaded' + how);
  for (const team of R) {
    const mine = patch[team.number];
    if (!mine) continue;
    for (const [key, path] of PATHS) {
      const v = mine[key];
      const r = resolve(team, path);
      if (!r || typeof v !== 'number' || !isFinite(v) || v <= 0) continue;
      set(r[0], r[1], v);
      done.push(team.number + ' ' + key + ' ' + v);
    }
    const fr = resolve(team, ['shooter', 'fireRate']);
    const k = fr ? Math.max(1, fr[0][fr[1]] / remember(fr[0], fr[1])) : 1;
    if (k > 1) {
      for (const path of WITH_FIRE_RATE) {
        const r = resolve(team, path);
        if (r) set(r[0], r[1], remember(r[0], r[1]) * k);
      }
      done.push(team.number + ' feeder and shooter x' + Math.round(k * 10) / 10);
    }
    // FRS moves each ball up the feeder one place per update, so each lane passes only about 12
    // balls/s (4 lanes on 2910 cap it near 50/s). More shooting needs more lanes: spread them
    // evenly over the same width. ("lanes" in the patch sets the count directly, for measuring.)
    const lanes = team.feed && team.feed.lanes;
    if (Array.isArray(lanes) && lanes.length >= 2 && lanes.every((z) => typeof z === 'number')) {
      const base = remember(team.feed, 'lanes');
      const want = typeof mine.lanes === 'number' ? Math.round(mine.lanes) : Math.round(base.length * k);
      const n = Math.max(base.length, Math.min(24, want));
      if (n > base.length) {
        const lo = Math.min(...base), hi = Math.max(...base);
        set(team.feed, 'lanes', Array.from({ length: n }, (_, i) => lo + ((hi - lo) * i) / (n - 1)));
        done.push(team.number + ' ' + n + ' feeder lanes');
      }
    }
    // Shoot on the move: a percent of the robot's (tweaked) top speed, as brain.maxShotSpeed in m/s.
    const top = resolve(team, ['drive', 'feel', 'maxSpeed']);
    if (typeof mine.moveShot === 'number' && isFinite(mine.moveShot) && team.brain && typeof team.brain.maxShotSpeed === 'number' && top) {
      const pct = Math.max(0, Math.min(100, mine.moveShot));
      set(team.brain, 'maxShotSpeed', top[0][top[1]] * pct / 100);
      done.push(team.number + ' moveShot ' + pct + '%');
    }
    // Extra "a.b.c" keys set any number in the robot's definition (for measuring; the panel doesn't send them).
    for (const key in mine) {
      if (!key.includes('.')) continue;
      const r = resolve(team, key.split('.'));
      const v = mine[key];
      if (!r || typeof v !== 'number' || !isFinite(v)) continue;
      set(r[0], r[1], v);
      done.push(team.number + ' ' + key + ' ' + v);
    }
  }
  return (lastApplied = done.join(', '));
}
self.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || typeof d !== 'object') return;
  if (d.t === 'frsAutoPatch') { patch = d.patch || {}; e.stopImmediatePropagation(); return; }
  if (d.t === 'frsAutoBots') { const c = d.bots || {}; botCfg = { partners: Math.max(0, Math.min(2, c.partners | 0)), opponents: Math.max(0, Math.min(3, c.opponents | 0)), skill: SKILL[c.skill] ? c.skill : 'normal', defender: !!c.defender }; e.stopImmediatePropagation(); return; }
  if (d.t === 'frsAutoSpeed') { setSpeed(d.speed); checkModified(); e.stopImmediatePropagation(); return; }
  if (d.t === 'input' && speed !== 1 && typeof d.at === 'number') d.at = toVirt(d.at);
  if (d.t === 'frsAutoDebug') { self.postMessage({ t: 'frsAutoDebugReply', d: { ...dbg, autoScore, fieldBalls, preloadBalls, ts, alliance, matchHooked, wasmHooked } }); e.stopImmediatePropagation(); return; }
  if (d.t === 'prepare' || d.t === 'create') {
    if (d.alliance === 'blue' || d.alliance === 'red') alliance = d.alliance;
    if (typeof d.team === 'number') team = d.team;
    self.postMessage({ t: 'frsAutoApplied', r: apply() });
    if (d.t === 'create') { modified = false; checkModified(); }
    // Singleplayer normally runs on FRS's compiled engine (frs_match.wasm), which can't be reached
    // from here. FRS still ships its TypeScript engine ("TS (Rapier)"), used for any engine other
    // than "wasm": run the match on that one so every shot can be scored / the balls changed.
    if (ts && d.engine === 'wasm') d.engine = 'ts';
    return;
  }
  // online and replay matches always run on FRS's own numbers
  if (d.t === 'predict' || d.t === 'rollback' || d.t === 'warmOnline') { patch = {}; botCfg = { partners: 0, opponents: 0, skill: 'normal', defender: false }; apply(); setSpeed(1); }
});
// FRS's worker bootstrap (turbopack-worker-*.js), with absolute URLs.
const cfg = JSON.parse(${JSON.stringify(params)});
const str = (k) => typeof cfg[k] === 'string' ? cfg[k] : '';
const chunks = Array.isArray(cfg[0]) ? cfg[0] : [];
const entry = chunks.length > 0 ? chunks.shift() : undefined;
Object.assign(self, { TURBOPACK_NEXT_CHUNK_URLS: chunks, TURBOPACK_ASSET_SUFFIX: str(1), TURBOPACK_CHUNK_BASE_PATH: str(2), NEXT_DEPLOYMENT_ID: str(3), NEXT_CLIENT_ASSET_SUFFIX: str(4) });
const abs = (x) => new URL(x, ORIGIN).toString();
const urls = chunks.map(abs);
chunks.reverse();
if (entry) urls.push(abs(entry));
importScripts.apply(self, urls);
try { roster(); } catch (_) {}
`;
}

/** FRS's sim worker URL carries its bootstrap config ("params"). */
function workerParams(): string | null {
  const url = performance
    .getEntriesByType('resource')
    .map((e) => e.name)
    .find((u) => /\/turbopack-worker-[^/]*\.js/.test(u));
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.searchParams.get('params') ?? (u.hash.startsWith('#params=') ? decodeURIComponent(u.hash.slice(8)) : null);
  } catch {
    return null;
  }
}

/** Point FRS's sim worker `sim` at a copy that applies tweaks. Returns false if it couldn't. */
function swap(hook: SimHook, sim: Worker): boolean {
  const params = workerParams();
  if (!params) {
    hook.failed = "Couldn't find FRS's match worker (FRS may have updated).";
    return false;
  }
  let copy: Worker;
  try {
    const url = URL.createObjectURL(new Blob([copyCode(params, location.origin)], { type: 'text/javascript' }));
    copy = new Worker(url, { name: 'rebuilt-sim' });
  } catch (e) {
    hook.failed = 'Could not start the match worker copy: ' + (e as Error).message;
    return false;
  }
  const s = sim as Any;
  s.__frsAuto = true;
  // a copy from an older panel build: this one replaces it
  try {
    hook.copy?.terminate();
  } catch {
    /* already gone */
  }
  (copy as Any).__frsAuto = true;
  copy.onmessage = (e: MessageEvent) => {
    if (e.data && e.data.t === 'frsAutoDebugReply') {
      (hook as Any).debug = e.data.d;
      return;
    }
    if (e.data && e.data.t === 'frsAutoModified') {
      hook.modified = true;
      return;
    }
    if (e.data && e.data.t === 'frsAutoApplied') {
      hook.applied = String(e.data.r ?? '');
      return;
    }
    s.onmessage?.call(sim, e);
  };
  copy.onerror = (e: ErrorEvent) => {
    hook.failed = 'The match worker copy failed: ' + e.message;
    s.onerror?.call(sim, e);
  };
  copy.onmessageerror = (e: MessageEvent) => s.onmessageerror?.call(sim, e);
  s.postMessage = function (m: Any, t?: Transferable[]) {
    if (m && SETUP.has(m.t)) {
      if (m.t === 'create') hook.modified = false;
      hook.post.call(copy, { t: 'frsAutoBots', bots: hook.bots ? hook.bots() : null });
      hook.post.call(copy, { t: 'frsAutoPatch', patch: hook.patch() });
      hook.post.call(copy, { t: 'frsAutoSpeed', speed: hook.speed ? hook.speed() : 1 });
    }
    return t ? hook.post.call(copy, m, t) : hook.post.call(copy, m);
  };
  hook.post.call(copy, { t: 'warm' });
  hook.speedPost = (v) => hook.post.call(copy, { t: 'frsAutoSpeed', speed: v });
  hook.copy = copy;
  hook.sim = sim;
  hook.version = BUILD;
  hook.failed = '';
  return true;
}

/** Route FRS's first match-setup message to hook.swap (always the newest build's). */
function watchSetup(hook: SimHook) {
  Worker.prototype.postMessage = function (this: Worker, m: Any, t?: Transferable[]) {
    const s = this as Any;
    // FRS's match worker sets onmessage and sends {t: 'prepare' | 'create', team, alliance, ...}
    // when a match is being set up. Only switch then, so a running match is never cut off.
    if (!s.__frsAuto && m && SETUP.has(m.t) && typeof m.team === 'number' && typeof s.onmessage === 'function' && hook.wanted()) {
      try {
        if ((hook.swap ?? swap)(hook, this)) return s.postMessage(m, t);
      } catch (e) {
        hook.failed = String((e as Error).message);
      }
      s.__frsAuto = true; // don't retry on every message
    }
    return t ? hook.post.call(this, m, t) : hook.post.call(this, m);
  } as typeof Worker.prototype.postMessage;
}

/** Watch FRS's messages to its match worker so tweaks can be switched in at the next match setup. */
export function installTweaks() {
  if (GAME.id !== 'rebuilt' || typeof Worker === 'undefined') return;
  const existing = w.__frsAutoSim;
  if (existing) {
    // a newer build of the panel: keep the same hook, use this build's settings and code
    existing.patch = currentPatch;
    existing.wanted = hasAny;
    existing.swap = swap;
    existing.speed = currentSpeed;
    existing.bots = currentBots;
    guardLeaderboard();
    watchSetup(existing);
    if (existing.copy && existing.version !== BUILD) {
      const sim = existing.sim as Any;
      if (!sim) {
        existing.failed = 'Reload the FRS page and click the bookmark again so this panel version can take over your matches.';
        return;
      }
      // start this build's copy at the next match setup (never mid-match)
      const send = sim.postMessage;
      sim.postMessage = function (this: Worker, m: Any, t?: Transferable[]) {
        if (m && SETUP.has(m.t)) {
          sim.postMessage = send;
          try {
            if (swap(existing, sim)) return sim.postMessage(m, t);
          } catch (e) {
            existing.failed = String((e as Error).message);
          }
        }
        return send.call(this, m, t);
      };
    }
    return;
  }
  const hook: SimHook = { post: Worker.prototype.postMessage as SimHook['post'], patch: currentPatch, wanted: hasAny, copy: null, applied: '', failed: '', swap, speed: currentSpeed, bots: currentBots };
  w.__frsAutoSim = hook;
  guardLeaderboard();
  watchSetup(hook);
}

/**
 * FRS posts each Singleplayer run to its public leaderboard ("rebuiltPost" on its leaderboard
 * socket) and counts it on your account (/account/played). Matches you sped up or tweaked don't
 * belong there, so those are held back. Installed once per page.
 */
function guardLeaderboard() {
  const g = window as Window & { __frsAutoGuard?: boolean };
  if (g.__frsAutoGuard) return;
  g.__frsAutoGuard = true;
  const modified = () => !!w.__frsAutoSim?.modified;
  const send = WebSocket.prototype.send;
  WebSocket.prototype.send = function (this: WebSocket, data: Any) {
    if (modified() && typeof data === 'string' && /^\{"t":"rebuilt(Post|Run|Cp)"/.test(data)) {
      // nothing to post: close it so FRS's results screen stops waiting
      if (data.startsWith('{"t":"rebuiltPost"')) this.close();
      return;
    }
    return send.call(this, data);
  };
  const realFetch = window.fetch;
  window.fetch = function (this: Any, input: RequestInfo | URL, init?: RequestInit) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (modified() && /\/account\/played\b|\/rebuilt-runs\b/.test(url)) {
      return Promise.reject(new Error('FRS Auto: this match was sped up or tweaked, so it is not counted'));
    }
    return realFetch.call(this, input, init);
  } as typeof window.fetch;
}

/** The current match was sped up or tweaked (and is kept off FRS's leaderboard). */
export const matchModified = () => !!w.__frsAutoSim?.modified;

export interface TweakStatus {
  /** tweaks reach the game (the worker copy is in place) */
  live: boolean;
  applied: string;
  failed: string;
}

export function tweakStatus(): TweakStatus {
  const h = w.__frsAutoSim;
  return { live: !!h?.copy, applied: h?.applied ?? '', failed: h?.failed ?? '' };
}
