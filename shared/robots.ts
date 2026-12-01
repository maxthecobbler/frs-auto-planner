// FRSim Rebuilt v50 selectable roster. Turn rates include the game's 0.45 stick multiplier.
// maxVel and maxOmega are FRS's own numbers (measured top speed and turn rate match them).
// maxAccel was measured in FRS (Nov 30 2026, full stick from a standstill): every robot gets up to
// speed at about 6-8 m/s², well below the 8-12 its roster lists.
interface PlannerRobot {
  id: number;
  label: string;
  team: string;
  region: string;
  maxVel: number;
  maxOmega: number;
  maxAccel: number;
  /** FRS v50 roster: hopper size, intake mouth half-width (m), intake and fire rates (balls/s) */
  capacity: number;
  intakeHalf: number;
  intakeRate: number;
  fireRate: number;
  /**
   * How far the intake side sticks out past the bumper once the hopper slides out (m), and
   * when it slides out: at the start of the match, the first time the intake runs, or never.
   * Measured in FRS v50 from each robot's 3D model.
   */
  expand: number;
  expandOn: ExpandOn;
}

export type ExpandOn = 'start' | 'intake' | 'none';

export type { PlannerRobot };

export const PLANNER_ROBOTS: PlannerRobot[] = [
  { id: 118, label: "118 · Artemis", team: "Robonauts", region: "League City, Texas", maxVel: 4.4, maxOmega: 4.725, maxAccel: 6.2, capacity: 46, intakeHalf: 0.298, intakeRate: 24, fireRate: 11, expand: 0.266, expandOn: "start" },
  { id: 254, label: "254 · Overload", team: "The Cheesy Poofs", region: "San Jose, California", maxVel: 4.4, maxOmega: 4.95, maxAccel: 6.1, capacity: 72, intakeHalf: 0.347, intakeRate: 40, fireRate: 26, expand: 0.23, expandOn: "start" },
  { id: 25401, label: "254 · Overload, no net", team: "The Cheesy Poofs", region: "San Jose, California", maxVel: 4.4, maxOmega: 4.95, maxAccel: 6.2, capacity: 50, intakeHalf: 0.347, intakeRate: 40, fireRate: 26, expand: 0.23, expandOn: "start" },
  { id: 971, label: "971 · Mixtape", team: "Spartan Robotics", region: "Mountain View, California", maxVel: 4.4, maxOmega: 4.725, maxAccel: 6.4, capacity: 55, intakeHalf: 0.35, intakeRate: 35, fireRate: 12, expand: 0.246, expandOn: "start" },
  { id: 1114, label: "1114 · Simbot Tim", team: "Simbotics", region: "St. Catharines, Ontario", maxVel: 4.02, maxOmega: 4.491, maxAccel: 6.3, capacity: 80, intakeHalf: 0.33, intakeRate: 40, fireRate: 20, expand: 0.216, expandOn: "start" },
  { id: 1323, label: "1323 · ETR 22", team: "MadTown Robotics", region: "Madera, California", maxVel: 4.9, maxOmega: 4.725, maxAccel: 7.0, capacity: 80, intakeHalf: 0.356, intakeRate: 55, fireRate: 12, expand: 0.232, expandOn: "start" },
  { id: 1360, label: "1360 · Andromeda", team: "Orbit Robotics", region: "Oakville, Ontario", maxVel: 4.95, maxOmega: 4.725, maxAccel: 7.2, capacity: 38, intakeHalf: 0.31, intakeRate: 30, fireRate: 7, expand: 0.252, expandOn: "start" },
  { id: 1678, label: "1678 · Limestone", team: "Citrus Circuits", region: "Davis, California", maxVel: 4.4, maxOmega: 5.1075, maxAccel: 6.3, capacity: 77, intakeHalf: 0.33, intakeRate: 35, fireRate: 24, expand: 0.257, expandOn: "start" },
  { id: 1690, label: "1690 · KEPLER", team: "Orbit", region: "Binyamina, Israel", maxVel: 4.4, maxOmega: 4.95, maxAccel: 6.3, capacity: 47, intakeHalf: 0.33, intakeRate: 40, fireRate: 13, expand: 0.219, expandOn: "start" },
  { id: 1706, label: "1706 · Mirage", team: "Ratchet Rockers", region: "Wentzville, Missouri", maxVel: 4.5, maxOmega: 4.725, maxAccel: 6.6, capacity: 55, intakeHalf: 0.32, intakeRate: 35, fireRate: 13, expand: 0.256, expandOn: "start" },
  { id: 1833, label: "1833 · Clover", team: "Team BEAN", region: "Cumming, Georgia", maxVel: 4.39, maxOmega: 4.239, maxAccel: 6.5, capacity: 56, intakeHalf: 0.318, intakeRate: 30, fireRate: 18, expand: 0.227, expandOn: "start" },
  { id: 2056, label: "2056 · Desperate Measures", team: "OP Robotics", region: "Stoney Creek, Ontario", maxVel: 4.5, maxOmega: 4.95, maxAccel: 6.3, capacity: 62, intakeHalf: 0.33, intakeRate: 40, fireRate: 11, expand: 0.202, expandOn: "start" },
  { id: 2481, label: "2481 · Clyde", team: "Roboteers", region: "Tremont, Illinois", maxVel: 4.3, maxOmega: 4.725, maxAccel: 5.8, capacity: 103, intakeHalf: 0.4, intakeRate: 40, fireRate: 20, expand: 0.522, expandOn: "start" },
  { id: 2910, label: "2910 · Re•Blitz", team: "Jack in the Bot v2", region: "Mill Creek, Washington", maxVel: 5.1, maxOmega: 5.04, maxAccel: 6.2, capacity: 47, intakeHalf: 0.3, intakeRate: 50, fireRate: 32, expand: 0.245, expandOn: "start" },
  { id: 4414, label: "4414 · RIPCURRENT", team: "HighTide", region: "Ventura, California", maxVel: 4.3, maxOmega: 4.725, maxAccel: 5.8, capacity: 115, intakeHalf: 0.445, intakeRate: 50, fireRate: 14, expand: 0.205, expandOn: "start" },
  { id: 4946, label: "4946 · MOTO MOTO", team: "The Alpha Dogs", region: "Bolton, Ontario", maxVel: 4.39, maxOmega: 4.725, maxAccel: 7.0, capacity: 100, intakeHalf: 0.32, intakeRate: 30, fireRate: 15, expand: 0.253, expandOn: "start" },
  { id: 5000, label: "5000 · Icarus 2.0", team: "Hammerheads", region: "Hingham, Massachusetts", maxVel: 4.5, maxOmega: 4.725, maxAccel: 6.3, capacity: 60, intakeHalf: 0.29, intakeRate: 30, fireRate: 8.6, expand: 0, expandOn: "none" },
  { id: 5460, label: "5460 · HELIOS", team: "Strike Zone", region: "Lapeer, Michigan", maxVel: 4.4, maxOmega: 4.95, maxAccel: 6.6, capacity: 69, intakeHalf: 0.271, intakeRate: 45, fireRate: 29, expand: 0.29, expandOn: "start" },
  { id: 6329, label: "6329 · Roman II", team: "The Bucks' Wrath", region: "Bucksport, Maine", maxVel: 4.3, maxOmega: 4.05, maxAccel: 6.6, capacity: 70, intakeHalf: 0.311, intakeRate: 40, fireRate: 23, expand: 0.248, expandOn: "intake" },
  { id: 7558, label: "7558 · Vanguard", team: "ALT-F4", region: "Toronto, Ontario", maxVel: 4.5, maxOmega: 4.86, maxAccel: 6.7, capacity: 59, intakeHalf: 0.33, intakeRate: 40, fireRate: 22, expand: 0.204, expandOn: "start" },
  { id: 7769, label: "7769 · CHUNK", team: "The CREW", region: "Royal Oak, Michigan", maxVel: 4.39, maxOmega: 4.725, maxAccel: 6.3, capacity: 70, intakeHalf: 0.31, intakeRate: 40, fireRate: 16, expand: 0.216, expandOn: "start" },
  { id: 9496, label: "9496 · Matterhorn", team: "LYNK", region: "Spindale, North Carolina", maxVel: 4.39, maxOmega: 4.239, maxAccel: 6.4, capacity: 70, intakeHalf: 0.278, intakeRate: 30, fireRate: 20, expand: 0.292, expandOn: "start" },
  { id: 9785, label: "9785 · Lickitung", team: "Alectrona", region: "Aurora, Ontario", maxVel: 4.9, maxOmega: 4.725, maxAccel: 8.2, capacity: 60, intakeHalf: 0.31, intakeRate: 40, fireRate: 18, expand: 0.267, expandOn: "intake" },
  { id: 60026, label: "9999 · Competitive Concept", team: "West Coast Products", region: "Simi Valley, California", maxVel: 4.4, maxOmega: 4.725, maxAccel: 8.1, capacity: 35, intakeHalf: 0.26, intakeRate: 18, fireRate: 10, expand: 0.236, expandOn: "start" },
];

