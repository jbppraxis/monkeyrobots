import { describe, expect, it } from 'vitest';
import { advancePlayerMotion, newPlayerMotion } from './movement';

describe('player crouching and jumping', () => {
  it('crouches while grounded and jumps when up is pressed', () => {
    const crouched = advancePlayerMotion(newPlayerMotion(), { up: false, down: true }, 0.05);
    expect(crouched.crouching).toBe(true);

    const jumping = advancePlayerMotion(crouched, { up: true, down: false }, 0.05);
    expect(jumping.jumpHeight).toBeGreaterThan(0);
    expect(jumping.crouching).toBe(false);
  });

  it('requires releasing up before starting another jump', () => {
    let motion = advancePlayerMotion(newPlayerMotion(), { up: true, down: false }, 0.05);
    for (let frame = 0; frame < 30; frame += 1) {
      motion = advancePlayerMotion(motion, { up: true, down: false }, 0.05);
    }
    expect(motion.jumpHeight).toBe(0);
    expect(advancePlayerMotion(motion, { up: true, down: false }, 0.05).jumpHeight).toBe(0);

    motion = advancePlayerMotion(motion, { up: false, down: false }, 0.05);
    expect(advancePlayerMotion(motion, { up: true, down: false }, 0.05).jumpHeight).toBeGreaterThan(0);
  });
});
