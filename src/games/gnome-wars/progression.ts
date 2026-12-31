export const PLAYER_SPEED = 190;
export const STAGE_COUNT = 3;
export const SECONDS_PER_STAGE = 60;
export const STAGE_LENGTH = PLAYER_SPEED * SECONDS_PER_STAGE;
export const BOSS_TRIGGER_X = STAGE_LENGTH * STAGE_COUNT;
export const WORLD_LENGTH = BOSS_TRIGGER_X + 1000;

export const STAGE_NAMES = ['MAIN ST.', 'VILLA RD.', 'TOWN SQ.'] as const;

export function stageAt(distance: number): number {
  return Math.min(STAGE_COUNT, Math.floor(Math.max(0, distance) / STAGE_LENGTH) + 1);
}
