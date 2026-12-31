import Phaser from 'phaser';
import { completeSprintGnomeJumpOver, createEnemy, createLifePickup, createPickup, GNOME_CLEARANCE_HEIGHT, type Enemy, type EnemyKind, type Pickup, type Projectile } from './entities';
import { collectWeapon, defeatEnemy, hurtPlayer, newRun, recoverLife, spendAmmo, STARTING_LIVES, WEAPON_DETAILS, winRun, type RunState, type Weapon } from './rules';
import { advancePlayerMotion, newPlayerMotion } from './movement';
import { bossRage, createBoss, damageBoss, nextBossAttack, type Boss } from './boss';
import { createBossFireball, createEnemyProjectile, createProjectiles } from './weapons';
import { BOSS_TRIGGER_X, PLAYER_SPEED, STAGE_LENGTH, STAGE_NAMES, WORLD_LENGTH, stageAt } from './progression';

export interface Controls {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  fire: boolean;
  cheatNextLevel: boolean;
  paused: boolean;
}

export interface GameCallbacks {
  update(state: RunState, status: GameStatus): void;
  finish(state: RunState): void;
  sound(kind: 'shot' | 'hit' | 'pickup' | 'enemy' | 'hurt' | 'win'): void;
}

export interface GameStatus {
  stage: number;
  stageLabel: string;
  bossHealth?: number;
  bossMaxHealth?: number;
}

