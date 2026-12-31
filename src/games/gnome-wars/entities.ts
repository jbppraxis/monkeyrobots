import type { AmmoWeapon } from './rules';

export type EnemyKind = 'gnome' | 'snowman' | 'old-lady';

export interface Enemy {
  kind: EnemyKind;
  x: number;
  y: number;
  health: number;
  speed: number;
  sprinting: boolean;
  attackCooldown: number;
  animation: number;
}

export interface Projectile {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  damage: number;
  owner: 'player' | 'enemy';
  weapon: 'pistol' | 'shotgun' | 'snowball' | 'fireball' | 'enemy' | 'bag';
  lifetime: number;
}

export interface Pickup {
  x: number;
  y: number;
  weapon: AmmoWeapon;
  ammo: number;
}

const ENEMY_STATS: Record<EnemyKind, { health: number; speed: number }> = {
  gnome: { health: 3, speed: 74 },
  snowman: { health: 5, speed: 36 },
  'old-lady': { health: 4, speed: 52 },
};

export function createEnemy(kind: EnemyKind, x: number, y: number, random: () => number = Math.random): Enemy {
  const stats = ENEMY_STATS[kind];
  const sprinting = kind === 'gnome' && random() < 0.28;
  const speed = sprinting ? 235 + random() * 75 : stats.speed;
  return { kind, x, y, health: stats.health, speed, sprinting, attackCooldown: 1, animation: 0 };
}

export function createPickup(x: number, y: number, weapon: AmmoWeapon, ammo: number): Pickup {
  return { x, y, weapon, ammo };
}
