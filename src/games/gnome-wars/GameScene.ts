import Phaser from 'phaser';
import { createEnemy, createPickup, type Enemy, type EnemyKind, type Pickup, type Projectile } from './entities';
import { collectWeapon, defeatEnemy, hurtPlayer, newRun, spendAmmo, WEAPON_DETAILS, winRun, type RunState, type Weapon } from './rules';
import { advancePlayerMotion, newPlayerMotion } from './movement';
import { createEnemyProjectile, createProjectiles } from './weapons';

export interface Controls {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  fire: boolean;
  paused: boolean;
}

export interface GameCallbacks {
  update(state: RunState): void;
  finish(state: RunState): void;
  sound(kind: 'shot' | 'hit' | 'pickup' | 'enemy' | 'hurt' | 'win'): void;
}

const WIDTH = 640;
const HEIGHT = 360;
const GROUND_Y = 300;
const LEVEL_LENGTH = 5200;
const PLAYER_SPEED = 190;
const ENEMY_KINDS: EnemyKind[] = ['gnome', 'snowman', 'old-lady'];
export class GameScene extends Phaser.Scene {
  private readonly controls: Controls;
  private readonly callbacks: GameCallbacks;
  private graphics!: Phaser.GameObjects.Graphics;
  private run = newRun();
  private playerX = 100;
  private facing: -1 | 1 = 1;
  private motion = newPlayerMotion();
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private pickups: Pickup[] = [];
  private spawnCooldown = 1.8;
  private fireCooldown = 0;
  private shooting = 0;
  private invulnerable = 0;
  private elapsed = 0;
  private ended = false;

  constructor(controls: Controls, callbacks: GameCallbacks) {
    super('game');
    this.controls = controls;
    this.callbacks = callbacks;
  }

  create(): void {
    this.run = newRun();
    this.playerX = 100;
    this.facing = 1;
    this.motion = newPlayerMotion();
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [createPickup(390, GROUND_Y - 15, 'pistol', WEAPON_DETAILS.pistol.ammo ?? 0)];
    this.spawnCooldown = 1.8;
    this.fireCooldown = 0;
    this.shooting = 0;
    this.invulnerable = 0;
    this.elapsed = 0;
    this.ended = false;
    this.graphics = this.add.graphics();
    // draw() applies cameraX manually, so the camera must not translate these graphics again.
    this.graphics.setScrollFactor(0);
    this.callbacks.update(this.run);
  }

