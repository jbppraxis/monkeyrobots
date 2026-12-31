export const BONUS_SECONDS = 30;
export const GIFT_POINTS = 100;
export const SNOWBALL_PENALTY = 50;

export interface BonusState {
  secondsLeft: number;
  score: number;
  outcome: 'playing' | 'complete';
}

export function createBonusState(): BonusState {
  return { secondsLeft: BONUS_SECONDS, score: 0, outcome: 'playing' };
}

export function advanceBonus(state: BonusState, elapsedSeconds: number): void {
  if (state.outcome !== 'playing') return;
  state.secondsLeft = Math.max(0, state.secondsLeft - Math.max(0, elapsedSeconds));
  if (state.secondsLeft === 0) state.outcome = 'complete';
}

export function catchGift(state: BonusState): void {
  if (state.outcome === 'playing') state.score += GIFT_POINTS;
}

export function hitBySnowball(state: BonusState): void {
  if (state.outcome === 'playing') state.score = Math.max(0, state.score - SNOWBALL_PENALTY);
}
