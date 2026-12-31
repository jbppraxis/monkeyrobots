import { describe, expect, it } from 'vitest';
import { completeSprintGnomeJumpOver, createEnemy, GNOME_CLEARANCE_HEIGHT } from './entities';

describe('enemy variants', () => {
  it('occasionally creates a fast-running gnome', () => {
    const sprinter = createEnemy('gnome', 0, 0, () => 0.1);
    const regular = createEnemy('gnome', 0, 0, () => 0.9);

    expect(sprinter.sprinting).toBe(true);
    expect(sprinter.speed).toBeGreaterThan(regular.speed);
    expect(regular.sprinting).toBe(false);
  });

  it('rewards one sufficiently high jump over each sprinting gnome', () => {
    const sprinter = createEnemy('gnome', 0, 0, () => 0.1);

    expect(completeSprintGnomeJumpOver(sprinter, 40, -5, GNOME_CLEARANCE_HEIGHT)).toBe(true);
    expect(completeSprintGnomeJumpOver(sprinter, -5, 40, GNOME_CLEARANCE_HEIGHT)).toBe(false);
  });

  it('does not reward a low, failed, or non-sprinting jump-over', () => {
    const sprinter = createEnemy('gnome', 0, 0, () => 0.1);
    const regular = createEnemy('gnome', 0, 0, () => 0.9);
    const failed = createEnemy('gnome', 0, 0, () => 0.1);
    failed.jumpOverFailed = true;

    expect(completeSprintGnomeJumpOver(sprinter, 40, -5, GNOME_CLEARANCE_HEIGHT - 1)).toBe(false);
    expect(completeSprintGnomeJumpOver(regular, 40, -5, GNOME_CLEARANCE_HEIGHT)).toBe(false);
    expect(completeSprintGnomeJumpOver(failed, 40, -5, GNOME_CLEARANCE_HEIGHT)).toBe(false);
    expect(completeSprintGnomeJumpOver(sprinter, 40, 35, GNOME_CLEARANCE_HEIGHT)).toBe(false);
  });
});
