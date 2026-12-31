import { describe, expect, it } from 'vitest';
import { BOSS_MAX_HEALTH, bossRage, createBoss, damageBoss, nextBossAttack } from './boss';

describe('Grinch King boss', () => {
  it('cycles through all three attacks', () => {
    const boss = createBoss(1000, 0);
    expect([nextBossAttack(boss), nextBossAttack(boss), nextBossAttack(boss), nextBossAttack(boss)])
      .toEqual(['snowballs', 'jump', 'fireball-volley', 'snowballs']);
  });

  it('gets more aggressive as health drops and cannot have negative health', () => {
    const boss = createBoss(1000, 0);
    damageBoss(boss, 50);
    expect(bossRage(boss)).toBe(0.5);
    damageBoss(boss, BOSS_MAX_HEALTH);
    expect(boss.health).toBe(0);
    expect(bossRage(boss)).toBe(1);
  });
});