export interface BallStats {
  /** hopper size */
  capacity: number;
  /** intake mouth half-width, m */
  intakeHalf: number;
  /** balls/s the intake can swallow */
  intakeRate: number;
  /** balls/s the shooter fires */
  fireRate: number;
  /** how far the intake side sticks out past the bumper once the hopper slides out, m */
  expand: number;
  /** when the hopper slides out */
  expandOn: ExpandOn;
}

/** the numbers people can change in the planner (saved per robot) */
export type BallStatKey = 'capacity' | 'intakeRate' | 'fireRate' | 'expand';
export const BALL_STAT_KEYS: BallStatKey[] = ['fireRate', 'capacity', 'intakeRate', 'expand'];

/** FRS: the slide takes about 0.3 s, starting 0.1–0.4 s after the trigger */
export const EXPAND_TIME = 0.4;

/** used when an auto has no robot picked: middle-of-the-roster numbers */
export const DEFAULT_BALL_STATS: BallStats = { capacity: 60, intakeHalf: 0.32, intakeRate: 40, fireRate: 16, expand: 0, expandOn: 'start' };

/** A robot's ball numbers from FRS's roster, with the user's own settings on top. */
export function ballStats(id?: number, overrides?: Partial<BallStats>): BallStats {
  const r = plannerRobot(id);
  const base: BallStats = r
    ? { capacity: r.capacity, intakeHalf: r.intakeHalf, intakeRate: r.intakeRate, fireRate: r.fireRate, expand: r.expand, expandOn: r.expandOn }
    : DEFAULT_BALL_STATS;
  const out = { ...base };
  for (const k of BALL_STAT_KEYS) {
    const v = overrides?.[k];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    if (k === 'expand') out.expand = Math.min(1.5, Math.max(0, v));
    else if (v > 0) out[k] = k === 'capacity' ? Math.round(v) : v;
  }
  // a robot that never expanded on its own still slides out at the start once given a distance
  if (out.expand > 0 && out.expandOn === 'none') out.expandOn = 'start';
  return out;
}

