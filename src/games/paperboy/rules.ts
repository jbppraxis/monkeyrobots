export const ROUTE_LENGTH = 4800;
export const STARTING_LIVES = 3;
export const DELIVERY_POINTS = 100;

export interface RunState {
  distance: number;
  score: number;
  lives: number;
  outcome: 'playing' | 'won' | 'lost';
}

export function newRun(): RunState {
  return { distance: 0, score: 0, lives: STARTING_LIVES, outcome: 'playing' };
}

export function advance(state: RunState, distance: number): void {
  if (state.outcome !== 'playing') return;
  state.distance = Math.min(ROUTE_LENGTH, state.distance + Math.max(0, distance));
  if (state.distance >= ROUTE_LENGTH) state.outcome = 'won';
}

export function deliver(state: RunState): void {
  if (state.outcome === 'playing') state.score += DELIVERY_POINTS;
}

export function collide(state: RunState): void {
  if (state.outcome !== 'playing') return;
  state.lives = Math.max(0, state.lives - 1);
  if (state.lives === 0) state.outcome = 'lost';
}