const WIDTH = 640;
const HEIGHT = 360;
const GROUND_Y = 300;
const FIST_REACH = 82;
const FIST_STUN_SECONDS = 0.65;
const ENEMY_KINDS: EnemyKind[] = ['gnome', 'snowman', 'old-lady'];
export class GameScene extends Phaser.Scene {
  private readonly controls: Controls;
  private readonly callbacks: GameCallbacks;
  private graphics!: Phaser.GameObjects.Graphics;
  private run = newRun();
  private playerX = 100;
  private facing: -1 | 1 = 1;
  private motion = newPlayerMotion();
  private boss: Boss | null = null;
  private bossTriggered = false;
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
    this.boss = null;
    this.bossTriggered = false;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [
      createPickup(390, GROUND_Y - 15, 'pistol', WEAPON_DETAILS.pistol.ammo ?? 0),
      createPickup(STAGE_LENGTH + 350, GROUND_Y - 15, 'shotgun', WEAPON_DETAILS.shotgun.ammo ?? 0),
      createPickup(STAGE_LENGTH * 2 + 350, GROUND_Y - 15, 'fireball', WEAPON_DETAILS.fireball.ammo ?? 0),
    ];
    this.spawnCooldown = 1.8;
    this.fireCooldown = 0;
    this.shooting = 0;
    this.invulnerable = 0;
    this.elapsed = 0;
    this.ended = false;
    this.graphics = this.add.graphics();
    // draw() applies cameraX manually, so the camera must not translate these graphics again.
    this.graphics.setScrollFactor(0);
    this.callbacks.update(this.run, this.hudStatus());
  }

  update(_time: number, delta: number): void {
    if (this.controls.paused || this.ended) return;
    const dt = Math.min(delta, 50) / 1000;
    if (this.controls.cheatNextLevel) this.advanceToNextLevel();
    this.elapsed += dt;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.shooting = Math.max(0, this.shooting - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.spawnCooldown -= dt;
    this.motion = advancePlayerMotion(this.motion, { up: this.controls.up, down: this.controls.down }, dt);

    const previousPlayerX = this.playerX;
    if (this.controls.left !== this.controls.right) {
      this.facing = this.controls.left ? -1 : 1;
      this.playerX += this.facing * PLAYER_SPEED * dt;
    }
    this.playerX = Phaser.Math.Clamp(this.playerX, 75, this.boss ? this.boss.x + 125 : WORLD_LENGTH);

    if (this.controls.fire && this.fireCooldown <= 0) this.fire();
    if (this.playerX >= BOSS_TRIGGER_X && !this.bossTriggered) this.startBossFight();
    if (!this.bossTriggered && this.spawnCooldown <= 0 && this.playerX < BOSS_TRIGGER_X - 350) this.spawnEnemy();

    this.updateBoss(dt);
    this.updateEnemies(dt, previousPlayerX);
    this.updateProjectiles(dt);
    this.collectPickups();
    this.cameraScroll();
    this.draw();
    this.callbacks.update(this.run, this.hudStatus());
  }

  private fire(): void {
    const weapon = this.run.activeWeapon;
    if (!spendAmmo(this.run)) return;
    this.shooting = 0.16;
    this.fireCooldown = weapon === 'shotgun' ? 0.65 : weapon === 'fists' ? 0.3 : 0.25;
    this.callbacks.sound('shot');

    if (weapon === 'fists') {
      const target = this.enemies.find((enemy) => enemy.health > 0
        && enemy.x * this.facing > this.playerX * this.facing
        && Math.abs(enemy.x - this.playerX) < FIST_REACH);
      if (target) this.damageEnemy(target, WEAPON_DETAILS.fists.damage, FIST_STUN_SECONDS);
      else if (this.boss && Math.abs(this.boss.x - this.playerX) < 90) this.hitBoss(WEAPON_DETAILS.fists.damage);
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

  private hudStatus(): GameStatus {
    const stage = stageAt(this.playerX);
    const status: GameStatus = { stage, stageLabel: STAGE_NAMES[stage - 1] ?? STAGE_NAMES[2] };
    if (!this.boss) return status;
    return { ...status, bossHealth: this.boss.health, bossMaxHealth: this.boss.maxHealth };
  }

  private startBossFight(): void {
    this.bossTriggered = true;
    this.enemies = [];
    this.projectiles = [];
    this.boss = createBoss(this.playerX + 380, GROUND_Y - 3);
  }

  private advanceToNextLevel(): void {
    this.controls.cheatNextLevel = false;
    if (this.bossTriggered) return;
    const stage = stageAt(this.playerX);
    this.playerX = stage < 3 ? stage * STAGE_LENGTH : BOSS_TRIGGER_X;
    this.enemies = [];
    this.projectiles = [];
    this.spawnCooldown = 1.8;
    if (this.playerX >= BOSS_TRIGGER_X) this.startBossFight();
  }

  private updateBoss(dt: number): void {
    const boss = this.boss;
    if (!boss) return;
    const rage = bossRage(boss);
    boss.animation += dt;
    boss.facing = this.playerX < boss.x ? -1 : 1;
    boss.attackCooldown -= dt;

    if (boss.jumpTimer >= 0) {
      boss.jumpTimer += dt;
      const duration = 1.15 - rage * 0.2;
      const progress = Math.min(1, boss.jumpTimer / duration);
      boss.jumpHeight = Math.sin(progress * Math.PI) * (125 + rage * 18);
      if (progress === 1) {
        boss.jumpTimer = -1;
        boss.jumpHeight = 0;
        for (const direction of [-1, 1] as const) {
          this.projectiles.push({
            x: boss.x + direction * 55,
            y: GROUND_Y - 6,
            velocityX: direction * (260 + rage * 60),
            velocityY: 0,
            damage: 1,
            owner: 'enemy',
            weapon: 'shockwave',
            lifetime: 3,
          });
        }
      }
    }

    if (boss.volleyShots > 0) {
      boss.volleyTimer -= dt;
      if (boss.volleyTimer <= 0) {
        const cannonX = boss.x + boss.facing * 58;
        const fireball = createBossFireball(cannonX, boss.y - 100 - boss.jumpHeight,
          this.playerX, GROUND_Y - 3 - this.motion.jumpHeight - (this.motion.crouching ? 20 : 46));
        const speedScale = 1 + rage * 0.3;
        fireball.velocityX *= speedScale;
        fireball.velocityY *= speedScale;
        this.projectiles.push(fireball);
        boss.volleyShots -= 1;
        boss.volleyTimer = 0.24;
      }
    }

    if (boss.jumpTimer < 0 && boss.volleyShots === 0 && boss.attackCooldown <= 0) {
      const attack = nextBossAttack(boss);
      if (attack === 'snowballs') {
        for (let shot = 0; shot < 2; shot += 1) {
          const snowball = createEnemyProjectile('boss-snowball', boss.x + boss.facing * 58,
            boss.y - 94 - boss.jumpHeight, boss.facing);
          const speedScale = 1 + rage * 0.3;
          snowball.velocityX *= speedScale;
          snowball.velocityY *= speedScale;
          this.projectiles.push(snowball);
        }
      } else if (attack === 'jump') {
        boss.jumpTimer = 0;
      } else {
        boss.volleyShots = 3 + Math.floor(rage * 2);
        boss.volleyTimer = 0;
      }
      boss.attackCooldown = Math.max(0.65, 1.8 - rage * 0.9) + Math.random() * 0.3;
    }

    const bossBottom = boss.y - boss.jumpHeight;
    const bossTop = bossBottom - 145;
    const playerBottom = GROUND_Y - 3 - this.motion.jumpHeight;
    const playerTop = playerBottom - (this.motion.crouching ? 74 : 92);
    if (this.invulnerable <= 0 && Math.abs(boss.x - this.playerX) < 70
      && playerBottom > bossTop && playerTop < bossBottom) {
      hurtPlayer(this.run);
      this.invulnerable = 1.2;
      this.callbacks.sound('hurt');
      if (this.run.outcome === 'lost') this.endGame();
    }
  }

  private hitBoss(damage: number): void {
    const boss = this.boss;
    if (!boss) return;
    damageBoss(boss, damage);
    this.callbacks.sound('hit');
    if (boss.health > 0) return;
    defeatEnemy(this.run, 1000);
    this.boss = null;
    winRun(this.run);
    this.ended = true;
    this.callbacks.sound('win');
    this.callbacks.finish(this.run);
  }

  private updateEnemies(dt: number, previousPlayerX: number): void {
    for (const enemy of this.enemies) {
      if (enemy.health <= 0) continue;
      enemy.animation += dt;
      const stunned = enemy.stunTimer > 0;
      if (stunned) enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
      else enemy.attackCooldown -= dt;
      const previousDistance = enemy.x - previousPlayerX;
      const distance = this.playerX - enemy.x;
      const attackRange = enemy.kind === 'old-lady' ? 285 : 320;
      const isRangedEnemy = enemy.kind === 'snowman' || enemy.kind === 'old-lady';
      if (stunned) {
        enemy.y = GROUND_Y - 3;
      } else {
        if (isRangedEnemy && Math.abs(distance) < attackRange) {
          if (enemy.attackCooldown <= 0) {
            const direction = distance < 0 ? -1 : 1;
            const attack = enemy.kind === 'old-lady' ? 'bag' : 'snowball';
            this.projectiles.push(createEnemyProjectile(attack, enemy.x + direction * 13, enemy.y - 44, direction, Math.random, enemy));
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
      }

      const enemyHeight = enemy.kind === 'snowman' ? 80 : enemy.kind === 'gnome' ? 73 : 68;
      const playerBottom = GROUND_Y - 3 - this.motion.jumpHeight;
      const playerTop = playerBottom - (this.motion.crouching ? 74 : 92);
      const overlapsVertically = playerBottom > enemy.y - enemyHeight && playerTop < enemy.y;
      const currentDistance = enemy.x - this.playerX;
      if (enemy.sprinting && Math.abs(currentDistance) < 34 && overlapsVertically
        && this.motion.jumpHeight < GNOME_CLEARANCE_HEIGHT) {
        enemy.jumpOverFailed = true;
      }
      if (completeSprintGnomeJumpOver(enemy, previousDistance, currentDistance, this.motion.jumpHeight)
        && this.run.lives < STARTING_LIVES) {
        const dropX = this.playerX + (previousDistance > 0 ? -55 : 55);
        this.pickups.push(createLifePickup(dropX, GROUND_Y - 15));
      }
      if (!stunned && this.invulnerable <= 0 && Math.abs(currentDistance) < 34 && overlapsVertically) {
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
        } else if (this.boss && Math.abs(this.boss.x - projectile.x) < 65
          && Math.abs(this.boss.y - this.boss.jumpHeight - 78 - projectile.y) < 100) {
          this.hitBoss(projectile.damage);
          projectile.lifetime = 0;
        }
      } else {
        if (projectile.weapon === 'shockwave') {
          if (Math.abs(projectile.x - this.playerX) < 28 && this.motion.jumpHeight < 48 && this.invulnerable <= 0) {
            hurtPlayer(this.run);
            this.invulnerable = 1.2;
            projectile.lifetime = 0;
            this.callbacks.sound('hurt');
            if (this.run.outcome === 'lost') this.endGame();
          }
          continue;
        }
        const playerCenterY = GROUND_Y - 3 - this.motion.jumpHeight - (this.motion.crouching ? 20 : 46);
        const projectileRadius = projectile.weapon === 'boss-snowball' ? 15 : projectile.weapon === 'boss-fireball' ? 11 : 5;
        const playerHitRadius = this.motion.crouching ? 8 : 34;
        if (Math.abs(projectile.x - this.playerX) >= 24
          || Math.abs(projectile.y - playerCenterY) >= playerHitRadius + projectileRadius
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

  private damageEnemy(enemy: Enemy, damage: number, stunSeconds = 0): void {
    if (enemy.health <= 0) return;
    enemy.health -= damage;
    if (stunSeconds > 0) {
      enemy.stunTimer = Math.max(enemy.stunTimer, stunSeconds);
      this.projectiles = this.projectiles.filter((projectile) => projectile.sourceEnemy !== enemy);
    }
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
      if (pickup.kind === 'life') {
        if (!recoverLife(this.run)) return true;
      } else {
        collectWeapon(this.run, pickup.weapon, pickup.ammo);
      }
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
    if (this.boss) this.drawBoss(g, this.boss, cameraX);
    for (const projectile of this.projectiles) this.drawProjectile(g, projectile, cameraX);
    this.drawPlayer(g, this.playerX - cameraX);
  }

  private drawBackground(g: Phaser.GameObjects.Graphics, cameraX: number): void {
    const stage = stageAt(this.playerX);
    g.fillStyle(stage === 3 ? 0x302b4b : stage === 2 ? 0x25334d : 0x192644).fillRect(0, 0, WIDTH, HEIGHT);
    const distantColor = stage === 3 ? 0x504366 : stage === 2 ? 0x40516a : 0x324765;
    g.fillStyle(distantColor);
    for (let i = 0; i < 13; i += 1) {
      const x = ((i * 83 - cameraX * 0.2) % (WIDTH + 83) + WIDTH + 83) % (WIDTH + 83) - 40;
      const height = 50 + (i % 3) * 18;
      g.fillRect(x, 205 - height, 50, height);
      g.fillStyle(0xf6d783).fillRect(x + 10, 178 - height, 6, 8).fillRect(x + 30, 188 - height, 6, 8);
      g.fillStyle(distantColor);
    }
    for (let i = 0; i < 6; i += 1) {
      const worldX = Math.floor(cameraX / 160) * 160 + i * 160;
      const x = worldX - cameraX;
      this.drawHouse(g, x, 205, i, stage);
      if (stage === 1) {
        this.drawTree(g, x + 120, 294);
        if (i % 2 === 0) this.drawLamp(g, x + 83, 295);
      } else if (stage === 2) {
        this.drawVillaFence(g, x, 295);
        this.drawTree(g, x + 120, 294);
      } else {
        this.drawSquareDecor(g, x + 80, 295, worldX);
      }
    }
    g.fillStyle(stage === 3 ? 0xb9cbd5 : 0xc9d9e3).fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
    g.fillStyle(0x728a9a).fillRect(0, GROUND_Y + 18, WIDTH, 3);
    for (let i = 0; i < 17; i += 1) {
      const x = ((i * 47 - cameraX * 0.7) % (WIDTH + 47) + WIDTH + 47) % (WIDTH + 47);
      const y = 18 + ((i * 39 + Math.floor(this.elapsed * 42)) % 175);
      g.fillStyle(0xe4f1f5).fillRect(x, y, 3, 3);
    }
    g.fillStyle(0x7992a4).fillRect(0, GROUND_Y + 32, WIDTH, 3);
  }

  private drawHouse(g: Phaser.GameObjects.Graphics, x: number, y: number, variant: number, stage: number): void {
    if (stage === 2) {
      const villaColor = [0xe3c9a1, 0xd8b2a1, 0xcbb9a2][variant % 3] ?? 0xe3c9a1;
      g.fillStyle(0x493c55).fillRect(x + 4, y - 63, 88, 66);
      g.fillStyle(villaColor).fillRect(x + 10, y - 54, 76, 57);
      g.fillStyle(0xf1eee1).fillRect(x + 4, y - 60, 88, 8);
      g.fillStyle(0x9b5268).fillRect(x + 3, y - 67, 90, 8);
      g.fillStyle(0x54718a).fillRect(x + 18, y - 40, 16, 16).fillRect(x + 59, y - 40, 16, 16);
      g.fillStyle(0xf6d783).fillRect(x + 21, y - 37, 10, 10).fillRect(x + 62, y - 37, 10, 10);
      g.fillStyle(0x493c55).fillRect(x + 41, y - 22, 16, 25);
      g.fillStyle(0x95d8c6).fillRect(x + 10, y - 63, 6, 5).fillRect(x + 25, y - 63, 6, 5)
        .fillRect(x + 40, y - 63, 6, 5).fillRect(x + 55, y - 63, 6, 5).fillRect(x + 70, y - 63, 6, 5);
      return;
    }
    if (stage === 3) {
      g.fillStyle(0x403752).fillRect(x + 5, y - 58, 90, 61);
      g.fillStyle(variant % 2 === 0 ? 0x85546d : 0x5d6689).fillRect(x + 10, y - 49, 80, 52);
      g.fillStyle(0xe8e5d7).fillRect(x + 3, y - 57, 94, 8);
      g.fillStyle(0x67445d).fillRect(x + 20, y - 36, 20, 20).fillRect(x + 59, y - 36, 20, 20);
      g.fillStyle(0xf4d16e).fillRect(x + 24, y - 32, 12, 12).fillRect(x + 63, y - 32, 12, 12);
      g.fillStyle(0x342d49).fillRect(x + 43, y - 20, 16, 23);
      g.fillStyle(0xeb7180).fillRect(x + 40, y - 63, 19, 5);
      return;
    }
    const colors = [0x9b5268, 0x647ca0, 0x946c50];
    g.fillStyle(0x3c334e).fillRect(x + 9, y - 53, 65, 55);
    g.fillStyle(colors[variant % colors.length] ?? 0x9b5268).fillRect(x + 13, y - 45, 57, 48);
    g.fillStyle(0xe6edf0).fillRect(x + 7, y - 51, 69, 8);
    g.fillStyle(0xf7d071).fillRect(x + 20, y - 32, 10, 12).fillRect(x + 51, y - 32, 10, 12);
    g.fillStyle(0x463d55).fillRect(x + 36, y - 22, 12, 25);
  }

  private drawVillaFence(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    g.fillStyle(0x6a5560).fillRect(x, y - 20, 150, 4).fillRect(x, y - 8, 150, 4);
    g.fillStyle(0xeee4d0);
    for (let post = 0; post <= 150; post += 15) g.fillRect(x + post, y - 29, 4, 25);
    g.fillStyle(0xe67880).fillRect(x + 28, y - 18, 5, 5).fillRect(x + 88, y - 18, 5, 5);
  }

  private drawSquareDecor(g: Phaser.GameObjects.Graphics, x: number, y: number, worldX: number): void {
    if (Math.floor(worldX / 160) % 3 === 1) {
      g.fillStyle(0x654958).fillRect(x - 5, y - 18, 10, 19);
      g.fillStyle(0x26725f).fillRect(x - 34, y - 28, 68, 13).fillRect(x - 26, y - 42, 52, 14)
        .fillRect(x - 17, y - 56, 34, 14).fillRect(x - 8, y - 70, 16, 14);
      g.fillStyle(0xf3cb73).fillRect(x - 3, y - 80, 6, 8).fillRect(x - 24, y - 44, 5, 5)
        .fillRect(x + 18, y - 32, 5, 5);
      g.fillStyle(0xe7f0e7).fillRect(x - 35, y - 29, 70, 4);
    } else {
      g.fillStyle(0x503b58).fillRect(x - 30, y - 25, 60, 26);
      g.fillStyle(0xc85f71).fillRect(x - 27, y - 22, 54, 20);
      g.fillStyle(0xf1d17a).fillRect(x - 20, y - 17, 10, 10).fillRect(x + 10, y - 17, 10, 10);
      g.fillStyle(0xede8d9).fillRect(x - 34, y - 29, 68, 5);
    }
    g.fillStyle(0xf5c868).fillRect(x - 46, y - 104, 7, 7).fillRect(x - 14, y - 111, 7, 7)
      .fillRect(x + 18, y - 108, 7, 7).fillRect(x + 43, y - 99, 7, 7);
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
    if (enemy.stunTimer > 0) {
      const sparkle = Math.floor(enemy.animation * 12) % 2;
      g.fillStyle(0xf4d16e).fillRect(x - 12, y - 84 + sparkle * 3, 5, 5).fillRect(x + 7, y - 91 + sparkle * 3, 5, 5);
    }
  }

  private drawBoss(g: Phaser.GameObjects.Graphics, boss: Boss, cameraX: number): void {
    const x = boss.x - cameraX;
    const y = boss.y - boss.jumpHeight;
    const stomp = boss.jumpTimer < 0 && Math.floor(boss.animation * 5) % 2 === 1 ? 1 : 0;
    const footY = y - 4 + stomp * 2;
    g.fillStyle(0x322d43).fillRect(x - 47, footY - 18, 30, 18).fillRect(x + 17, footY - 18, 30, 18);
    g.fillStyle(0x3e9a4f).fillRect(x - 51, y - 112, 102, 94);
    g.fillStyle(0x4ab45a).fillRect(x - 47, y - 155, 94, 58);
    g.fillStyle(0x3e9a4f).fillRect(x - 69, y - 104, 24, 55).fillRect(x + 45, y - 104, 24, 55);
    g.fillStyle(0x338242).fillRect(x - 58, y - 57, 20, 18).fillRect(x + 38, y - 57, 20, 18);
    g.fillStyle(0xf4d16e).fillRect(x - 53, y - 72, 106, 19);
    g.fillStyle(0x9c354d).fillRect(x - 52, y - 70, 104, 13);
    g.fillStyle(0xf4d16e).fillRect(x - 8, y - 73, 16, 20);
    g.fillStyle(0x7d293f).fillRect(x - 3, y - 68, 6, 10);
    g.fillStyle(0xd23e4e).fillRect(x - 28, y - 132, 17, 7).fillRect(x + 11, y - 132, 17, 7);
    g.fillStyle(0xf7a1a0).fillRect(x - 25, y - 131, 6, 5).fillRect(x + 14, y - 131, 6, 5);
    g.fillStyle(0x253148).fillRect(x - 8, y - 112, 17, 5).fillRect(x - 4, y - 107, 9, 4);
    g.fillStyle(0xdda84e).fillRect(x - 25, y - 166, 50, 11).fillRect(x - 18, y - 181, 12, 17)
      .fillRect(x - 4, y - 190, 12, 26).fillRect(x + 10, y - 176, 12, 12);
    g.fillStyle(0xf5e2a2).fillRect(x - 20, y - 168, 40, 4);

    const cannonX = boss.facing === 1 ? x + 54 : x - 112;
    g.fillStyle(0x35334b).fillRect(cannonX, y - 98, 58, 24);
    g.fillStyle(0x5b5267).fillRect(cannonX + (boss.facing === 1 ? 14 : 0), y - 103, 37, 6);
    g.fillStyle(0x262940).fillRect(cannonX + (boss.facing === 1 ? 44 : 0), y - 95, 14, 18);
    g.fillStyle(0xe4c36e).fillRect(cannonX + (boss.facing === 1 ? 7 : 49), y - 93, 7, 14);
  }

  private drawProjectile(g: Phaser.GameObjects.Graphics, projectile: Projectile, cameraX: number): void {
    const x = projectile.x - cameraX;
    if (projectile.owner === 'enemy') {
      if (projectile.weapon === 'shockwave') {
        g.fillStyle(0xf4d16e).fillRect(x - 14, projectile.y - 5, 28, 8);
        g.fillStyle(0xf4f0e4).fillRect(x - 8, projectile.y - 11, 5, 6).fillRect(x + 4, projectile.y - 13, 5, 8);
      } else if (projectile.weapon === 'bag') {
        g.fillStyle(0x785643).fillRect(x - 7, projectile.y - 5, 14, 11);
        g.fillStyle(0xb78a58).fillRect(x - 4, projectile.y - 8, 8, 4);
        g.fillStyle(0x49394a).fillRect(x - 3, projectile.y - 2, 6, 3);
      } else if (projectile.weapon === 'boss-snowball') {
        g.fillStyle(0x8db6c3).fillRect(x - 14, projectile.y - 14, 28, 28);
        g.fillStyle(0xf7f5e9).fillRect(x - 10, projectile.y - 12, 18, 9).fillRect(x - 12, projectile.y - 2, 22, 12);
        g.fillStyle(0x9b5268).fillRect(x - 12, projectile.y + 8, 24, 5);
      } else if (projectile.weapon === 'boss-fireball') {
        g.fillStyle(0xc8494c).fillRect(x - 13, projectile.y - 12, 26, 24);
        g.fillStyle(0xfa8f45).fillRect(x - 8, projectile.y - 9, 17, 18);
        g.fillStyle(0xffdb72).fillRect(x - 4, projectile.y - 5, 9, 10);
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
    if (pickup.kind === 'life') {
      g.fillStyle(0x36324a).fillRect(x - 13, y - 13, 26, 26);
      g.fillStyle(0xe54d54).fillRect(x - 9, y - 7, 7, 7).fillRect(x + 2, y - 7, 7, 7)
        .fillRect(x - 12, y - 3, 24, 7).fillRect(x - 8, y + 4, 16, 5).fillRect(x - 4, y + 9, 8, 3);
      g.fillStyle(0xf5f0dc).fillRect(x - 2, y - 5, 4, 12).fillRect(x - 6, y - 1, 12, 4);
      return;
    }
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
