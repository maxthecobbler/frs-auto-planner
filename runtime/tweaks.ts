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
export type Tweaks = Partial<Record<TweakKey, number>>;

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

export function setTweak(team: number, key: TweakKey, value: number | null) {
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
}

const hasAny = () => Object.keys(all).length > 0;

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
}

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
let patch = {};
const original = new Map();
let ctx = null;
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
    if (e && Array.isArray(e.ALL_TEAMS)) return e.ALL_TEAMS;
  }
  // Not loaded yet (the first match message): load the roster module now, before FRS builds the robot.
  if (ctx.M && typeof ctx.r === 'function') {
    for (const [mid, f] of ctx.M) {
      let src = '';
      try { src = String(f); } catch (_) { continue; }
      if (!src.includes('"ALL_TEAMS"')) continue;
      try {
        const e = ctx.r(mid);
        if (e && Array.isArray(e.ALL_TEAMS)) return e.ALL_TEAMS;
      } catch (_) {}
    }
  }
  return null;
}
function apply() {
  const R = roster();
  if (!R) return 'roster not found (' + (ctx ? 'modules ' + (ctx.M ? ctx.M.size : 'none') : 'no module access') + ')';
  const done = [];
  for (const team of R) {
    for (const [key, path] of PATHS) {
      let o = team;
      for (let i = 0; i < path.length - 1 && o; i++) o = o[path[i]];
      const f = path[path.length - 1];
      if (!o || typeof o[f] !== 'number') continue;
      const id = team.number + '.' + key;
      if (!original.has(id)) original.set(id, o[f]);
      const v = patch[team.number] && patch[team.number][key];
      const ok = typeof v === 'number' && isFinite(v) && v > 0;
      o[f] = ok ? v : original.get(id);
      if (ok) done.push(team.number + ' ' + key + ' ' + v);
    }
    // Balls only reach the shooter as fast as the feeder brings them: how many it hands up per
    // second (feed.rate, 40 on 2910), how fast they glide up to the shooter (feed.glide) and how
    // fast the hopper floor pushes them to the feeder (feed.floorSpeed / floorAccel). A faster
    // shooting rate speeds all of these up by the same factor.
    const fire = team.shooter && original.get(team.number + '.fireRate');
    if (team.feed && fire) {
      const k = Math.max(1, team.shooter.fireRate / fire);
      for (const f of ['rate', 'glide', 'floorSpeed', 'floorAccel']) {
        if (typeof team.feed[f] !== 'number') continue;
        const id = team.number + '.feed.' + f;
        if (!original.has(id)) original.set(id, team.feed[f]);
        team.feed[f] = original.get(id) * k;
      }
      if (k > 1) done.push(team.number + ' feeder x' + Math.round(k * 10) / 10);
    }
    // Extra "a.b.c" keys set any number in the robot's definition (for measuring; the panel doesn't send them).
    const mine = patch[team.number] || {};
    for (const id of original.keys()) {
      if (!id.startsWith(team.number + '.raw.') || mine[id.slice(String(team.number).length + 5)] != null) continue;
      setPath(team, id.slice(String(team.number).length + 5).split('.'), original.get(id));
    }
    for (const key in mine) {
      if (!key.includes('.')) continue;
      const id = team.number + '.raw.' + key;
      const path = key.split('.');
      let o = team;
      for (let i = 0; i < path.length - 1 && o; i++) o = o[path[i]];
      if (!o || typeof o[path[path.length - 1]] !== 'number') continue;
      if (!original.has(id)) original.set(id, o[path[path.length - 1]]);
      setPath(team, path, mine[key]);
      done.push(team.number + ' ' + key + ' ' + mine[key]);
    }
  }
  return done.join(', ');
}
function setPath(team, path, v) {
  let o = team;
  for (let i = 0; i < path.length - 1 && o; i++) o = o[path[i]];
  if (o && typeof o[path[path.length - 1]] === 'number') o[path[path.length - 1]] = v;
}
self.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || typeof d !== 'object') return;
  if (d.t === 'frsAutoPatch') { patch = d.patch || {}; e.stopImmediatePropagation(); return; }
  if (d.t === 'prepare' || d.t === 'create') { self.postMessage({ t: 'frsAutoApplied', r: apply() }); return; }
  // online and replay matches always run on FRS's own numbers
  if (d.t === 'predict' || d.t === 'rollback' || d.t === 'warmOnline') { patch = {}; apply(); }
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
  (copy as Any).__frsAuto = true;
  copy.onmessage = (e: MessageEvent) => {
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
    if (m && SETUP.has(m.t)) hook.post.call(copy, { t: 'frsAutoPatch', patch: hook.patch() });
    return t ? hook.post.call(copy, m, t) : hook.post.call(copy, m);
  };
  hook.post.call(copy, { t: 'warm' });
  hook.copy = copy;
  hook.failed = '';
  return true;
}

/** Watch FRS's messages to its match worker so tweaks can be switched in at the next match setup. */
export function installTweaks() {
  if (GAME.id !== 'rebuilt' || typeof Worker === 'undefined') return;
  const existing = w.__frsAutoSim;
  if (existing) {
    // a newer build of the panel: keep the same hook, use this build's settings
    existing.patch = currentPatch;
    existing.wanted = hasAny;
    return;
  }
  const hook: SimHook = { post: Worker.prototype.postMessage as SimHook['post'], patch: currentPatch, wanted: hasAny, copy: null, applied: '', failed: '' };
  w.__frsAutoSim = hook;
  Worker.prototype.postMessage = function (this: Worker, m: Any, t?: Transferable[]) {
    const s = this as Any;
    // FRS's match worker sets onmessage and sends {t: 'prepare' | 'create', team, alliance, ...}
    // when a match is being set up. Only switch then, so a running match is never cut off.
    if (!s.__frsAuto && m && SETUP.has(m.t) && typeof m.team === 'number' && typeof s.onmessage === 'function' && hook.wanted()) {
      try {
        if (swap(hook, this)) return s.postMessage(m, t);
      } catch (e) {
        hook.failed = String((e as Error).message);
      }
      s.__frsAuto = true; // don't retry on every message
    }
    return t ? hook.post.call(this, m, t) : hook.post.call(this, m);
  } as typeof Worker.prototype.postMessage;
}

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
