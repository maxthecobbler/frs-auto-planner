import { plannerRobot } from '../shared/robots';
import { drawBalls, drawField, drawPathLine, drawRobot, fitView, toCanvas } from '../shared/draw';
import { buttonIds, gameOf, mirrorRoutine, parseRoutine, type Routine } from '../shared/routine';
import { samplePath } from '../shared/path';
import { allianceOfX } from '../shared/field';
import type { Runner } from './runner';
import type { Recorder } from './recorder';
import { store } from './storage';
import { syncFromPlanner } from './sync';
import { GAME, matchId, readShifts, restartSingleplayer, hiddenRobotBlocker, hiddenRobots, pickedRobot, playHiddenRobot, readDriverDisplay, readFuel, readMode, readPhase, robotInfo } from './game';
import { Operator, type OperatorWho } from './operator';
import { BALLS, SPEEDS, TWEAKS, botSettings, setBotSettings, type BotSkill, clearTweaks, matchModified, matchSpeed, setMatchSpeed, setTweak, tweakStatus, tweaksFor, type BallKey, type TweakKey } from './tweaks';

declare const __BUILD_VERSION__: string;

// Matches FRS's normal look: dark slate panel, yellow accents.
const CSS = `
:host { all: initial;
  --bg: rgba(15,17,23,0.94); --card: #111827; --card-2: #1f2937; --line: #1f2937; --line-2: #334155;
  --text: #e5e7eb; --muted: #94a3b8; --gold: #facc15; --gold-2: #fde047; --gold-ink: #111;
  --ember: #ef4444; --danger: #7f1d1d; --danger-line: #991b1b; }
.box { position: fixed; top: 64px; left: 12px; z-index: 2147483647; width: 300px; background: var(--bg);
  display: flex; flex-direction: column; box-sizing: border-box; max-width: 100vw; max-height: calc(100vh - 76px);
  color: var(--text); font: 12px/1.4 system-ui, -apple-system, sans-serif; border: 1px solid var(--line-2); border-radius: 10px;
  box-shadow: 0 8px 30px rgba(0,0,0,0.5); user-select: none; overflow: hidden; }
.hd { position: relative; touch-action: none; flex: none; display: flex; align-items: center; gap: 6px; padding: 8px 10px; cursor: move;
  border-bottom: 1px solid var(--line); }
.hd b { font-size: 13px; letter-spacing: .4px; color: var(--gold); }
.hd .sp { flex: 1; }
.hd .ver { font-size: 10px; opacity: .8; }
.ic { background: none; border: 0; color: var(--muted); cursor: pointer; font-size: 14px; padding: 0 4px; }
.ic:hover { color: #fff; }
.bd { padding: 9px 10px 11px; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; flex: 1 1 auto; gap: 8px; overflow-y: auto; min-height: 0; overscroll-behavior: contain;
  scrollbar-width: thin; scrollbar-color: var(--line-2) transparent; }
.st { padding: 7px 9px; border-radius: 8px; background: var(--card); border: 1px solid var(--line); min-height: 18px; }
.st.running { border-color: #22c55e; } .st.recording { border-color: var(--ember); } .st.rec-armed { border-color: #f87171; }
.st.armed { border-color: var(--gold); } .st.calibrating { border-color: #06b6d4; }
[hidden] { display: none !important; }
.row { display: flex; gap: 6px; align-items: center; }
select, input, textarea { background: #0b0d12; color: var(--text); border: 1px solid var(--line-2); border-radius: 7px; padding: 4px 6px; font: inherit; }
select:focus, input:focus, textarea:focus { outline: none; border-color: var(--gold); }
select { flex: 1; min-width: 0; }
textarea { width: 100%; box-sizing: border-box; height: 70px; resize: vertical; font-family: ui-monospace, monospace; font-size: 11px; }
input[type='checkbox'] { accent-color: var(--gold); }
button.b { flex: 1; background: var(--card-2); color: var(--text); border: 1px solid var(--line-2); border-radius: 8px; padding: 7px 4px; cursor: pointer;
  font: 700 12px system-ui, sans-serif; letter-spacing: .2px; }
button.b:hover { background: #273244; border-color: #475569; }
button.go { background: var(--gold); color: var(--gold-ink); border-color: var(--gold); flex: 1.45; white-space: nowrap; }
button.go:hover { background: var(--gold-2); border-color: var(--gold-2); }
button.stop { background: var(--danger); border-color: var(--danger-line); color: #fee2e2; }
button.stop:hover { background: #991b1b; }
button.rec { background: #3a1414; border-color: #7f1d1d; color: #fecaca; }
button.rec:hover { background: #4a1a1a; }
button.sync { flex: none; padding: 5px 8px; }
.recres { padding: 7px 9px; border-radius: 8px; background: var(--card); border: 1px solid var(--line); display: grid; gap: 6px; }
canvas { width: 100%; border-radius: 8px; display: block; border: 1px solid var(--line); box-sizing: border-box; }
details summary { cursor: pointer; color: var(--muted); }
details summary:hover { color: var(--gold-2); }
details[open] summary { color: var(--gold); }
details .grid { display: grid; grid-template-columns: 1fr 70px; gap: 4px 8px; margin-top: 6px; align-items: center; }
details input { width: 100%; box-sizing: border-box; }
details input[type='checkbox'] { width: auto; flex: none; margin: 0; }
[data-resize] { align-self: flex-end; flex: none; width: 20px; height: 14px; border: 0; padding: 0;
  background: transparent; color: var(--muted); cursor: nwse-resize; touch-action: none; line-height: 12px; }
.min .bd, .min [data-resize] { display: none; }
.box.min { height: auto !important; }
.muted { color: var(--muted); font-size: 11px; }
details .grid input.changed { border-color: var(--gold); color: var(--gold-2); }
summary .tag { margin-left: 4px; padding: 0 6px; border-radius: 6px; font-size: 10px; font-weight: 700; color: var(--gold-ink); background: var(--gold); }
summary .tag.on { background: #22c55e; color: #052e16; }
summary .tag.bad { background: var(--ember); color: #fff; }
`;

