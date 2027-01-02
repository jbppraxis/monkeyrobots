export const BRICK_BREAKER_SECONDS = 4;
export const BRICK_BREAKER_MAX_PRESSES = 16;
export const BRICK_BREAKER_BRICKS = 8;
export const BRICK_POINTS = 100;
export const BRICK_STRIKE_SECONDS = 1.9;

export interface BrickBreakerState {
  phase: 'charging' | 'strike' | 'complete';
  secondsLeft: number;
  strikeElapsed: number;
  presses: number;
  bricksBroken: number;
  score: number;
}

export function createBrickBreakerState(): BrickBreakerState {
  return {
    phase: 'charging',
    secondsLeft: BRICK_BREAKER_SECONDS,
    strikeElapsed: 0,
    presses: 0,
    bricksBroken: 0,
    score: 0,
  };
}

export function pressBrickBreaker(state: BrickBreakerState): void {
  if (state.phase !== 'charging') return;
  state.presses = Math.min(BRICK_BREAKER_MAX_PRESSES, state.presses + 1);
}

export function brickPower(state: BrickBreakerState): number {
  return state.presses / BRICK_BREAKER_MAX_PRESSES;
}

export function advanceBrickBreaker(state: BrickBreakerState, elapsedSeconds: number): void {
  const elapsed = Math.max(0, elapsedSeconds);
  if (state.phase === 'charging') {
    state.secondsLeft = Math.max(0, state.secondsLeft - elapsed);
    if (state.secondsLeft === 0) startBrickStrike(state);
  } else if (state.phase === 'strike') {
    state.strikeElapsed = Math.min(BRICK_STRIKE_SECONDS, state.strikeElapsed + elapsed);
    if (state.strikeElapsed === BRICK_STRIKE_SECONDS) state.phase = 'complete';
  }
}

function startBrickStrike(state: BrickBreakerState): void {
  state.phase = 'strike';
  state.bricksBroken = Math.floor(state.presses / 2);
  state.score = state.bricksBroken * BRICK_POINTS;
}
