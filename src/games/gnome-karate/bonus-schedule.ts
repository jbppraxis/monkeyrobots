export type BonusKind = 'snowball-catch' | 'brick-breaker';

const BONUS_SCHEDULE: Readonly<Record<number, BonusKind>> = {
  1: 'snowball-catch',
  3: 'brick-breaker',
};

export function bonusAfterMatch(matchIndex: number): BonusKind | null {
  return BONUS_SCHEDULE[matchIndex] ?? null;
}

export function bonusName(kind: BonusKind): string {
  return kind === 'snowball-catch' ? 'SNOWBALL CATCH' : 'BRICK BREAKER';
}