export function mountHud(runner: Runner, recorder: Recorder) {
  document.getElementById('frs-auto-hud')?.remove();
  const host = document.createElement('div');
  host.id = 'frs-auto-hud';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${CSS}</style>
  <div class="box">
    <div class="hd"><b>FRS AUTO</b><span class="muted ver" title="Panel version. The planner website's Send to FRS window shows the newest one.">${__BUILD_VERSION__}</span><span class="muted">${GAME.name}</span><span class="muted" data-phase></span><span class="sp"></span>
      <button class="ic" data-min title="Minimize">–</button><button class="ic" data-close title="Close">×</button></div>
    <div class="bd">
      <div class="st" data-status></div>
      <div class="muted" data-mode></div>
      <div data-driver hidden><strong data-robot></strong><div class="muted" data-team></div></div>
      <div class="row"><select data-routines></select><button class="b sync" data-sync title="Get your latest autos from the planner website">↻ Sync</button><button class="ic" data-rename title="Rename routine">✎</button><button class="ic" data-del title="Delete routine">🗑</button></div>
      <canvas data-map width="560" height="280"></canvas>
      <div class="row">
        <button class="b go" data-arm title="Start automatically when Auto begins">Arm for Auto</button>
        <button class="b" data-run title="Run right now (practice, any phase)">Run now</button>
        <button class="b stop" data-stop>Stop</button>
      </div>
      <details data-rec><summary>Record a drive</summary>
        <div class="muted" style="margin-top:6px">Drive the auto yourself. Your path, stops, and button presses (intake, shoot, climb, …) become a routine you can import into the planner.</div>
        <div class="row" style="margin-top:6px">
          <button class="b rec" data-rec-auto title="Starts when Auto begins, stops when Auto ends">⏺ Record next Auto</button>
          <button class="b rec" data-rec-now title="Start recording right now">⏺ Now</button>
          <button class="b stop" data-rec-stop>⏹ Stop</button>
        </div>
        <div class="recres" data-rec-result style="margin-top:6px; display:none">
          <div data-rec-summary></div>
          <button class="b" data-rec-rename>Rename recording</button>
          <div class="row">
            <button class="b" data-rec-download>Download .json</button>
            <button class="b" data-rec-copy>Copy JSON</button>
          </div>
          <div class="row"><button class="b" data-rec-add>Add to my autos</button></div>
        </div>
      </details>
      <details data-hidden-robots hidden><summary>Hidden robots</summary>
        <div class="muted" style="margin-top:6px">Robots in FRS's code that its menu doesn't offer yet. They're unreleased, so they may change or have bugs. Singleplayer only.</div>
        <div class="row" style="margin-top:6px"><select data-hidden-pick></select><button class="b go" data-hidden-play style="flex:none;padding:6px 12px">Play</button></div>
        <div class="muted" data-hidden-msg>Starts a Singleplayer match with it. Press R to restart as usual; your normal robot comes back when you leave the match.</div>
      </details>
      <details data-tweaks hidden><summary>Robot tweaks <span class="tag" data-tweak-tag hidden></span></summary>
        <div class="muted" style="margin-top:6px">Change your robot's numbers for your own Singleplayer matches. Multiplayer, Ranked and replays always use FRS's numbers.</div>
        <div class="muted" data-tweak-robot style="margin-top:6px;color:var(--text)"></div>
        <div class="grid" data-tweak-fields></div>
        <div data-tweak-move-row style="margin-top:8px" title="How fast you can drive while shooting, as a percent of top speed. Faster than this, FRS's driver assist slows you down and holds fire.">
          <div class="row" style="justify-content:space-between"><label for="frs-tw-moveShot">Shoot on the move</label><span data-tweak-move-val></span></div>
          <input id="frs-tw-moveShot" type="range" min="0" max="100" step="5" data-tweak-move style="width:100%">
        </div>
        <div style="margin-top:8px" title="How well shots taken while driving still go where you aimed. 0% is FRS (the ball carries the robot's motion, minus whatever the robot's aim leads for). 100% flies like a shot taken standing still from the same spot. Runs the match on FRS's TypeScript engine.">
          <div class="row" style="justify-content:space-between"><label for="frs-tw-moveAim">Accuracy on the move</label><span data-tweak-aim-val></span></div>
          <input id="frs-tw-moveAim" type="range" min="0" max="100" step="5" data-tweak-aim style="width:100%">
        </div>
        <div class="muted" style="margin-top:8px">More balls (above 504 on the field is slower)</div>
        <div class="grid" data-tweak-balls></div>
        <label class="row" style="margin-top:8px;justify-content:flex-start" title="Every ball you shoot counts in your alliance's hub 1.5 s after it leaves the shooter, wherever it lands. These matches run on FRS's TypeScript engine instead of its compiled one, so physics can feel slightly different."><input type="checkbox" data-tweak-auto-score> Every shot scores (1.5 s after shooting)</label>
        <div class="row" style="margin-top:6px"><button class="b" data-tweak-reset>Reset to FRS</button></div>
        <div class="muted" data-tweak-msg style="margin-top:6px"></div>
      </details>
      <details data-bots data-rebuilt-only><summary>Bots <span class="tag" data-bots-tag hidden></span></summary>
        <div class="muted" style="margin-top:6px">Computer-driven robots in your Singleplayer matches: partners on your alliance and opponents on the other. They run FRS's own auto for their robot, then go for whichever part of the field has the most balls (the closest, if it's close). Dumpers shoot standing in front of the hub; turrets shoot on the move at 20% speed while sweeping up balls in their zone. When their hub is off, opponents pass balls from the neutral zone into their zone. They don't climb.</div>
        <div class="grid">
          <label for="frs-bots-partners">Partners (0-2)</label><input id="frs-bots-partners" type="number" min="0" max="2" step="1" data-bots-partners>
          <label for="frs-bots-opponents">Opponents (0-3)</label><input id="frs-bots-opponents" type="number" min="0" max="3" step="1" data-bots-opponents>
          <label for="frs-bots-defender" title="MadTown's robot (1323) on the other alliance. It waits in your alliance zone, blocks the bumps and trenches when you try to drive in, raises its shot blocker in front of you when you shoot, and passes balls you pass into your zone back to its own. It reacts about as fast as a person (Skill sets how fast).">Defender (MadTown 1323)</label><input id="frs-bots-defender" type="checkbox" data-bots-defender style="justify-self:start">
          <label for="frs-bots-skill">Skill</label><select id="frs-bots-skill" data-bots-skill><option value="easy">Easy</option><option value="normal">Normal</option><option value="hard">Hard</option></select>
        </div>
        <div class="muted" data-bots-msg style="margin-top:6px"></div>
      </details>
      <details data-speed data-rebuilt-only><summary>Match speed &amp; restart <span class="tag" data-speed-tag hidden></span></summary>
        <div class="muted" style="margin-top:6px">Run your Singleplayer matches faster or in slow motion. The whole match changes speed: robots, balls and the clock.</div>
        <div class="row" style="margin-top:6px"><label for="frs-speed" style="flex:none">Speed</label><select id="frs-speed" data-speed-pick>${SPEEDS.map((v) => `<option value="${v}">${v}×${v === 1 ? ' (normal)' : ''}</option>`).join('')}</select></div>
        <div class="muted" data-speed-msg style="margin-top:6px"></div>
        <label class="row" style="margin-top:8px;justify-content:flex-start" title="When a Singleplayer match ends, start the next one by itself, like pressing R."><input type="checkbox" data-restart-on> Auto restart when a match ends</label>
        <div class="grid"><label for="frs-restart-delay">Restart after (s)</label><input id="frs-restart-delay" type="number" min="1" max="60" step="1" data-restart-delay></div>
        <div class="muted" data-restart-msg style="margin-top:6px"></div>
      </details>
      <details data-operator data-rebuilt-only><summary>Operator (shift countdown) <span class="tag on" data-op-tag hidden>on</span></summary>
        <div class="muted" style="margin-top:6px">Counts down out loud to each hub shift, then says which hub is active. Works in Ranked too.</div>
        <label class="row" style="margin-top:6px;justify-content:flex-start"><input type="checkbox" data-op-on> Count down shifts</label>
        <div class="grid">
          <label for="frs-op-who">Whose shifts</label><select id="frs-op-who" data-op-who>
            <option value="mine">My alliance</option><option value="red">Red</option><option value="blue">Blue</option><option value="all">Every shift</option></select>
          <label for="frs-op-lead">Count from (s)</label><input id="frs-op-lead" type="number" min="1" max="10" step="1" data-op-lead>
        </div>
        <div style="margin-top:8px">
          <div class="row" style="justify-content:space-between"><label for="frs-op-vol">Volume</label><span data-op-vol-val></span></div>
          <input id="frs-op-vol" type="range" min="0" max="100" step="5" data-op-vol style="width:100%">
        </div>
        <div class="row" style="margin-top:6px"><button class="b" data-op-test>Test voice</button></div>
        <div class="muted" data-op-status style="margin-top:6px;color:var(--text)"></div>
      </details>
      <details data-load><summary>Load routine</summary>
        <div style="margin-top:6px"><textarea data-json placeholder="Paste a routine from the FRS Auto planner (Copy routine)…"></textarea></div>
        <div class="row" style="margin-top:6px"><button class="b" data-paste>Load</button></div>
      </details>
      <details><summary>Setup &amp; calibration</summary>
        <label class="row" data-rebuilt-only><input style="width:auto" type="checkbox" data-auto-cal>Use current robot’s drive calibration</label>
        <div class="muted" data-cal-source data-rebuilt-only></div>
        <div class="row" style="margin-top:6px"><button class="b go" data-calibrate>Calibrate (needs ~4 m clear ahead)</button></div>
        <div class="muted" style="margin-top:4px">Drive into open space first, like the middle of the neutral zone.</div>
        <div class="grid">
          <span>Top speed (m/s)</span><input data-cal="maxVel" type="number" step="0.1">
          <span>Turn rate (rad/s)</span><input data-cal="maxOmega" type="number" step="0.1">
          <span>Stick deadzone</span><input data-cal="deadzone" type="number" step="0.01">
          <span>Position gain</span><input data-gain="kP" type="number" step="0.1">
          <span>Heading gain</span><input data-gain="kTheta" type="number" step="0.1">
          <span>Robot front axis</span><select data-front>${(GAME.id === 'rebuilt' ? ['-x', '+x', '-z', '+z'] : ['front', 'back', 'left', 'right']).map((o) => `<option>${o}</option>`).join('')}</select>
          <span>Re-arm after each auto</span><input data-rearm type="checkbox">
          ${buttonIds(GAME).map((b) => `<span>${GAME.buttons[b].label} (pad #)</span><input data-btn="${b}" type="number" min="0" max="16">`).join('')}
        </div>
        <div class="muted" style="margin-top:6px">Esc, any key, or a real controller hands control back to you instantly.</div>
      </details>
    </div>
    <button data-resize title="Resize window (drag or use arrow keys)" aria-label="Resize window">◢</button>
  </div>
