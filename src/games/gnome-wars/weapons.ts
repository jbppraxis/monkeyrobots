import type { Enemy, Projectile } from './entities';
import { WEAPON_DETAILS, type Weapon } from './rules';

export function createProjectiles(
  weapon: Exclude<Weapon, 'fists'>,
  x: number,
  y: number,
  facing: -1 | 1,
  random: () => number = Math.random,
): Projectile[] {
  const damage = WEAPON_DETAILS[weapon].damage;
  const create = (velocityX: number, velocityY: number): Projectile => ({
    x,
    y,
    velocityX,
    velocityY,
    damage,
    owner: 'player',
    weapon,
    lifetime: 1.8,
  });

  if (weapon === 'shotgun') {
    return Array.from({ length: 5 }, (_, index) => {
      const spread = (index - 2) * 0.13 + (random() - 0.5) * 0.05;
      return create(facing * 370, spread * 370);
    });
  }
  if (weapon === 'snowball') {
    const angle = (random() - 0.5) * 0.5;
    const speed = 190 + random() * 100;
    return [create(facing * speed, angle * speed)];
  }
  if (weapon === 'fireball') return [create(facing * 300, 0)];
  return [create(facing * 430, 0)];
}

export function createEnemyProjectile(
  kind: 'snowball' | 'bag' | 'boss-snowball',
  x: number,
  y: number,
  direction: -1 | 1,
  random: () => number = Math.random,
  sourceEnemy?: Enemy,
): Projectile {
  const speed = kind === 'bag' ? 145 + random() * 85 : kind === 'boss-snowball' ? 110 + random() * 65 : 150 + random() * 100;
  const angle = (random() - 0.5) * 0.45;
  return {
    x,
    y,
    velocityX: direction * Math.cos(angle) * speed,
    velocityY: Math.sin(angle) * speed,
    damage: 1,
    owner: 'enemy',
    weapon: kind === 'bag' ? 'bag' : kind === 'boss-snowball' ? 'boss-snowball' : 'enemy',
    lifetime: 3,
    ...(sourceEnemy ? { sourceEnemy } : {}),
  };
}

export function createBossFireball(
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  random: () => number = Math.random,
): Projectile {
  const direction = targetX < x ? -1 : 1;
  const targetAngle = Math.atan2(targetY - y, Math.abs(targetX - x));
  const angle = targetAngle + (random() - 0.5) * 0.25;
  const speed = 220 + random() * 90;
  return {
    x,
    y,
    velocityX: direction * Math.cos(angle) * speed,
    velocityY: Math.sin(angle) * speed,
    damage: 1,
    owner: 'enemy',
    weapon: 'boss-fireball',
    lifetime: 3,
  };
}
