import { describe, expect, it } from 'vitest';
import { createEnemy } from './entities';
import { createBossFireball, createEnemyProjectile, createProjectiles } from './weapons';

describe('weapon projectile patterns', () => {
  it('fires a single pistol shot and a five-pellet shotgun spread', () => {
    expect(createProjectiles('pistol', 0, 0, 1)).toHaveLength(1);
    const pellets = createProjectiles('shotgun', 0, 0, 1, () => 0.5);
    expect(pellets).toHaveLength(5);
    expect(new Set(pellets.map((pellet) => pellet.velocityY)).size).toBe(5);
  });

  it('gives snowballs randomized arcs and fireballs heavier damage', () => {
    const snowball = createProjectiles('snowball', 0, 0, 1, () => 0.75)[0];
    const fireball = createProjectiles('fireball', 0, 0, 1)[0];
    expect(snowball?.velocityY).toBeGreaterThan(0);
    expect(fireball?.damage).toBeGreaterThan(snowball?.damage ?? 0);
  });

  it('varies enemy snowball and bag direction and speed', () => {
    const slowUpwardSnowball = createEnemyProjectile('snowball', 0, 0, 1, () => 0);
    const fastDownwardSnowball = createEnemyProjectile('snowball', 0, 0, 1, () => 0.9);
    const slowUpwardBag = createEnemyProjectile('bag', 0, 0, -1, () => 0);
    const bag = createEnemyProjectile('bag', 0, 0, -1, () => 0.9);

    expect(slowUpwardSnowball.velocityY).toBeLessThan(0);
    expect(fastDownwardSnowball.velocityY).toBeGreaterThan(0);
    expect(Math.hypot(fastDownwardSnowball.velocityX, fastDownwardSnowball.velocityY))
      .toBeGreaterThan(Math.hypot(slowUpwardSnowball.velocityX, slowUpwardSnowball.velocityY));
    expect(bag.weapon).toBe('bag');
    expect(bag.velocityX).toBeLessThan(0);
    expect(slowUpwardBag.velocityY).toBeLessThan(0);
    expect(bag.velocityY).toBeGreaterThan(0);
    expect(Math.hypot(bag.velocityX, bag.velocityY))
      .toBeGreaterThan(Math.hypot(slowUpwardBag.velocityX, slowUpwardBag.velocityY));
  });

  it('associates enemy projectiles with the enemy that fired them', () => {
    const enemy = createEnemy('snowman', 0, 0);
    const projectile = createEnemyProjectile('snowball', 0, 0, 1, () => 0.5, enemy);
    expect(projectile.sourceEnemy).toBe(enemy);
  });

  it('aims boss fireballs toward the player with a little spread', () => {
    const fireball = createBossFireball(100, 0, 0, 100, () => 0.5);
    expect(fireball.weapon).toBe('boss-fireball');
    expect(fireball.velocityX).toBeLessThan(0);
    expect(fireball.velocityY).toBeGreaterThan(0);
  });
});
