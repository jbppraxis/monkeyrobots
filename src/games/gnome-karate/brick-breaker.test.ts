import { describe, expect, it } from 'vitest';
import {
  BRICK_BREAKER_MAX_PRESSES,
  advanceBrickBreaker,
  brickPower,
  createBrickBreakerState,
  pressBrickBreaker,
} from './brick-breaker';

describe('Brick Breaker bonus rules', () => {
  it('turns press count into power and broken bricks', () => {
    const state = createBrickBreakerState();
    for (let press = 0; press < BRICK_BREAKER_MAX_PRESSES; press++) pressBrickBreaker(state);
    expect(brickPower(state)).toBe(1);
    advanceBrickBreaker(state, 4);
    expect(state).toMatchObject({ phase: 'strike', presses: 16, bricksBroken: 8, score: 800 });
    advanceBrickBreaker(state, 1.9);
    expect(state.phase).toBe('complete');
  });

  it('supports partial power and awards points only once', () => {
    const state = createBrickBreakerState();
    for (let press = 0; press < 7; press++) pressBrickBreaker(state);
    advanceBrickBreaker(state, 4);
    expect(state).toMatchObject({ bricksBroken: 3, score: 300 });
    pressBrickBreaker(state);
    advanceBrickBreaker(state, 10);
    expect(state).toMatchObject({ phase: 'complete', presses: 7, bricksBroken: 3, score: 300 });
  });

  it('caps charging and gives no score without pressing', () => {
    const state = createBrickBreakerState();
    for (let press = 0; press < 30; press++) pressBrickBreaker(state);
    expect(state.presses).toBe(BRICK_BREAKER_MAX_PRESSES);
    const empty = createBrickBreakerState();
    advanceBrickBreaker(empty, 4);
    advanceBrickBreaker(empty, 1.9);
    expect(empty).toMatchObject({ phase: 'complete', bricksBroken: 0, score: 0 });
  });
});
