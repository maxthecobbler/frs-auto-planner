import { describe, expect, it, vi } from 'vitest';

vi.mock('./game', () => ({ readMode: () => ({ alliance: 'blue' }), readShifts: () => null }));
vi.mock('./storage', () => ({ store: { settings: () => ({}) } }));

const { callout, hubActive } = await import('./operator');

describe('operator', () => {
  it('alternates hubs starting with the first inactive alliance', () => {
    expect(hubActive('transition', 'red', 'red')).toBe(true);
    expect(hubActive('shift1', 'red', 'red')).toBe(false);
    expect(hubActive('shift1', 'blue', 'red')).toBe(true);
    expect(hubActive('shift2', 'red', 'red')).toBe(true);
    expect(hubActive('shift3', 'red', 'red')).toBe(false);
    expect(hubActive('shift4', 'blue', 'red')).toBe(false);
    expect(hubActive('endgame', 'blue', 'red')).toBe(true);
    expect(hubActive('auto', 'blue', 'red')).toBe(null);
  });
  it('words the callouts', () => {
    expect(callout('shift1', 'blue', 'blue', 'red')).toBe('Hub active');
    expect(callout('shift1', 'red', 'blue', 'red')).toBe('Red hub inactive');
    expect(callout('shift2', 'all', 'blue', 'red')).toBe('Red hub active');
    expect(callout('endgame', 'all', 'blue', 'red')).toBe('End game. Both hubs active');
  });
});
