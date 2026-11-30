// FRSim Rebuilt Beta v35 selectable roster. Turn rates include the game's 0.45 stick multiplier.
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
}

export type { PlannerRobot };

export const PLANNER_ROBOTS: PlannerRobot[] = [
  { id: 254, label: "254 · Overload", team: "The Cheesy Poofs", region: "San Jose, California", maxVel: 4.4, maxOmega: 4.95, maxAccel: 10, capacity: 72, intakeHalf: 0.347, intakeRate: 40, fireRate: 26 },
  { id: 971, label: "971 · Mixtape", team: "Spartan Robotics", region: "Mountain View, California", maxVel: 4.4, maxOmega: 4.725, maxAccel: 9, capacity: 55, intakeHalf: 0.35, intakeRate: 35, fireRate: 12 },
  { id: 1114, label: "1114 · Simbot Tim", team: "Simbotics", region: "St. Catharines, Ontario", maxVel: 4.02, maxOmega: 4.491, maxAccel: 8, capacity: 80, intakeHalf: 0.33, intakeRate: 40, fireRate: 20 },
  { id: 1323, label: "1323 · 1323", team: "MadTown Robotics", region: "Madera, California", maxVel: 4.9, maxOmega: 4.725, maxAccel: 11, capacity: 80, intakeHalf: 0.356, intakeRate: 55, fireRate: 12 },
  { id: 1360, label: "1360 · Andromeda", team: "Orbit Robotics", region: "Oakville, Ontario", maxVel: 4.95, maxOmega: 4.725, maxAccel: 9.5, capacity: 38, intakeHalf: 0.31, intakeRate: 30, fireRate: 7 },
  { id: 1678, label: "1678 · Limestone", team: "Citrus Circuits", region: "Davis, California", maxVel: 4.4, maxOmega: 5.1075, maxAccel: 9.5, capacity: 77, intakeHalf: 0.33, intakeRate: 35, fireRate: 24 },
  { id: 1690, label: "1690 · KEPLER", team: "Orbit", region: "Binyamina, Israel", maxVel: 4.4, maxOmega: 4.95, maxAccel: 10, capacity: 47, intakeHalf: 0.33, intakeRate: 40, fireRate: 13 },
  { id: 1706, label: "1706 · Mirage", team: "Ratchet Rockers", region: "Wentzville, Missouri", maxVel: 4.5, maxOmega: 4.725, maxAccel: 9, capacity: 55, intakeHalf: 0.32, intakeRate: 35, fireRate: 13 },
  { id: 1833, label: "1833 · Clover", team: "Team BEAN", region: "Cumming, Georgia", maxVel: 4.39, maxOmega: 4.239, maxAccel: 9.5, capacity: 56, intakeHalf: 0.318, intakeRate: 30, fireRate: 18 },
  { id: 2056, label: "2056 · Desperate Measures", team: "OP Robotics", region: "Stoney Creek, Ontario", maxVel: 4.5, maxOmega: 4.95, maxAccel: 10, capacity: 62, intakeHalf: 0.33, intakeRate: 40, fireRate: 11 },
  { id: 2481, label: "2481 · Clyde", team: "Roboteers", region: "Tremont, Illinois", maxVel: 4.3, maxOmega: 4.725, maxAccel: 12, capacity: 103, intakeHalf: 0.4, intakeRate: 40, fireRate: 20 },
  { id: 2910, label: "2910 · Re•Blitz", team: "Jack in the Bot v2", region: "Mill Creek, Washington", maxVel: 5.1, maxOmega: 5.04, maxAccel: 10, capacity: 47, intakeHalf: 0.3, intakeRate: 50, fireRate: 32 },
  { id: 4414, label: "4414 · RIPCURRENT", team: "HighTide", region: "Ventura, California", maxVel: 4.3, maxOmega: 4.725, maxAccel: 12, capacity: 115, intakeHalf: 0.445, intakeRate: 50, fireRate: 14 },
  { id: 4946, label: "4946 · MOTO MOTO", team: "The Alpha Dogs", region: "Bolton, Ontario", maxVel: 4.39, maxOmega: 4.725, maxAccel: 11, capacity: 100, intakeHalf: 0.32, intakeRate: 30, fireRate: 15 },
  { id: 5000, label: "5000 · Icarus 2.0", team: "Hammerheads", region: "Hingham, Massachusetts", maxVel: 4.5, maxOmega: 4.725, maxAccel: 10, capacity: 60, intakeHalf: 0.29, intakeRate: 30, fireRate: 8.6 },
  { id: 6329, label: "6329 · Roman II", team: "The Bucks' Wrath", region: "Bucksport, Maine", maxVel: 4.3, maxOmega: 4.05, maxAccel: 8, capacity: 70, intakeHalf: 0.311, intakeRate: 40, fireRate: 23 },
  { id: 7558, label: "7558 · Vanguard", team: "ALT-F4", region: "Toronto, Ontario", maxVel: 4.5, maxOmega: 4.86, maxAccel: 9, capacity: 59, intakeHalf: 0.33, intakeRate: 40, fireRate: 22 },
  { id: 7769, label: "7769 · CHUNK", team: "The CREW", region: "Royal Oak, Michigan", maxVel: 4.39, maxOmega: 4.725, maxAccel: 9, capacity: 70, intakeHalf: 0.31, intakeRate: 40, fireRate: 16 },
  { id: 9785, label: "9785 · Lickitung", team: "Alectrona", region: "Aurora, Ontario", maxVel: 4.9, maxOmega: 4.725, maxAccel: 11, capacity: 60, intakeHalf: 0.31, intakeRate: 40, fireRate: 18 },
  { id: 60026, label: "9999 · Competitive Concept", team: "West Coast Products", region: "Simi Valley, California", maxVel: 4.4, maxOmega: 4.725, maxAccel: 10, capacity: 35, intakeHalf: 0.26, intakeRate: 18, fireRate: 10 },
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
}

/** used when an auto has no robot picked: middle-of-the-roster numbers */
export const DEFAULT_BALL_STATS: BallStats = { capacity: 60, intakeHalf: 0.32, intakeRate: 40, fireRate: 16 };

/** A robot's ball numbers from FRS's roster, with the user's own settings on top. */
export function ballStats(id?: number, overrides?: Partial<BallStats>): BallStats {
  const r = plannerRobot(id);
  const base: BallStats = r ? { capacity: r.capacity, intakeHalf: r.intakeHalf, intakeRate: r.intakeRate, fireRate: r.fireRate } : DEFAULT_BALL_STATS;
  const out = { ...base };
  for (const k of ['capacity', 'intakeRate', 'fireRate'] as const) {
    const v = overrides?.[k];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = k === 'capacity' ? Math.round(v) : v;
  }
  return out;
}

export const plannerRobot = (id?: number) => PLANNER_ROBOTS.find(robot => robot.id === id);
