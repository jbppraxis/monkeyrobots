import type { Projectile } from './entities';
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
  kind: 'snowball' | 'bag',
  x: number,
  y: number,
  direction: -1 | 1,
  random: () => number = Math.random,
): Projectile {
  const speed = kind === 'bag' ? 145 + random() * 85 : 150 + random() * 100;
  const angle = (random() - 0.5) * 0.45;
  return {
    x,
    y,
    velocityX: direction * Math.cos(angle) * speed,
    velocityY: Math.sin(angle) * speed,
    damage: 1,
    owner: 'enemy',
    weapon: kind === 'bag' ? 'bag' : 'enemy',
    lifetime: 3,
  };
}
