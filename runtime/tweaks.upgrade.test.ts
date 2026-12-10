// The panel can be loaded again (a newer build) while FRS's page keeps running: the newer build
// must take over the match worker at the next match setup, never mid-match.
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./game', () => ({ GAME: { id: 'rebuilt' }, readMode: () => ({ kind: 'singleplayer' }) }));

/* eslint-disable @typescript-eslint/no-explicit-any */
class FakeWorker {
  static made: FakeWorker[] = [];
  sent: any[] = [];
  terminated = false;
  onmessage: ((e: any) => void) | null = null;
  constructor(public url: string) {
    FakeWorker.made.push(this);
  }
  postMessage(m: any) {
    this.sent.push(m);
  }
  terminate() {
    this.terminated = true;
  }
}

function setupGlobals() {
  FakeWorker.made = [];
  (globalThis as any).Worker = FakeWorker;
  (globalThis as any).window = globalThis;
  (globalThis as any).location = { origin: 'https://rebuilt.frsim.com' };
  (globalThis as any).performance = { getEntriesByType: () => [{ name: 'https://rebuilt.frsim.com/_next/static/chunks/turbopack-worker-abc.js#params=' + encodeURIComponent('[["/a.js"],"","/_next/",null,null]') }] };
  (globalThis as any).URL.createObjectURL = () => 'blob:x';
  (globalThis as any).Blob = class {};
  const store: Record<string, string> = { 'frsAuto:robotTweaks': JSON.stringify({ 2910: { autoScore: 1 } }) };
  (globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v) };
}

async function loadBuild(id: string) {
  vi.resetModules();
  vi.stubGlobal('__BUILD_ID__', id);
  return import('./tweaks');
}

afterEach(() => {
  delete (globalThis as any).__frsAutoSim;
  vi.unstubAllGlobals();
});

describe('robot tweaks worker hand-over', () => {
  it('swaps in a copy at match setup, and a newer build replaces it at the next setup only', async () => {
    setupGlobals();
    const a = await loadBuild('A');
    a.installTweaks();
    const sim = new FakeWorker('frs-sim') as any;
    sim.onmessage = () => {};
    sim.postMessage({ t: 'prepare', team: 2910, alliance: 'blue' });
    const copyA = FakeWorker.made[1];
    expect(copyA.sent.map((m) => m.t)).toEqual(['warm', 'frsAutoBots', 'frsAutoPatch', 'frsAutoSpeed', 'prepare']);
    expect((globalThis as any).__frsAutoSim.version).toBe('A');

    const b = await loadBuild('B');
    b.installTweaks();
    // mid-match input keeps going to build A's copy
    sim.postMessage({ t: 'input', input: {} });
    expect(copyA.sent.at(-1).t).toBe('input');
    expect(FakeWorker.made.length).toBe(2);
    // next setup: build B's copy takes over, A's is stopped
    sim.postMessage({ t: 'create', team: 2910, alliance: 'blue' });
    const copyB = FakeWorker.made[2];
    expect(copyA.terminated).toBe(true);
    expect(copyB.sent.map((m) => m.t)).toEqual(['warm', 'frsAutoBots', 'frsAutoPatch', 'frsAutoSpeed', 'create']);
    expect((globalThis as any).__frsAutoSim.version).toBe('B');
    sim.postMessage({ t: 'input', input: {} });
    expect(copyB.sent.at(-1).t).toBe('input');
  });

  it('asks for a reload when the running copy came from a build that did not record it', async () => {
    setupGlobals();
    (globalThis as any).__frsAutoSim = { post: FakeWorker.prototype.postMessage, patch: () => ({}), wanted: () => true, copy: new FakeWorker('old'), applied: '', failed: '' };
    const b = await loadBuild('B');
    b.installTweaks();
    expect(b.tweakStatus().failed).toMatch(/Reload the FRS page/);
  });
});