  update(_time: number, delta: number): void {
    if (this.controls.paused || this.ended) return;
    const dt = Math.min(delta, 50) / 1000;
    this.elapsed += dt;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.shooting = Math.max(0, this.shooting - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.spawnCooldown -= dt;
    this.motion = advancePlayerMotion(this.motion, { up: this.controls.up, down: this.controls.down }, dt);

    if (this.controls.left !== this.controls.right) {
      this.facing = this.controls.left ? -1 : 1;
      this.playerX += this.facing * PLAYER_SPEED * dt;
    }
    this.playerX = Phaser.Math.Clamp(this.playerX, 75, LEVEL_LENGTH);

    if (this.controls.fire && this.fireCooldown <= 0) this.fire();
    if (this.spawnCooldown <= 0 && this.playerX < LEVEL_LENGTH - 350) this.spawnEnemy();

    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.collectPickups();
    this.cameraScroll();
    this.draw();
    this.callbacks.update(this.run);

    if (this.run.outcome === 'playing' && this.playerX >= LEVEL_LENGTH) {
      winRun(this.run);
      this.ended = true;
      this.callbacks.sound('win');
      this.callbacks.finish(this.run);
    }
  }

  private fire(): void {
    const weapon = this.run.activeWeapon;
    if (!spendAmmo(this.run)) return;
    this.shooting = 0.16;
    this.fireCooldown = weapon === 'shotgun' ? 0.65 : weapon === 'fists' ? 0.38 : 0.25;
    this.callbacks.sound('shot');

    if (weapon === 'fists') {
      const target = this.enemies.find((enemy) => enemy.x * this.facing > this.playerX * this.facing
        && Math.abs(enemy.x - this.playerX) < 58);
      if (target) this.damageEnemy(target, WEAPON_DETAILS.fists.damage);
      return;
    }
    const shotY = GROUND_Y - 42 - this.motion.jumpHeight + (this.motion.crouching ? 18 : 0);
    this.projectiles.push(...createProjectiles(weapon, this.playerX + this.facing * 24, shotY, this.facing));
  }

  private spawnEnemy(): void {
    const difficulty = Math.min(1.7, this.playerX / 4200);
    const kind = ENEMY_KINDS[Math.floor(Math.random() * ENEMY_KINDS.length)] ?? 'gnome';
    this.enemies.push(createEnemy(kind, this.playerX + WIDTH + 35, GROUND_Y - 3, Math.random));
    this.spawnCooldown = Math.max(0.9, 2.8 - difficulty + Math.random() * 0.7);
  }

  private updateEnemies(dt: number): void {
    for (const enemy of this.enemies) {
      enemy.animation += dt;
      enemy.attackCooldown -= dt;
      const distance = this.playerX - enemy.x;
      const attackRange = enemy.kind === 'old-lady' ? 285 : 320;
      const isRangedEnemy = enemy.kind === 'snowman' || enemy.kind === 'old-lady';
      if (isRangedEnemy && Math.abs(distance) < attackRange) {
        if (enemy.attackCooldown <= 0) {
          const direction = distance < 0 ? -1 : 1;
          const attack = enemy.kind === 'old-lady' ? 'bag' : 'snowball';
          this.projectiles.push(createEnemyProjectile(attack, enemy.x + direction * 13, enemy.y - 44, direction));
          enemy.attackCooldown = (enemy.kind === 'old-lady' ? 1.8 : 1.5) + Math.random() * 1.2;
        }
        enemy.x += Math.sign(distance) * enemy.speed * dt * 0.35;
        const wobble = enemy.kind === 'old-lady' ? Math.sin(enemy.animation * 5) * 8 : 0;
        enemy.y = GROUND_Y - 3 + wobble;
      } else {
        const wobble = enemy.kind === 'old-lady' ? Math.sin(enemy.animation * 5) * 8 : 0;
        enemy.x += Math.sign(distance) * enemy.speed * dt;
        enemy.y = GROUND_Y - 3 + wobble;
      }

      const enemyHeight = enemy.kind === 'snowman' ? 80 : enemy.kind === 'gnome' ? 73 : 68;
      const playerBottom = GROUND_Y - 3 - this.motion.jumpHeight;
      const playerTop = playerBottom - (this.motion.crouching ? 74 : 92);
      const overlapsVertically = playerBottom > enemy.y - enemyHeight && playerTop < enemy.y;
      if (this.invulnerable <= 0 && Math.abs(enemy.x - this.playerX) < 34 && overlapsVertically) {
        hurtPlayer(this.run);
        this.invulnerable = 1.2;
        this.callbacks.sound('hurt');
        if (this.run.outcome === 'lost') {
          this.endGame();
          return;
        }
      }
    }
    this.enemies = this.enemies.filter((enemy) => enemy.health > 0 && enemy.x > this.playerX - WIDTH);
  }

  private updateProjectiles(dt: number): void {
    for (const projectile of this.projectiles) {
      projectile.x += projectile.velocityX * dt;
      projectile.y += projectile.velocityY * dt;
      projectile.lifetime -= dt;
      if (projectile.owner === 'player') {
        const target = this.enemies.find((enemy) => enemy.health > 0
          && Math.abs(enemy.x - projectile.x) < 22 && Math.abs(enemy.y - projectile.y) < 45);
        if (target) {
          this.damageEnemy(target, projectile.damage);
          projectile.lifetime = 0;
        }
      } else {
        const playerCenterY = GROUND_Y - 3 - this.motion.jumpHeight - (this.motion.crouching ? 20 : 46);
        const playerHitRadius = this.motion.crouching ? 8 : 34;
        if (Math.abs(projectile.x - this.playerX) >= 24
          || Math.abs(projectile.y - playerCenterY) >= playerHitRadius + 5
          || this.invulnerable > 0) continue;
        hurtPlayer(this.run);
        this.invulnerable = 1.2;
        projectile.lifetime = 0;
        this.callbacks.sound('hurt');
        if (this.run.outcome === 'lost') this.endGame();
      }
    }
    this.projectiles = this.projectiles.filter((projectile) => projectile.lifetime > 0 && Math.abs(projectile.x - this.playerX) < WIDTH + 80);
  }

  private damageEnemy(enemy: Enemy, damage: number): void {
    if (enemy.health <= 0) return;
    enemy.health -= damage;
    this.callbacks.sound('hit');
    if (enemy.health > 0) return;
    defeatEnemy(this.run, enemy.kind === 'snowman' ? 250 : enemy.kind === 'old-lady' ? 200 : 100);
    this.callbacks.sound('enemy');
    if (Math.random() < 0.3) {
      const weapon = (['pistol', 'shotgun', 'snowball', 'fireball'] as const)[Math.floor(Math.random() * 4)] ?? 'pistol';
      const ammo = WEAPON_DETAILS[weapon].ammo ?? 0;
      this.pickups.push(createPickup(enemy.x, GROUND_Y - 15, weapon, Math.ceil(ammo / 2)));
    }
  }

  private collectPickups(): void {
    this.pickups = this.pickups.filter((pickup) => {
      if (Math.abs(pickup.x - this.playerX) > 30) return true;
      collectWeapon(this.run, pickup.weapon, pickup.ammo);
      this.callbacks.sound('pickup');
      return false;
    });
  }

  private endGame(): void {
    this.ended = true;
    this.callbacks.finish(this.run);
  }

  private cameraScroll(): void {
    this.cameras.main.setScroll(Math.max(0, this.playerX - WIDTH * 0.32), 0);
  }

  private draw(): void {
    const g = this.graphics;
    const cameraX = this.cameras.main.scrollX;
    g.clear();
    this.drawBackground(g, cameraX);
    for (const pickup of this.pickups) this.drawPickup(g, pickup, cameraX);
    for (const enemy of this.enemies) this.drawEnemy(g, enemy, cameraX);
    for (const projectile of this.projectiles) this.drawProjectile(g, projectile, cameraX);
    this.drawPlayer(g, this.playerX - cameraX);
  }

  private drawBackground(g: Phaser.GameObjects.Graphics, cameraX: number): void {
    g.fillStyle(0x192644).fillRect(0, 0, WIDTH, HEIGHT);
    g.fillStyle(0x324765);
    for (let i = 0; i < 13; i += 1) {
      const x = ((i * 83 - cameraX * 0.2) % (WIDTH + 83) + WIDTH + 83) % (WIDTH + 83) - 40;
      const height = 50 + (i % 3) * 18;
      g.fillRect(x, 205 - height, 50, height);
      g.fillStyle(0xf6d783).fillRect(x + 10, 178 - height, 6, 8).fillRect(x + 30, 188 - height, 6, 8);
      g.fillStyle(0x324765);
    }
    for (let i = 0; i < 6; i += 1) {
      const worldX = Math.floor(cameraX / 160) * 160 + i * 160;
      const x = worldX - cameraX;
      this.drawHouse(g, x, 205, i);
      this.drawTree(g, x + 120, 294);
      if (i % 2 === 0) this.drawLamp(g, x + 83, 295);
    }
    g.fillStyle(0xc9d9e3).fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
    g.fillStyle(0x728a9a).fillRect(0, GROUND_Y + 18, WIDTH, 3);
    for (let i = 0; i < 17; i += 1) {
      const x = ((i * 47 - cameraX * 0.7) % (WIDTH + 47) + WIDTH + 47) % (WIDTH + 47);
      const y = 18 + ((i * 39 + Math.floor(this.elapsed * 42)) % 175);
      g.fillStyle(0xe4f1f5).fillRect(x, y, 3, 3);
    }
    g.fillStyle(0x7992a4).fillRect(0, GROUND_Y + 32, WIDTH, 3);
  }

  private drawHouse(g: Phaser.GameObjects.Graphics, x: number, y: number, variant: number): void {
    const colors = [0x9b5268, 0x647ca0, 0x946c50];
    g.fillStyle(0x3c334e).fillRect(x + 9, y - 53, 65, 55);
    g.fillStyle(colors[variant % colors.length] ?? 0x9b5268).fillRect(x + 13, y - 45, 57, 48);
    g.fillStyle(0xe6edf0).fillRect(x + 7, y - 51, 69, 8);
    g.fillStyle(0xf7d071).fillRect(x + 20, y - 32, 10, 12).fillRect(x + 51, y - 32, 10, 12);
    g.fillStyle(0x463d55).fillRect(x + 36, y - 22, 12, 25);
  }

  private drawTree(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    g.fillStyle(0x694d4f).fillRect(x - 4, y - 16, 8, 17);
    g.fillStyle(0x26725f).fillRect(x - 14, y - 28, 28, 13).fillRect(x - 10, y - 40, 20, 13).fillRect(x - 6, y - 51, 12, 13);
    g.fillStyle(0xf0cd67).fillRect(x - 2, y - 39, 4, 4).fillRect(x + 7, y - 25, 4, 4);
    g.fillStyle(0xf5f0e2).fillRect(x - 15, y - 29, 30, 3);
  }

  private drawLamp(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    g.fillStyle(0x30374f).fillRect(x - 2, y - 48, 4, 49).fillRect(x - 8, y - 50, 16, 4);
    g.fillStyle(0xf6d879).fillRect(x - 5, y - 59, 10, 10);
  }

  private drawPlayer(g: Phaser.GameObjects.Graphics, x: number): void {
    if (this.invulnerable > 0 && Math.floor(this.elapsed * 12) % 2 === 0) return;
    const y = GROUND_Y - 3 - this.motion.jumpHeight;
    const bodyY = y + (this.motion.crouching ? 18 : 0);
    const walking = this.controls.left !== this.controls.right;
    const step = walking ? Math.floor(this.elapsed * 9) % 2 : 0;
    const left = this.facing === 1 ? x - 13 : x - 23;
    g.fillStyle(0x372f49).fillRect(x - 12, bodyY - 27, 24, 21);
    g.fillStyle(0xe54d54).fillRect(x - 17, bodyY - 48, 34, 25);
    g.fillStyle(0xf4d16e).fillRect(x - 17, bodyY - 28, 34, 5);
    g.fillStyle(0xf5d5be).fillRect(x - 13, bodyY - 67, 26, 22);
    g.fillStyle(0xf6f0dc).fillRect(x - 15, bodyY - 51, 30, 14).fillRect(x - 11, bodyY - 42, 22, 8);
    g.fillStyle(0xb5384c).fillRect(x - 15, bodyY - 76, 30, 10).fillRect(x - 7, bodyY - 86, 20, 11).fillRect(x + 6, bodyY - 92, 12, 8);
    g.fillStyle(0xf5f0dc).fillRect(x - 15, bodyY - 67, 30, 4);
    g.fillStyle(0x372f49).fillRect(x + this.facing * 4, bodyY - 62, 3, 4);
    g.fillStyle(0xe54d54).fillRect(left, y - 5 + step * 2, 15, 5).fillRect(left + 17, y - 5 + (1 - step) * 2, 15, 5);
    g.fillStyle(0x775044).fillRect(x + this.facing * 16, bodyY - (this.shooting > 0 ? 42 : 39), 9, 8);
    g.fillStyle(0xf5d5be).fillRect(x + this.facing * 22, bodyY - (this.shooting > 0 ? 43 : 40), 7, 9);
    if (this.run.activeWeapon !== 'fists') {
      const gunX = x + this.facing * 28 - (this.facing === 1 ? 0 : 18);
      g.fillStyle(0x30374f).fillRect(gunX, bodyY - 43, 18, 8);
      g.fillStyle(0x20243b).fillRect(gunX + (this.facing === 1 ? 12 : 0), bodyY - 41, 7, 4);
    }
    if (this.shooting > 0 && this.run.activeWeapon !== 'fists') {
      g.fillStyle(0xffe178).fillRect(x + this.facing * 38 - 4, bodyY - 46, 8, 8);
      g.fillStyle(0xff9a53).fillRect(x + this.facing * 42 - 3, bodyY - 43, 6, 3);
    }
  }

  private drawEnemy(g: Phaser.GameObjects.Graphics, enemy: Enemy, cameraX: number): void {
    const x = enemy.x - cameraX;
    const y = enemy.y;
    const wobble = Math.floor(enemy.animation * 8) % 2;
    if (enemy.kind === 'gnome') {
      const runBob = enemy.sprinting ? Math.floor(enemy.animation * 18) % 2 * 2 : 0;
      g.fillStyle(0x397d55).fillRect(x - 11, y - 38 - runBob, 22, 27);
      g.fillStyle(0x72ad72).fillRect(x - 9, y - 50 - runBob, 18, 14);
      g.fillStyle(0x267046).fillRect(x - 9, y - 64 - runBob, 18, 13).fillRect(x - 4, y - 73 - runBob, 12, 10);
      g.fillStyle(0xf4d1aa).fillRect(x - 11, y - 47 - runBob, 22, 5);
      g.fillStyle(0x25283b).fillRect(x + 2, y - 46 - runBob, 3, 3);
    } else if (enemy.kind === 'snowman') {
      g.fillStyle(0xd8e8ec).fillCircle(x, y - 18, 20).fillCircle(x, y - 45, 14);
      g.fillStyle(0x273148).fillRect(x - 16, y - 63, 32, 5).fillRect(x - 10, y - 80, 20, 18);
      g.fillStyle(0x30364b).fillRect(x - 5, y - 49, 3, 3).fillRect(x + 5, y - 49, 3, 3);
      g.fillStyle(0xe87955).fillRect(x + 3, y - 44, 13, 4);
      g.fillStyle(0x9b4252).fillRect(x - 3, y - 30, 6, 4).fillRect(x - 3, y - 20, 6, 4);
    } else {
      g.fillStyle(0x665381).fillRect(x - 15, y - 37, 30, 33);
      g.fillStyle(0xe6d7ce).fillRect(x - 12, y - 57, 24, 22);
      g.fillStyle(0xd8d1c5).fillRect(x - 16, y - 60, 32, 7).fillRect(x - 10, y - 68, 23, 9);
      g.fillStyle(0x40344a).fillRect(x + 3, y - 50, 3, 3);
      g.fillStyle(0x7d604e).fillRect(x + this.facing * 13, y - 28 - wobble, 10, 9);
    }
    const footStep = enemy.sprinting ? wobble * 3 : 0;
    g.fillStyle(0x36324a).fillRect(x - 12, y - 4 + footStep, 10, 5).fillRect(x + 3, y - 4 + (enemy.sprinting ? (1 - wobble) * 3 : 0), 10, 5);
  }

  private drawProjectile(g: Phaser.GameObjects.Graphics, projectile: Projectile, cameraX: number): void {
    const x = projectile.x - cameraX;
    if (projectile.owner === 'enemy') {
      if (projectile.weapon === 'bag') {
        g.fillStyle(0x785643).fillRect(x - 7, projectile.y - 5, 14, 11);
        g.fillStyle(0xb78a58).fillRect(x - 4, projectile.y - 8, 8, 4);
        g.fillStyle(0x49394a).fillRect(x - 3, projectile.y - 2, 6, 3);
      } else {
        g.fillStyle(0xf4f0e4).fillRect(x - 5, projectile.y - 5, 10, 10);
      }
      return;
    }
    if (projectile.weapon === 'fireball') {
      g.fillStyle(0xfa8f45).fillRect(x - 9, projectile.y - 7, 18, 14);
      g.fillStyle(0xffdb72).fillRect(x - 5, projectile.y - 4, 9, 8);
    } else {
      const color = projectile.weapon === 'snowball' ? 0xf6f3e7 : 0xf4d47b;
      g.fillStyle(color).fillRect(x - 5, projectile.y - 3, 10, 6);
      if (projectile.weapon === 'shotgun') g.fillRect(x - 8, projectile.y - 2, 4, 4);
    }
  }

  private drawPickup(g: Phaser.GameObjects.Graphics, pickup: Pickup, cameraX: number): void {
    const x = pickup.x - cameraX;
    const y = pickup.y + Math.sin(this.elapsed * 4 + pickup.x) * 3;
    const color: Record<Weapon, number> = {
      fists: 0xf2d270,
      pistol: 0xf2d270,
      shotgun: 0xea8b74,
      snowball: 0x90d5db,
      fireball: 0xf98b4e,
    };
    g.fillStyle(0x36324a).fillRect(x - 13, y - 13, 26, 26);
    g.fillStyle(color[pickup.weapon]).fillRect(x - 10, y - 10, 20, 20);
    g.fillStyle(0x28273b).fillRect(x - 3, y - 5, 6, 10);
  }
}
