export const MATCH_SECONDS = 60;
export const POINTS_TO_WIN = 3;

export type AttackName = 'punch' | 'high-kick' | 'low-kick';
export type MatchSide = 'player' | 'opponent';
export type MatchOutcome = 'playing' | 'player-won' | 'opponent-won';

export interface AttackProfile {
  reach: number;
  startup: number;
  active: number;
  recovery: number;
}

export const ATTACKS: Record<AttackName, AttackProfile> = {
  punch: { reach: 58, startup: 0.1, active: 0.12, recovery: 0.3 },
  'high-kick': { reach: 78, startup: 0.22, active: 0.14, recovery: 0.54 },
  'low-kick': { reach: 67, startup: 0.16, active: 0.14, recovery: 0.42 },
};

export interface StrikeContext {
  attack: AttackName;
  attackerX: number;
  attackerFacing: -1 | 1;
  defenderX: number;
  defenderFacing: -1 | 1;
  defenderBlocking: boolean;
  defenderCrouching: boolean;
  defenderJumping: boolean;
  defenderInRecovery: boolean;
}

export type StrikeResult = 'miss' | 'blocked' | 'hit' | 'counter';

export interface MatchState {
  playerScore: number;
  opponentScore: number;
  secondsLeft: number;
  suddenDeath: boolean;
  outcome: MatchOutcome;
}

export function newMatch(): MatchState {
  return { playerScore: 0, opponentScore: 0, secondsLeft: MATCH_SECONDS, suddenDeath: false, outcome: 'playing' };
}

export function resolveStrike(context: StrikeContext): StrikeResult {
  const profile = ATTACKS[context.attack];
  const forwardDistance = (context.defenderX - context.attackerX) * context.attackerFacing;
  if (forwardDistance < 0 || forwardDistance > profile.reach) return 'miss';

  const defenderFacesAttacker = (context.attackerX - context.defenderX) * context.defenderFacing > 0;
  if (context.defenderBlocking && defenderFacesAttacker) return 'blocked';
  if (context.attack === 'high-kick' && context.defenderCrouching) return 'miss';
  if (context.attack === 'low-kick' && context.defenderJumping) return 'miss';
  return context.defenderInRecovery ? 'counter' : 'hit';
}

export function awardPoint(state: MatchState, side: MatchSide, points = 1): void {
  if (state.outcome !== 'playing' || points <= 0) return;
  if (side === 'player') state.playerScore += points;
  else state.opponentScore += points;

  if (state.suddenDeath || state.playerScore >= POINTS_TO_WIN || state.opponentScore >= POINTS_TO_WIN) {
    state.outcome = side === 'player' ? 'player-won' : 'opponent-won';
  }
}

export function advanceMatchTimer(state: MatchState, elapsedSeconds: number): void {
  if (state.outcome !== 'playing' || state.suddenDeath) return;
  state.secondsLeft = Math.max(0, state.secondsLeft - Math.max(0, elapsedSeconds));
  if (state.secondsLeft > 0) return;

  if (state.playerScore === state.opponentScore) {
    state.suddenDeath = true;
  } else {
    state.outcome = state.playerScore > state.opponentScore ? 'player-won' : 'opponent-won';
  }
}
