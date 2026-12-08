// Operator: calls out Rebuilt's hub shifts out loud, like a drive coach.
// "5, 4, 3, 2, 1, hub active." Reads FRS's match view only; it never touches the match.
import { readMode, readShifts } from './game';
import { store } from './storage';

export type OperatorWho = 'mine' | 'red' | 'blue' | 'all';
export interface OperatorSettings {
  on: boolean;
  /** whose hub shifts to count down */
  who: OperatorWho;
  /** start counting this many seconds before the shift */
  lead: number;
  /** 0..100 */
  volume: number;
}
export const DEFAULT_OPERATOR: OperatorSettings = { on: false, who: 'mine', lead: 5, volume: 80 };

type Alliance = 'red' | 'blue';
const NEXT: Record<string, string> = { transition: 'shift1', shift1: 'shift2', shift2: 'shift3', shift3: 'shift4', shift4: 'endgame' };

/** Is this alliance's hub scoring during this phase? null = not a hub phase. */
export function hubActive(phase: string, al: Alliance, firstInactive: Alliance | null): boolean | null {
  if (phase === 'transition' || phase === 'endgame') return true;
  const n = /^shift([1-4])$/.exec(phase)?.[1];
  if (!n) return null;
  if (!firstInactive) return true; // no shifts this match: both hubs stay on
  const quiet = +n % 2 === 1 ? firstInactive : firstInactive === 'red' ? 'blue' : 'red';
  return al !== quiet;
}

const name = (a: Alliance) => (a === 'red' ? 'Red' : 'Blue');

/** Words for the moment `phase` starts, from the point of view of `who`. */
export function callout(phase: string, who: Alliance | 'all', mine: Alliance | null, fi: Alliance | null): string {
  if (phase === 'endgame') return who === 'all' ? 'End game. Both hubs active' : 'End game. Hub active';
  if (who !== 'all') {
    const on = hubActive(phase, who, fi);
    const whose = who === mine ? 'Hub' : name(who) + ' hub';
    return `${whose} ${on ? 'active' : 'inactive'}`;
  }
  const red = hubActive(phase, 'red', fi);
  const blue = hubActive(phase, 'blue', fi);
  if (red && blue) return 'Both hubs active';
  return `${red ? 'Red' : 'Blue'} hub active`;
}

export interface OperatorStatus {
  /** what the panel shows, e.g. "Hub inactive in 12 s" */
  line: string;
}

export class Operator {
  private key = ''; // which phase we're counting in
  private said = new Set<number>();
  private lastPhase = '';
  status: OperatorStatus = { line: '' };

  settings(): OperatorSettings {
    return { ...DEFAULT_OPERATOR, ...(store.settings().operator ?? {}) };
  }

  /** Which alliance we follow, or null if "my alliance" isn't known yet. */
  private follow(s: OperatorSettings): Alliance | 'all' | null {
    if (s.who !== 'mine') return s.who;
    return readMode().alliance;
  }

  say(text: string, volume = this.settings().volume) {
    const synth = window.speechSynthesis;
    if (!synth || volume <= 0) return;
    synth.cancel(); // never let callouts queue up behind each other
    const u = new SpeechSynthesisUtterance(text);
    u.volume = Math.max(0, Math.min(1, volume / 100));
    u.rate = 1.25;
    synth.speak(u);
  }

  test() {
    const s = this.settings();
    const who = this.follow(s) ?? 'blue';
    const lead = Math.min(3, s.lead);
    let n = lead;
    const step = () => {
      if (n > 0) this.say(String(n--));
      else return this.say(callout('shift1', who, readMode().alliance, 'red'));
      setTimeout(step, 1000);
    };
    step();
  }

  /** Call often (every ~100 ms). */
  tick() {
    const s = this.settings();
    const v = s.on ? readShifts() : null;
    const mode = v ? readMode() : null;
    // Ranked too: it only reads the scoreboard and talks (FRS used to have this itself)
    if (!v || !mode || !(mode.allowed || mode.kind === 'ranked')) {
      this.status = { line: !s.on ? '' : v ? 'Off in this match.' : 'Waiting for a match…' };
      this.lastPhase = v?.phase ?? '';
      return;
    }
    const who = this.follow(s);
    const mine = mode.alliance;
    const fi = v.firstInactive;
    const phase = v.phase;

    // the shift just happened: say what changed
    if (phase !== this.lastPhase && NEXT[this.lastPhase] === phase && this.key === this.lastPhase && who) this.say(callout(phase, who, mine, fi));
    if (phase !== this.lastPhase) {
      this.said.clear();
      this.key = '';
    }
    this.lastPhase = phase;

    if (!who) {
      this.status = { line: "Waiting to see which alliance you're on…" };
      return;
    }
    // find the next shift that matters to `who`, and how far away it is
    if (phase === 'countdown' || phase === 'auto' || phase === 'gap') {
      this.status = { line: 'Shifts start after Auto.' };
      return;
    }
    let t = v.clock;
    let p = phase;
    let target: string | null = null;
    while (NEXT[p]) {
      const next = NEXT[p];
      if (who === 'all' || next === 'endgame' || hubActive(p, who, fi) !== hubActive(next, who, fi)) {
        target = next;
        break;
      }
      // nothing changes for `who` at this shift: look one further (every shift is 25 s)
      p = next;
      t += 25;
    }
    if (!target) {
      this.status = { line: phase === 'endgame' ? 'End game: both hubs active.' : '' };
      return;
    }
    const secs = Math.max(0, t);
    this.status = { line: `${callout(target, who, mine, fi)} in ${Math.ceil(secs)} s` };

    // count down only inside the phase that ends at the shift
    if (p !== phase) return;
    this.key = phase;
    const n = Math.ceil(secs);
    if (n >= 1 && n <= s.lead && !this.said.has(n)) {
      // joining partway through: don't read out a whole backlog
      for (let k = n; k <= s.lead; k++) this.said.add(k);
      this.say(String(n), s.volume);
    }
  }
}
