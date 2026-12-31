import { describe, expect, it } from 'vitest';
import { createEnemy } from './entities';

describe('enemy variants', () => {
  it('occasionally creates a fast-running gnome', () => {
    const sprinter = createEnemy('gnome', 0, 0, () => 0.1);
    const regular = createEnemy('gnome', 0, 0, () => 0.9);

    expect(sprinter.sprinting).toBe(true);
    expect(sprinter.speed).toBeGreaterThan(regular.speed);
    expect(regular.sprinting).toBe(false);
  });
});