`;
  document.body.appendChild(host);

  const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  // FRS only publishes its robot roster (drive rates) in Rebuilt
  const hasRoster = GAME.id === 'rebuilt';
  if (!hasRoster) root.querySelectorAll<HTMLElement>('[data-rebuilt-only]').forEach((el) => (el.hidden = true));
  const box = $<HTMLDivElement>('.box');
  const status = $<HTMLDivElement>('[data-status]');
  const phaseEl = $<HTMLSpanElement>('[data-phase]');
  const modeEl = $<HTMLDivElement>('[data-mode]');
  const driverEl = $<HTMLDivElement>('[data-driver]');
  const robotEl = $('[data-robot]');
  const teamEl = $('[data-team]');
  const recResult = $<HTMLDivElement>('[data-rec-result]');
  const recSummary = $<HTMLDivElement>('[data-rec-summary]');
  // whichever of runner / recorder acted last owns the status line
  let owner: 'runner' | 'recorder' = 'runner';
  const sel = $<HTMLSelectElement>('[data-routines]');
  const map = $<HTMLCanvasElement>('[data-map]');
  const ctx = map.getContext('2d')!;

  // keep keystrokes in the HUD from driving the robot / triggering game shortcuts
  // (only while typing in a field; after clicking a button, blur it so R etc. reach the game)
  for (const type of ['keydown', 'keyup', 'keypress'])
    root.addEventListener(type, (e) => {
      const t = e.target as HTMLElement;
      if (t.matches('input, textarea, select')) e.stopPropagation();
    });
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.matches('button')) t.blur();
  });

  const savedSize = store.settings().panelSize;
  if (savedSize) {
    box.style.width = savedSize.width + 'px';
    box.style.height = savedSize.height + 'px';
  }
  function place(left: number, top: number) {
    const rect = box.getBoundingClientRect();
    box.style.left = Math.max(0, Math.min(left, window.innerWidth - rect.width)) + 'px';
    box.style.top = Math.max(0, Math.min(top, window.innerHeight - rect.height)) + 'px';
  }
  const fitWindow = () => {
    const rect = box.getBoundingClientRect();
    place(rect.left, rect.top);
  };
  const panelBounds = new ResizeObserver(() => { if (box.offsetWidth) fitWindow(); });
  panelBounds.observe(box);
  window.addEventListener('resize', fitWindow);

  const hd = $<HTMLDivElement>('.hd');
  const grip = $<HTMLButtonElement>('[data-resize]');
  function resizePanel(width: number, height: number) {
    const { left, top } = box.getBoundingClientRect();
    box.style.width = Math.min(window.innerWidth - left, Math.max(240, width)) + 'px';
    box.style.height = Math.min(window.innerHeight - top, Math.max(100, height)) + 'px';
  }
  function saveSize() {
    const { width, height } = box.getBoundingClientRect();
    store.setSettings({ panelSize: { width, height } });
  }
  const dragControls: HTMLElement[] = [hd, grip];
  for (const control of dragControls) {
    control.addEventListener('pointerdown', (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary || (control === hd && (event.target as HTMLElement).closest('button'))) return;
      const start = box.getBoundingClientRect();
      control.setPointerCapture(event.pointerId);
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== event.pointerId) return;
        const dx = ev.clientX - event.clientX;
        const dy = ev.clientY - event.clientY;
        if (control === grip) resizePanel(start.width + dx, start.height + dy);
        else place(start.left + dx, start.top + dy);
      };
      const end = (ev: PointerEvent) => {
        if (ev.pointerId !== event.pointerId) return;
        control.removeEventListener('pointermove', move);
        control.removeEventListener('lostpointercapture', end);
        if (control === grip && box.style.height) saveSize();
      };
      control.addEventListener('pointermove', move);
      control.addEventListener('lostpointercapture', end);
    });
  }
  grip.addEventListener('keydown', (ev) => {
    const steps: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
    const step = steps[ev.key];
    if (!step) return;
    ev.preventDefault();
    ev.stopPropagation();
    resizePanel(box.offsetWidth + step[0], box.offsetHeight + step[1]);
    saveSize();
  });

  root.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });

  $('[data-min]').addEventListener('click', () => { box.classList.toggle('min'); fitWindow(); });
  $('[data-close]').addEventListener('click', () => {
    runner.stop('Closed.');
    host.style.display = 'none';
  });

  const refreshRoutines = () => {
    const cur = store.selected();
    sel.innerHTML = store.routines().length
      ? store.routines().map((r) => `<option value="${r.id}" ${cur?.id === r.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('')
      : '<option>(no autos yet: click ↻ Sync)</option>';
    cachedPath = null;
  };
  const rename = (routine: Routine | null) => {
    if (!routine) return;
    const name = window.prompt('Auto name', routine.name)?.trim();
    if (!name || name === routine.name) return;
    const updatedAt = Date.now();
    store.rename(routine.id, name, updatedAt);
    if (recorder.result?.id === routine.id) {
      recorder.result = { ...recorder.result, name, updatedAt };
      recorder.saveResult();
      recorder.message = `Renamed recording to "${name}".`;
      recorder.onChange();
    }
    refreshRoutines();
  };
  $('[data-rename]').addEventListener('click', () => rename(store.selected()));
  $('[data-rec-rename]').addEventListener('click', () => rename(recorder.result));
  sel.addEventListener('change', () => {
    store.select(sel.value);
    cachedPath = null;
  });
  $('[data-sync]').addEventListener('click', () => {
    const setMsg = (m: string) => {
      runner.t.message = m;
      runner.onChange();
    };
    setMsg('Syncing with the planner…');
    syncFromPlanner((list) => store.upsertMany(list))
      .then((n) => {
        refreshRoutines();
        setMsg(n ? `Synced ${n} ${GAME.name} auto${n === 1 ? '' : 's'} from the planner.` : `Synced, but the planner has no ${GAME.name} autos yet.`);
      })
      .catch((e: Error) => setMsg(e.message));
  });
  $('[data-del]').addEventListener('click', () => {
    const r = store.selected();
    if (r) {
      store.remove(r.id);
      refreshRoutines();
    }
  });

  const quietRecorder = () => {
    if (recorder.state !== 'idle') recorder.stop();
  };
  const quietRunner = () => {
    if (runner.t.state !== 'idle') runner.stop('Stopped (recording instead).');
  };
  $('[data-arm]').addEventListener('click', () => (quietRecorder(), runner.arm()));
  $('[data-run]').addEventListener('click', () => (quietRecorder(), runner.runNow()));
  $('[data-rec-auto]').addEventListener('click', () => (quietRunner(), recorder.armForAuto()));
  $('[data-rec-now]').addEventListener('click', () => (quietRunner(), recorder.startNow()));
  $('[data-rec-stop]').addEventListener('click', () => recorder.stop());
  const recFileName = (r: Routine) => (r.name.replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'recorded-auto') + '.json';
  $('[data-rec-download]').addEventListener('click', () => {
    const r = recorder.result;
    if (!r) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }));
    a.download = recFileName(r);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $('[data-rec-copy]').addEventListener('click', async () => {
    const r = recorder.result;
    if (!r) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(r));
      recorder.message = 'Copied. In the planner: Import → paste.';
    } catch {
      recorder.message = "Couldn't copy here. Use Download .json instead.";
    }
    recorder.onChange();
  });
  $('[data-rec-add]').addEventListener('click', () => {
    const r = recorder.result;
    if (!r) return;
    store.upsert(r);
    refreshRoutines();
    recorder.message = `Added "${r.name}" to your autos. Arm it to replay.`;
    recorder.onChange();
  });
  $('[data-stop]').addEventListener('click', () => (quietRecorder(), runner.stop()));
  $('[data-calibrate]').addEventListener('click', () => void runner.calibrate());
  $('[data-paste]').addEventListener('click', () => {
    const ta = $<HTMLTextAreaElement>('[data-json]');
    try {
      loadRoutines(ta.value);
      ta.value = '';
      refreshRoutines();
      runner.t.message = 'Routine loaded.';
      ($('[data-load]') as HTMLDetailsElement).open = false;
    } catch (e) {
      runner.t.message = 'Could not load: ' + (e as Error).message;
    }
    render();
  });

  // settings inputs
  const s0 = store.settings();
  const autoCal = $<HTMLInputElement>('[data-auto-cal]');
  const calSource = $('[data-cal-source]');
  const measureButton = $<HTMLButtonElement>('[data-calibrate]');
  autoCal.checked = s0.autoCalibrate;
  const autoOn = () => hasRoster && autoCal.checked;
  autoCal.addEventListener('change', () => {
    if (runner.t.state === 'calibrating') runner.stop();
    store.setSettings({ autoCalibrate: autoCal.checked });
    render();
  });
  const calInputs = root.querySelectorAll<HTMLInputElement>('[data-cal]');
  calInputs.forEach((inp) => {
    const k = inp.dataset.cal as keyof typeof s0.cal;
    inp.value = String(s0.cal[k]);
    inp.addEventListener('change', () => {
      const v = parseFloat(inp.value);
      if (Number.isFinite(v) && v > 0) store.setSettings({ cal: { ...store.settings().cal, [k]: v } });
    });
  });
  root.querySelectorAll<HTMLInputElement>('[data-gain]').forEach((inp) => {
    const k = inp.dataset.gain as 'kP' | 'kTheta';
    inp.value = String(s0[k]);
    inp.addEventListener('change', () => {
      const v = parseFloat(inp.value);
      if (Number.isFinite(v) && v >= 0) store.setSettings({ [k]: v });
    });
  });
  root.querySelectorAll<HTMLInputElement>('[data-btn]').forEach((inp) => {
    const k = inp.dataset.btn as keyof typeof s0.buttonMap;
    inp.value = String(s0.buttonMap[k]);
    inp.addEventListener('change', () => {
      const v = parseInt(inp.value, 10);
      if (v >= 0 && v <= 16) store.setSettings({ buttonMap: { ...store.settings().buttonMap, [k]: v } });
    });
  });
  const front = $<HTMLSelectElement>('[data-front]');
  front.value = s0.front;
  front.addEventListener('change', () => store.setSettings({ front: front.value as never }));
  const rearm = $<HTMLInputElement>('[data-rearm]');
  rearm.checked = s0.autoRearm;
  rearm.addEventListener('change', () => store.setSettings({ autoRearm: rearm.checked }));

  // minimap
  let cachedPath: { id: string; alliance: string; path: ReturnType<typeof samplePath> } | null = null;
  const view = fitView(map.width, map.height, 8, GAME);
  function render() {
    const t = runner.t;
    if (owner === 'recorder') {
      status.textContent = recorder.message + (recorder.state === 'recording' ? '  ·  ' + recorder.liveSummary() : '');
      status.className = 'st ' + (recorder.state === 'recording' ? 'recording' : recorder.state === 'armed' ? 'rec-armed' : '');
    } else {
      status.textContent = t.message + (t.state === 'running' ? `  ·  ${t.elapsed.toFixed(1)} s` : '');
      status.className = 'st ' + t.state;
    }
    const res = recorder.result;
    recResult.style.display = res && recorder.state === 'idle' ? '' : 'none';
    if (res) recSummary.textContent = `${res.name} · ${res.waypoints.length} waypoints · ${res.actions.length} actions`;
    const ph = readPhase();
    phaseEl.textContent = ph ? '· ' + ph : '';
    driverEl.hidden = true;
    let rates: { maxVel: number; maxOmega: number } | null = null;
    if (ph) {
      const mode = readMode();
      const label = { singleplayer: 'Singleplayer', multiplayer: 'Multiplayer', ranked: 'Ranked', spectating: 'Spectating', event: 'Event', unknown: 'Unknown mode' }[mode.kind];
      modeEl.textContent = mode.allowed
        ? `${label}${mode.alliance ? ' · ' + mode.alliance : ''}`
        : `${label}: ${mode.reason}`;
      if (mode.kind === 'singleplayer' || mode.kind === 'multiplayer') {
        const { profile, team, driveRates } = readDriverDisplay(mode.kind);
        if (autoOn()) rates = driveRates;
        robotEl.textContent = profile?.robotName ?? (team == null ? 'Looking for your robot…' : 'Your robot');
        teamEl.textContent = [team != null && `Team ${team}`, profile?.name, profile?.region].filter(Boolean).join(' · ');
        driverEl.hidden = false;
      }
      modeEl.style.color = mode.allowed ? '' : '#fca5a5';
    } else modeEl.textContent = '';

    const plannedRobot = autoOn() ? plannerRobot(store.selected()?.robotId) : undefined;
    const liveRates = rates;
    rates ??= plannedRobot ?? null;
    measureButton.disabled = autoOn();
    calSource.textContent = autoOn()
      ? (liveRates ? 'Using the current robot’s speed and turn rate.' : plannedRobot ? `Using planner robot ${plannedRobot.label} until live calibration is available.` : 'Using saved settings until the robot profile is available.')
      : 'Using manual calibration.';
    for (const input of calInputs) {
      const key = input.dataset.cal as keyof typeof s0.cal;
      input.disabled = autoOn() && key !== 'deadzone';
      if (root.activeElement !== input) {
        const value = rates && key !== 'deadzone' ? rates[key] : store.settings().cal[key];
        input.value = String(+value.toFixed(4));
      }
    }

    drawField(ctx, view, GAME);
    let path = t.state === 'running' && t.schedule ? t.schedule.path : null;
    if (!path) {
      const r = store.selected();
      if (r) {
        const al = t.pose ? allianceOfX(GAME, t.pose.x) : 'blue';
        if (!cachedPath || cachedPath.id !== r.id + r.updatedAt || cachedPath.alliance !== al) {
          const drawnFor = r.waypoints.length ? allianceOfX(GAME, r.waypoints[0].x) : 'blue';
          cachedPath = { id: r.id + r.updatedAt, alliance: al, path: samplePath((drawnFor === al ? r : mirrorRoutine(r)).waypoints) };
        }
        path = cachedPath.path;
      }
    }
    // live balls from FRS (Rebuilt)
    const fuel = readFuel();
    if (fuel) drawBalls(ctx, view, fuel.xy, fuel.n, { state: fuel.state });
    if (path) drawPathLine(ctx, view, path, 'rgba(250,204,21,0.8)', 3);
    if (t.trail.length > 1) {
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      t.trail.forEach((p, i) => {
        const { cx, cy } = toCanvas(view, p.x, p.y);
        if (i) ctx.lineTo(cx, cy);
        else ctx.moveTo(cx, cy);
      });
      ctx.stroke();
    }
    if (recorder.state === 'recording' && recorder.samples.length > 1) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      recorder.samples.forEach((p, i) => {
        if (i % 3 && i !== recorder.samples.length - 1) return;
        const { cx, cy } = toCanvas(view, p.x, p.y);
        if (i) ctx.lineTo(cx, cy);
        else ctx.moveTo(cx, cy);
      });
      ctx.stroke();
    }
    if (t.state === 'running' && t.ref) drawRobot(ctx, view, t.ref, { size: GAME.robotSize, stroke: '#facc15', fill: 'rgba(250,204,21,0.1)', alpha: 0.8 });
    if (t.pose) drawRobot(ctx, view, t.pose, { size: GAME.robotSize, stroke: '#22c55e', fill: 'rgba(34,197,94,0.3)' });
  }
  refreshRoutines();
  fitWindow();
  runner.onChange = () => {
    owner = 'runner';
    render();
  };
  recorder.onChange = () => {
    owner = 'recorder';
    render();
  };
  // hidden robots (unreleased robots in FRS's roster)
  const hiddenBox = $<HTMLDetailsElement>('[data-hidden-robots]');
  const hiddenPick = $<HTMLSelectElement>('[data-hidden-pick]');
  const hiddenPlay = $<HTMLButtonElement>('[data-hidden-play]');
  const hiddenMsg = $<HTMLDivElement>('[data-hidden-msg]');
  let hiddenKey = '';
  const updateHidden = () => {
    const list = hiddenRobots();
    const key = list.map((r) => r.number).join(',');
    if (key !== hiddenKey) {
      hiddenKey = key;
      hiddenPick.innerHTML = list.map((r) => `<option value="${r.number}">${escapeHtml(r.label)} · ${escapeHtml(r.name)}</option>`).join('');
    }
    hiddenBox.hidden = list.length === 0;
    if (!list.length) return;
    const why = hiddenRobotBlocker();
    hiddenPlay.disabled = !!why;
    hiddenPlay.title = why ?? 'Start a Singleplayer match with this robot';
  };
  hiddenPlay.addEventListener('click', async () => {
    hiddenPlay.disabled = true;
    const err = await playHiddenRobot(Number(hiddenPick.value));
    hiddenMsg.textContent = err ?? 'Match started. Press R to restart; your normal robot comes back when you leave the match.';
    hiddenMsg.style.color = err ? '#fca5a5' : '';
  });
  let hiddenAt = 0;

  // robot tweaks (Rebuilt, Singleplayer)
  const tweakBox = $<HTMLDetailsElement>('[data-tweaks]');
  const tweakRobot = $<HTMLDivElement>('[data-tweak-robot]');
  const tweakFields = $<HTMLDivElement>('[data-tweak-fields]');
  const tweakReset = $<HTMLButtonElement>('[data-tweak-reset]');
  const tweakMsg = $<HTMLDivElement>('[data-tweak-msg]');
  const tweakTag = $<HTMLSpanElement>('[data-tweak-tag]');
  const tweakAutoScore = $<HTMLInputElement>('[data-tweak-auto-score]');
  const tweakMoveRow = $<HTMLDivElement>('[data-tweak-move-row]');
  const tweakMove = $<HTMLInputElement>('[data-tweak-move]');
  const tweakMoveVal = $<HTMLSpanElement>('[data-tweak-move-val]');
  const tweakAim = $<HTMLInputElement>('[data-tweak-aim]');
  const tweakAimVal = $<HTMLSpanElement>('[data-tweak-aim-val]');
  const showAim = (v: number) => {
    tweakAimVal.textContent = v === 0 ? '0% (FRS)' : `${v}% (slower engine)`;
    tweakAimVal.style.color = v === 0 ? '' : 'var(--gold-2)';
  };
  const showMove = (v: number, base: number | null) => {
    tweakMoveVal.textContent = `${v}%` + (base != null && v !== base ? ` (FRS ${base}%)` : '');
    tweakMoveVal.style.color = base != null && v !== base ? 'var(--gold-2)' : '';
  };
  tweakFields.innerHTML = TWEAKS.map(
    (t) => `<label for="frs-tw-${t.key}">${t.label}</label><input id="frs-tw-${t.key}" type="number" step="${t.step}" min="${t.min}" max="${t.max}" data-tweak="${t.key}">`,
  ).join('');
  const tweakBalls = $<HTMLDivElement>('[data-tweak-balls]');
  tweakBalls.innerHTML = BALLS.map(
    (b) => `<label for="frs-tw-${b.key}" title="${b.hint}">${b.label}</label><input id="frs-tw-${b.key}" type="number" step="1" min="${b.min}" max="${b.max}" data-tweak="${b.key}" title="${b.hint}">`,
  ).join('');
  type FieldKey = TweakKey | BallKey;
  const fieldDef = (k: FieldKey) => (TWEAKS.find((t) => t.key === k) ?? BALLS.find((b) => b.key === k))!;
  const normalOf = (k: FieldKey, picked: { defaults: Record<TweakKey, number> }) =>
    k in picked.defaults ? picked.defaults[k as TweakKey] : BALLS.find((b) => b.key === k)!.normal;
  const tweakInputs = [...tweakBox.querySelectorAll<HTMLInputElement>('input[data-tweak]')];
  let tweakTeam: number | null = null;
  const updateTweaks = () => {
    const picked = GAME.id === 'rebuilt' ? pickedRobot() : null;
    tweakBox.hidden = !picked;
    if (!picked) return;
    tweakTeam = picked.number;
    const mine = tweaksFor(picked.number);
    tweakRobot.textContent = picked.label;
    for (const inp of tweakInputs) {
      const k = inp.dataset.tweak as FieldKey;
      const v = mine[k];
      const normal = normalOf(k, picked);
      const hint = BALLS.find((b) => b.key === k)?.hint;
      inp.placeholder = String(normal);
      inp.title = `FRS: ${normal}` + (hint ? `. ${hint}` : '');
      inp.classList.toggle('changed', v != null);
      if (root.activeElement !== inp) inp.value = v != null ? String(v) : String(normal);
    }
    tweakAutoScore.checked = !!mine.autoScore;
    tweakMoveRow.hidden = picked.moveShot == null;
    if (root.activeElement !== tweakAim) {
      tweakAim.value = String(mine.moveAim ?? 0);
      showAim(mine.moveAim ?? 0);
    }
    tweakMove.disabled = picked.moveShotFixed;
    if (picked.moveShotFixed) {
      tweakMove.value = '100';
      tweakMoveVal.textContent = '100% (no limit on this robot)';
      tweakMoveVal.style.color = '';
      tweakMoveRow.title = "This robot's own driver code never slows you down while shooting: it already shoots on the move at full speed.";
    } else if (picked.moveShot != null && root.activeElement !== tweakMove) {
      const v = mine.moveShot ?? picked.moveShot;
      tweakMove.value = String(v);
      showMove(v, picked.moveShot);
    }
    const changed = Object.keys(mine).length > 0;
    tweakReset.disabled = !changed;
    const st = tweakStatus();
    const mode = readMode();
    let msg: string;
    let tag: [string, string] | null;
    if (st.failed) [msg, tag] = [st.failed, ['error', 'bad']];
    else if (!changed) [msg, tag] = ["These are FRS's numbers for this robot.", null];
    else if (mode.kind !== 'singleplayer') [msg, tag] = ['Not in this match: tweaks only apply in Singleplayer.', ['off here', '']];
    else if (st.applied && st.applied.split(', ').some((x) => x.startsWith(picked.number + ' '))) {
      const names: Record<string, string> = { moveAim: 'accuracy on the move', moveShot: 'shoot on the move', fireRate: 'shooting', capacity: 'hopper', intakeRate: 'intake', maxSpeed: 'top speed', turnRate: 'turn rate' };
      const items = st.applied
        .split(', ')
        .filter((x) => x.startsWith(picked.number + ' '))
        .map((x) => x.slice(String(picked.number).length + 1).replace(/^(\w+) /, (m, k: string) => (names[k] ? names[k] + ' ' : m)));
      [msg, tag] = [`On in this match: ${items.join(', ')}. Changes apply when the match (re)starts: press R.`, ['on', 'on']];
    }
    else [msg, tag] = ['Starts with your next Singleplayer match (or press R to restart this one).', ['press R', '']];
    tweakMsg.textContent = msg;
    tweakMsg.style.color = st.failed ? '#fca5a5' : '';
    tweakTag.hidden = !tag;
    if (tag) {
      tweakTag.textContent = tag[0];
      tweakTag.className = 'tag' + (tag[1] ? ' ' + tag[1] : '');
      tweakTag.title = msg;
    }
  };
  for (const inp of tweakInputs) {
    inp.addEventListener('change', () => {
      if (tweakTeam == null) return;
      const k = inp.dataset.tweak as FieldKey;
      const def = fieldDef(k);
      const picked = pickedRobot();
      const base = picked ? normalOf(k, picked) : undefined;
      const v = BALLS.some((b) => b.key === k) ? Math.round(parseFloat(inp.value)) : parseFloat(inp.value);
      if (!Number.isFinite(v) || v === base) setTweak(tweakTeam, k, null);
      else setTweak(tweakTeam, k, Math.min(def.max, Math.max(def.min, v)));
      updateTweaks();
    });
  }
  tweakAim.addEventListener('input', () => showAim(Number(tweakAim.value)));
  tweakAim.addEventListener('change', () => {
    if (tweakTeam == null) return;
    const v = Number(tweakAim.value);
    setTweak(tweakTeam, 'moveAim', Number.isFinite(v) && v > 0 ? v : null);
    tweakAim.blur();
    updateTweaks();
  });
  tweakMove.addEventListener('input', () => showMove(Number(tweakMove.value), pickedRobot()?.moveShot ?? null));
  tweakMove.addEventListener('change', () => {
    if (tweakTeam == null) return;
    const base = pickedRobot()?.moveShot;
    const v = Number(tweakMove.value);
    setTweak(tweakTeam, 'moveShot', !Number.isFinite(v) || v === base ? null : v);
    tweakMove.blur();
    updateTweaks();
  });
  tweakAutoScore.addEventListener('change', () => {
    if (tweakTeam == null) return;
    setTweak(tweakTeam, 'autoScore', tweakAutoScore.checked ? 1 : null);
    updateTweaks();
  });
  tweakReset.addEventListener('click', () => {
    if (tweakTeam != null) clearTweaks(tweakTeam);
    for (const inp of tweakInputs) inp.blur();
    updateTweaks();
  });

  // operator: spoken shift countdown (Rebuilt)
  const operator = new Operator();
  const opOn = $<HTMLInputElement>('[data-op-on]');
  const opWho = $<HTMLSelectElement>('[data-op-who]');
  const opLead = $<HTMLInputElement>('[data-op-lead]');
  const opVol = $<HTMLInputElement>('[data-op-vol]');
  const opVolVal = $<HTMLSpanElement>('[data-op-vol-val]');
  const opStatus = $<HTMLDivElement>('[data-op-status]');
  const opTag = $<HTMLSpanElement>('[data-op-tag]');
  const setOp = (patch: Partial<ReturnType<typeof operator.settings>>) =>
    store.setSettings({ operator: { ...operator.settings(), ...patch } });
  {
    const o = operator.settings();
    opOn.checked = o.on;
    opWho.value = o.who;
    opLead.value = String(o.lead);
    opVol.value = String(o.volume);
    opVolVal.textContent = o.volume + '%';
    opTag.hidden = !o.on;
  }
  opOn.addEventListener('change', () => {
    setOp({ on: opOn.checked });
    opTag.hidden = !opOn.checked;
  });
  opWho.addEventListener('change', () => setOp({ who: opWho.value as OperatorWho }));
  opLead.addEventListener('change', () => {
    const v = Math.round(parseFloat(opLead.value));
    const lead = Number.isFinite(v) ? Math.min(10, Math.max(1, v)) : operator.settings().lead;
    opLead.value = String(lead);
    setOp({ lead });
  });
  opVol.addEventListener('input', () => (opVolVal.textContent = opVol.value + '%'));
  opVol.addEventListener('change', () => {
    setOp({ volume: Number(opVol.value) });
    opVol.blur();
  });
  $('[data-op-test]').addEventListener('click', () => operator.test());

  // bots (Rebuilt, Singleplayer)
  const botsPartners = $<HTMLInputElement>('[data-bots-partners]');
  const botsOpponents = $<HTMLInputElement>('[data-bots-opponents]');
  const botsSkill = $<HTMLSelectElement>('[data-bots-skill]');
  const botsDefender = $<HTMLInputElement>('[data-bots-defender]');
  const botsMsg = $<HTMLDivElement>('[data-bots-msg]');
  const botsTag = $<HTMLSpanElement>('[data-bots-tag]');
  {
    const b = botSettings();
    botsPartners.value = String(b.partners);
    botsOpponents.value = String(b.opponents);
    botsSkill.value = b.skill;
    botsDefender.checked = b.defender;
  }
  const saveBots = () => {
    setBotSettings({ partners: Number(botsPartners.value), opponents: Number(botsOpponents.value), skill: botsSkill.value as BotSkill, defender: botsDefender.checked });
    const b = botSettings();
    botsPartners.value = String(b.partners);
    botsOpponents.value = String(b.opponents);
    updateBots();
  };
  for (const el of [botsPartners, botsOpponents, botsSkill, botsDefender]) el.addEventListener('change', saveBots);
  const updateBots = () => {
    const b = botSettings();
    const n = b.partners + b.opponents + (b.defender ? 1 : 0);
    const mode = readMode();
    const st = tweakStatus();
    const on = n > 0 && st.applied.includes(' bots ');
    botsTag.hidden = n === 0;
    botsTag.textContent = `${b.partners + 1} vs ${b.opponents + (b.defender ? 1 : 0)}`;
    botsTag.className = 'tag' + (on && mode.kind === 'singleplayer' ? ' on' : '');
    botsMsg.textContent =
      n === 0
        ? 'No bots.'
        : mode.kind !== 'singleplayer'
          ? 'Not in this match: bots only join Singleplayer matches.'
          : on
            ? 'Bots are in this match. Changes apply when the match (re)starts: press R. Bot matches are not posted to FRS\'s leaderboard.'
            : 'Bots join your next Singleplayer match (or press R to restart this one). Bot matches are not posted to FRS\'s leaderboard.';
  };

  // match speed (Rebuilt, Singleplayer)
  const speedPick = $<HTMLSelectElement>('[data-speed-pick]');
  const speedMsg = $<HTMLDivElement>('[data-speed-msg]');
  const speedTag = $<HTMLSpanElement>('[data-speed-tag]');
  speedPick.value = String(matchSpeed());
  speedPick.addEventListener('change', () => {
    setMatchSpeed(Number(speedPick.value));
    speedPick.blur();
    updateSpeed();
  });
  const updateSpeed = () => {
    const v = matchSpeed();
    const mode = readMode();
    const st = tweakStatus();
    let msg: string;
    if (v === 1) msg = 'Normal speed.';
    else if (mode.kind !== 'singleplayer') msg = `Not in this match: ${v}× only applies in Singleplayer.`;
    else if (!st.live) msg = `${v}× starts with your next Singleplayer match (or press R to restart this one).`;
    else msg = `${v}× in Singleplayer. Changes apply right away.`;
    if (v !== 1 || matchModified()) msg += ' Sped-up and tweaked matches are not posted to FRS\'s leaderboard or counted on your account.';
    speedMsg.textContent = msg;
    speedTag.hidden = v === 1;
    speedTag.textContent = v + '×';
    speedTag.className = 'tag' + (v !== 1 && mode.kind === 'singleplayer' && st.live ? ' on' : '');
  };

  // auto restart (Rebuilt, Singleplayer)
  const restartOn = $<HTMLInputElement>('[data-restart-on]');
  const restartDelay = $<HTMLInputElement>('[data-restart-delay]');
  const restartMsg = $<HTMLDivElement>('[data-restart-msg]');
  const restartCfg = () => ({ on: false, delay: 5, ...(store.settings().autoRestart ?? {}) });
  restartOn.checked = restartCfg().on;
  restartDelay.value = String(restartCfg().delay);
  restartOn.addEventListener('change', () => store.setSettings({ autoRestart: { ...restartCfg(), on: restartOn.checked } }));
  restartDelay.addEventListener('change', () => {
    const v = Math.round(parseFloat(restartDelay.value));
    const delay = Number.isFinite(v) ? Math.min(60, Math.max(1, v)) : restartCfg().delay;
    restartDelay.value = String(delay);
    store.setSettings({ autoRestart: { ...restartCfg(), delay } });
  });
  // the match that ended, and when (page time) it should restart
  let ended: { id: number | null; at: number } | null = null;
  let restarts = 0;
  const tickRestart = () => {
    const cfg = restartCfg();
    const phase = readShifts()?.phase ?? null;
    const id = matchId();
    if (phase !== 'done' || (ended && ended.id !== id)) ended = null;
    if (!cfg.on) {
      restartMsg.textContent = '';
      ended = null;
      return;
    }
    if (readMode().kind !== 'singleplayer') {
      restartMsg.textContent = 'Only restarts Singleplayer matches.';
      return;
    }
    if (phase !== 'done') {
      restartMsg.textContent = restarts ? `Restarted ${restarts} match${restarts === 1 ? '' : 'es'} so far.` : 'Restarts each match when it ends.';
      return;
    }
    ended ??= { id, at: performance.now() + cfg.delay * 1000 };
    const left = Math.ceil((ended.at - performance.now()) / 1000);
    if (left > 0) {
      restartMsg.textContent = `Match over: restarting in ${left} s.`;
      return;
    }
    if (restartSingleplayer()) {
      restarts++;
      ended = null;
    } else restartMsg.textContent = "Couldn't restart this match: press R.";
  };

  const iv = setInterval(() => {
    if (hasRoster) {
      try {
        tickRestart();
      } catch {
        /* ignore */
      }
      try {
        operator.tick();
        opStatus.textContent = operator.status.line;
      } catch {
        /* ignore */
      }
    }
    if (performance.now() - hiddenAt > 1000) {
      hiddenAt = performance.now();
      try {
        updateHidden();
      } catch {
        /* ignore */
      }
      try {
        updateTweaks();
      } catch {
        /* ignore */
      }
      try {
        if (hasRoster) updateSpeed();
        if (hasRoster) updateBots();
      } catch {
        /* ignore */
      }
    }
    try {
      render();
    } catch {
      /* ignore */
    }
  }, 100);
  render();
  return {
    show() {
      host.style.display = '';
      fitWindow();
      refreshRoutines();
    },
    refresh: refreshRoutines,
    destroy() {
      panelBounds.disconnect();
      window.removeEventListener('resize', fitWindow);
      clearInterval(iv);
      window.speechSynthesis?.cancel();
      host.remove();
    },
  };
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Accepts a single routine or an array of routines (JSON text or already-parsed). */
export function loadRoutines(input: string | unknown) {
  const text = typeof input === 'string' ? input.trim() : JSON.stringify(input);
  if (!text) throw new Error('Nothing pasted.');
  const data = JSON.parse(text);
  const list: unknown[] = Array.isArray(data) ? data : [data];
  let last: Routine | null = null;
  let other = 0;
  for (const item of list) {
    const r = parseRoutine(JSON.stringify(item));
    store.upsert(r);
    if (gameOf(r).id === GAME.id) last = r;
    else other++;
  }
  if (last) store.select(last.id);
  else if (other) throw new Error(`That routine is for a different game, not ${GAME.name}.`);
}
