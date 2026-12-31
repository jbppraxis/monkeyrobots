import { describe, expect, it } from 'vitest';
import { BOSS_TRIGGER_X, PLAYER_SPEED, SECONDS_PER_STAGE, STAGE_LENGTH, stageAt } from './progression';

describe('three-stage run progression', () => {
  it('moves through the street, villa road, then town square', () => {
    expect(stageAt(0)).toBe(1);
    expect(stageAt(STAGE_LENGTH)).toBe(2);
    expect(stageAt(STAGE_LENGTH * 2)).toBe(3);
    expect(stageAt(BOSS_TRIGGER_X)).toBe(3);
  });

  it('reaches the boss after three minutes at full forward speed', () => {
    expect(BOSS_TRIGGER_X / PLAYER_SPEED).toBe(SECONDS_PER_STAGE * 3);
  });
});
