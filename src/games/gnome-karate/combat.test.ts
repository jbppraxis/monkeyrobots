import { describe, expect, it } from 'vitest';
import { advanceMatchTimer, awardPoint, newMatch, resolveStrike, type StrikeContext } from './combat';

const facingStrike: StrikeContext = {
  attack: 'punch',
  attackerX: 100,
  attackerFacing: 1,
  defenderX: 140,
  defenderFacing: -1,
  defenderBlocking: false,
  defenderCrouching: false,
  defenderJumping: false,
  defenderInRecovery: false,
};

describe('Gnome Karate combat rules', () => {
  it('only connects attacks in front of the fighter and within reach', () => {
    expect(resolveStrike(facingStrike)).toBe('hit');
    expect(resolveStrike({ ...facingStrike, defenderX: 159 })).toBe('miss');
    expect(resolveStrike({ ...facingStrike, defenderX: 80 })).toBe('miss');
  });

  it('blocks attacks from the front and awards a counter bonus during recovery', () => {
    expect(resolveStrike({ ...facingStrike, defenderBlocking: true })).toBe('blocked');
    expect(resolveStrike({ ...facingStrike, defenderInRecovery: true })).toBe('counter');
  });

  it('allows the matching evade to avoid a high or low kick', () => {
    expect(resolveStrike({ ...facingStrike, attack: 'high-kick', defenderCrouching: true })).toBe('miss');
    expect(resolveStrike({ ...facingStrike, attack: 'low-kick', defenderJumping: true })).toBe('miss');
  });

  it('ends a match at three points and awards two for a counter', () => {
    const match = newMatch();
    awardPoint(match, 'player', 2);
    expect(match.playerScore).toBe(2);
    awardPoint(match, 'player');
    expect(match.outcome).toBe('player-won');
  });

  it('decides a timed match or enters sudden death on a tie', () => {
    const timedOut = newMatch();
    awardPoint(timedOut, 'opponent');
    advanceMatchTimer(timedOut, 60);
    expect(timedOut.outcome).toBe('opponent-won');

    const tied = newMatch();
    awardPoint(tied, 'player');
    awardPoint(tied, 'opponent');
    advanceMatchTimer(tied, 60);
    expect(tied).toMatchObject({ outcome: 'playing', suddenDeath: true, secondsLeft: 0 });
    awardPoint(tied, 'player');
    expect(tied.outcome).toBe('player-won');
  });
});
