import { describe, expect, it } from 'vitest';
import { advanceBonus, catchGift, createBonusState, GIFT_POINTS, hitBySnowball } from './bonus';

describe('Snowball Catch bonus rules', () => {
  it('awards gifts and never lets snowballs reduce the score below zero', () => {
    const bonus = createBonusState();
    hitBySnowball(bonus);
    catchGift(bonus);
    expect(bonus.score).toBe(GIFT_POINTS);
    hitBySnowball(bonus);
    expect(bonus.score).toBe(GIFT_POINTS - 50);
  });

  it('ends after thirty seconds and stops scoring', () => {
    const bonus = createBonusState();
    advanceBonus(bonus, 30);
    catchGift(bonus);
    expect(bonus).toMatchObject({ secondsLeft: 0, outcome: 'complete', score: 0 });
  });
});
