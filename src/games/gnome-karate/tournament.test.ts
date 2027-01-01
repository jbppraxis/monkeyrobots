import { describe, expect, it } from 'vitest';
import { advanceTournament, newTournament, recordMatch } from './tournament';

describe('tournament progression', () => {
  it('accumulates match and bonus scores once and requires a result to advance', () => {
    const tournament = newTournament();
    expect(advanceTournament(tournament)).toBe(false);
    recordMatch(tournament, 3, 1, 200, true);
    recordMatch(tournament, 3, 1, 200, true);
    expect(tournament.totalScore).toBe(3200);
    expect(advanceTournament(tournament)).toBe(true);
    expect(advanceTournament(tournament)).toBe(false);
    recordMatch(tournament, 1, 3, 0, false);
    expect(tournament.totalScore).toBe(4200);
    expect(tournament.outcome).toBe('lost');
    expect(advanceTournament(tournament)).toBe(false);
    recordMatch(tournament, 3, 0, 900, true);
    expect(tournament.totalScore).toBe(4200);
  });

  it('ends after five wins, preserving a cheated run flag', () => {
    const tournament = newTournament();
    tournament.cheated = true;
    for (let match = 0; match < 5; match++) {
      recordMatch(tournament, 0, 0, 0, true);
      expect(advanceTournament(tournament)).toBe(match < 4);
    }
    expect(tournament.outcome).toBe('won');
    expect(tournament.results).toHaveLength(5);
    expect(tournament.totalScore).toBe(0);
    expect(tournament.cheated).toBe(true);
  });
});
