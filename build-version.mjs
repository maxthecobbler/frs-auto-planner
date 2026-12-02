import { execSync } from 'node:child_process';

/**
 * The build number shown in the in-game panel and on the planner's Send to FRS window: the number
 * of commits on main ("v31"), so a newer build always has a bigger number. Falls back to the
 * build date when git history isn't available.
 */
export function buildVersion() {
  try {
    const n = execSync('git rev-list --count HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    if (/^\d+$/.test(n) && n !== '1') return 'v' + n;
  } catch {
    /* no git */
  }
  return 'v' + new Date().toISOString().slice(0, 10);
}
