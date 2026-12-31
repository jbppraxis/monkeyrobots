import type { AmmoWeapon } from './rules';

export type EnemyKind = 'gnome' | 'snowman' | 'old-lady';

export interface Enemy {
  kind: EnemyKind;
  x: number;
  y: number;
  health: number;
  speed: number;
  sprinting: boolean;
  jumpOverFailed: boolean;
  lifeRewarded: boolean;
  stunTimer: number;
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
  weapon: 'pistol' | 'shotgun' | 'snowball' | 'fireball' | 'enemy' | 'bag' | 'boss-snowball' | 'boss-fireball' | 'shockwave';
  lifetime: number;
  sourceEnemy?: Enemy;
}

export interface WeaponPickup {
  kind: 'weapon';
  x: number;
  y: number;
  weapon: AmmoWeapon;
  ammo: number;
}

export interface LifePickup {
  kind: 'life';
  x: number;
  y: number;
}

export type Pickup = WeaponPickup | LifePickup;

export const GNOME_CLEARANCE_HEIGHT = 74;

const ENEMY_STATS: Record<EnemyKind, { health: number; speed: number }> = {
  gnome: { health: 3, speed: 74 },
  snowman: { health: 5, speed: 36 },
  'old-lady': { health: 4, speed: 52 },
};

export function createEnemy(kind: EnemyKind, x: number, y: number, random: () => number = Math.random): Enemy {
  const stats = ENEMY_STATS[kind];
  const sprinting = kind === 'gnome' && random() < 0.28;
  const speed = sprinting ? 235 + random() * 75 : stats.speed;
  return {
    kind, x, y, health: stats.health, speed, sprinting, jumpOverFailed: false, lifeRewarded: false, stunTimer: 0,
    attackCooldown: 1, animation: 0,
  };
}

export function createPickup(x: number, y: number, weapon: AmmoWeapon, ammo: number): WeaponPickup {
  return { kind: 'weapon', x, y, weapon, ammo };
}

export function createLifePickup(x: number, y: number): LifePickup {
  return { kind: 'life', x, y };
}

export function completeSprintGnomeJumpOver(enemy: Enemy, previousDistance: number, currentDistance: number, jumpHeight: number): boolean {
  if (enemy.kind !== 'gnome' || !enemy.sprinting || enemy.jumpOverFailed || enemy.lifeRewarded
    || jumpHeight < GNOME_CLEARANCE_HEIGHT) return false;

  const crossedPlayer = (previousDistance > 0 && currentDistance <= 0)
    || (previousDistance < 0 && currentDistance >= 0);
  if (!crossedPlayer) return false;

  enemy.lifeRewarded = true;
  return true;
}
