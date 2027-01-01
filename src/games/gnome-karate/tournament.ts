import { OPPONENTS } from './opponents';

export interface Tournament {
  matchIndex: number;
  totalScore: number;
  cheated: boolean;
  outcome: 'playing' | 'won' | 'lost';
  results: { playerScore: number; opponentScore: number; bonusScore: number; won: boolean }[];
}

export function newTournament(): Tournament {
  return { matchIndex: 0, totalScore: 0, cheated: false, outcome: 'playing', results: [] };
}

export function recordMatch(tournament: Tournament, playerScore: number, opponentScore: number, bonusScore: number, won: boolean): void {
  if (tournament.outcome !== 'playing' || tournament.results.length > tournament.matchIndex) return;
  tournament.results.push({ playerScore, opponentScore, bonusScore, won });
  tournament.totalScore += playerScore * 1000 + bonusScore;
  if (!won) tournament.outcome = 'lost';
  else if (tournament.matchIndex === OPPONENTS.length - 1) tournament.outcome = 'won';
}

export function advanceTournament(tournament: Tournament): boolean {
  if (tournament.outcome !== 'playing' || tournament.results.length !== tournament.matchIndex + 1) return false;
  tournament.matchIndex += 1;
  return true;
}
