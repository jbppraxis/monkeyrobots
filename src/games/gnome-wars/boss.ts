export type BossAttack = 'snowballs' | 'jump' | 'fireball-volley';

export interface Boss {
  x: number;
  y: number;
  health: number;
  maxHealth: number;
  facing: -1 | 1;
  attackCooldown: number;
  attackIndex: number;
  jumpTimer: number;
  jumpHeight: number;
  volleyShots: number;
  volleyTimer: number;
  animation: number;
}

export const BOSS_MAX_HEALTH = 100;

const ATTACKS: BossAttack[] = ['snowballs', 'jump', 'fireball-volley'];

export function createBoss(x: number, y: number): Boss {
  return {
    x,
    y,
    health: BOSS_MAX_HEALTH,
    maxHealth: BOSS_MAX_HEALTH,
    facing: -1,
    attackCooldown: 2,
    attackIndex: 0,
    jumpTimer: -1,
    jumpHeight: 0,
    volleyShots: 0,
    volleyTimer: 0,
    animation: 0,
  };
}

export function bossRage(boss: Boss): number {
  return 1 - boss.health / boss.maxHealth;
}

export function nextBossAttack(boss: Boss): BossAttack {
  const attack = ATTACKS[boss.attackIndex % ATTACKS.length] ?? 'snowballs';
  boss.attackIndex += 1;
  return attack;
}

export function damageBoss(boss: Boss, damage: number): void {
  boss.health = Math.max(0, boss.health - damage);
}