/** maxAccel each robot had before it was measured; autos still using it get the measured one */
export const OLD_ROBOT_ACCEL: Record<number, number> = { 118: 9, 254: 10, 971: 9, 1114: 8, 1323: 11, 1360: 9.5, 1678: 9.5, 1690: 10, 1706: 9, 1833: 9.5, 2056: 10, 2481: 12, 2910: 10, 4414: 12, 4946: 11, 5000: 10, 5460: 9.5, 6329: 8, 7558: 9, 7769: 9, 9496: 9.5, 9785: 11, 25401: 10, 60026: 10 };

export const plannerRobot = (id?: number) => PLANNER_ROBOTS.find(robot => robot.id === id);

/**
 * How far the hopper is out at time `t` (m past the bumper). `firstIntake` is when the auto first
 * runs the intake (for robots whose hopper slides out then). FRS: it starts moving about 0.1 s
 * after the trigger and is fully out 0.3 s later.
 */
export function expansionAt(stats: BallStats, t: number, firstIntake: number | null): number {
  if (stats.expand <= 0) return 0;
  const t0 = stats.expandOn === 'start' ? 0 : stats.expandOn === 'intake' ? firstIntake : null;
  if (t0 === null) return 0;
  return stats.expand * Math.min(1, Math.max(0, (t - t0 - 0.1) / 0.3));
}
