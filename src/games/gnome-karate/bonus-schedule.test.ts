import { describe, expect, it } from 'vitest';
import { bonusAfterMatch, bonusName } from './bonus-schedule';

describe('Gnome Karate bonus schedule', () => {
  it('plays one bonus after each pair of normal fights', () => {
    expect(bonusAfterMatch(0)).toBeNull();
    expect(bonusAfterMatch(1)).toBe('snowball-catch');
    expect(bonusAfterMatch(2)).toBeNull();
    expect(bonusAfterMatch(3)).toBe('brick-breaker');
    expect(bonusAfterMatch(4)).toBeNull();
  });

  it('provides readable names for the result HUD', () => {
    expect(bonusName('snowball-catch')).toBe('SNOWBALL CATCH');
    expect(bonusName('brick-breaker')).toBe('BRICK BREAKER');
  });
});
