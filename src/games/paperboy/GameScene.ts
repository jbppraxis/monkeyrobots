import Phaser from 'phaser';
import { advance, collide, deliver, newRun, type RunState } from './rules';

export interface Controls {
  left: boolean;
  right: boolean;
  throw: boolean;
  paused: boolean;
}

export interface GameCallbacks {
  update(state: RunState): void;
  finish(state: RunState): void;
  sound(kind: 'throw' | 'delivery' | 'hit' | 'win'): void;
}

interface Target {
  distance: number;
  side: -1 | 1;
  delivered: boolean;
}

interface Obstacle {
  distance: number;
  x: number;
  hit: boolean;
  kind: 'car' | 'bin';
}

interface Paper {
  x: number;
  y: number;
  direction: -1 | 1;
}

const WIDTH = 480;
const HEIGHT = 600;
const PLAYER_Y = 485;
const SPEED = 130;

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    this.scene.start('menu');
  }
}

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create(): void {
    const graphics = this.add.graphics();
    graphics.fillStyle(0x86b86a).fillRect(0, 0, WIDTH, HEIGHT);
    graphics.fillStyle(0x465575).fillRect(105, 0, 270, HEIGHT);
    graphics.fillStyle(0xf2d19a);
    for (let y = 0; y < HEIGHT; y += 110) graphics.fillRect(235, y, 10, 55);
    graphics.fillStyle(0xf3c778).fillRect(215, 380, 50, 80);
    graphics.fillStyle(0xe76f68).fillRect(220, 365, 40, 35);
    graphics.fillStyle(0xf5c49f).fillRect(226, 346, 28, 22);
    graphics.fillStyle(0x252941).fillRect(225, 325, 30, 22);
    graphics.fillStyle(0x252941).fillRect(230, 456, 20, 45);
  }
}

export class GameScene extends Phaser.Scene {
  private readonly controls: Controls;
  private readonly callbacks: GameCallbacks;
  private graphics!: Phaser.GameObjects.Graphics;
  private run = newRun();
  private playerX = 240;
  private targets: Target[] = [];
  private obstacles: Obstacle[] = [];
  private papers: Paper[] = [];
  private throwCooldown = 0;
  private invulnerable = 0;
  private ended = false;

  constructor(controls: Controls, callbacks: GameCallbacks) {
    super('game');
    this.controls = controls;
    this.callbacks = callbacks;
  }

  create(): void {
    this.run = newRun();
    this.playerX = 240;
    this.papers = [];
    this.throwCooldown = 0;
    this.invulnerable = 0;
    this.ended = false;
    this.targets = Array.from({ length: 16 }, (_, index) => ({
      distance: 420 + index * 270,
      side: index % 2 === 0 ? -1 : 1,
      delivered: false,
    }));
    this.obstacles = Array.from({ length: 11 }, (_, index) => ({
      distance: 750 + index * 350,
      x: [155, 240, 325][index % 3] ?? 240,
      hit: false,
      kind: index % 2 === 0 ? 'car' : 'bin',
    }));
    this.graphics = this.add.graphics();
    this.callbacks.update(this.run);
    this.draw();
  }

  update(_time: number, delta: number): void {
    if (this.controls.paused || this.ended) return;
    const dt = Math.min(delta, 50) / 1000;
    this.playerX = Phaser.Math.Clamp(this.playerX + (Number(this.controls.right) - Number(this.controls.left)) * 220 * dt, 126, 354);
    this.throwCooldown -= dt;
    this.invulnerable = Math.max(0, this.invulnerable - dt);

    if (this.controls.throw && this.throwCooldown <= 0) {
      this.papers.push({ x: this.playerX, y: PLAYER_Y, direction: this.playerX < WIDTH / 2 ? -1 : 1 });
      this.throwCooldown = 0.35;
      this.callbacks.sound('throw');
    }

    advance(this.run, SPEED * dt);
    for (const paper of this.papers) {
      paper.x += paper.direction * 320 * dt;
      paper.y += SPEED * dt;
      for (const target of this.targets) {
        const targetX = target.side < 0 ? 105 : 375;
        const targetY = PLAYER_Y - (target.distance - this.run.distance);
        if (!target.delivered && Math.abs(paper.x - targetX) < 20 && Math.abs(paper.y - targetY) < 35) {
          target.delivered = true;
          paper.x = -100;
          deliver(this.run);
          this.callbacks.sound('delivery');
        }
      }
    }
    this.papers = this.papers.filter((paper) => paper.x > -20 && paper.x < WIDTH + 20 && paper.y < HEIGHT + 20);

    for (const obstacle of this.obstacles) {
      const y = PLAYER_Y - (obstacle.distance - this.run.distance);
      if (!obstacle.hit && this.invulnerable <= 0 && Math.abs(this.playerX - obstacle.x) < 27 && Math.abs(PLAYER_Y - y) < 35) {
        obstacle.hit = true;
        this.invulnerable = 1.5;
        collide(this.run);
        this.callbacks.sound('hit');
      }
    }
    this.draw();
    this.callbacks.update(this.run);
    if (this.run.outcome !== 'playing') {
      this.ended = true;
      if (this.run.outcome === 'won') this.callbacks.sound('win');
      this.callbacks.finish(this.run);
    }
  }

  private draw(): void {
    const g = this.graphics;
    const distance = this.run.distance;
    g.clear();
    g.fillStyle(0x83b56c).fillRect(0, 0, WIDTH, HEIGHT);
    g.fillStyle(0xe9c999).fillRect(90, 0, 25, HEIGHT).fillRect(365, 0, 25, HEIGHT);
    g.fillStyle(0x485575).fillRect(115, 0, 250, HEIGHT);
    g.fillStyle(0xf1d8a4);
    for (let y = -100 + (distance % 110); y < HEIGHT; y += 110) g.fillRect(236, y, 8, 52);

    for (let row = -1; row < 5; row++) {
      const y = row * 180 + (distance % 180);
      this.house(4, y, row % 2 === 0 ? 0xe9a46d : 0xdd817a);
      this.house(398, y + 85, row % 2 === 0 ? 0xdd817a : 0xe9a46d);
    }

    for (const target of this.targets) {
      const x = target.side < 0 ? 105 : 375;
      const y = PLAYER_Y - (target.distance - distance);
      if (y < -30 || y > HEIGHT + 30) continue;
      g.fillStyle(0x67445d).fillRect(x - 3, y, 6, 20);
      g.fillStyle(target.delivered ? 0x72d69a : 0xf6e9c6).fillRect(x - 10, y - 10, 20, 14);
      g.fillStyle(0xe3676d).fillRect(x + 7, y - 15, 4, 10);
    }
    for (const obstacle of this.obstacles) {
      const y = PLAYER_Y - (obstacle.distance - distance);
      if (y < -50 || y > HEIGHT + 50) continue;
      if (obstacle.kind === 'car') {
        g.fillStyle(0x252941).fillRect(obstacle.x - 26, y - 25, 52, 50);
        g.fillStyle(0xe36e72).fillRect(obstacle.x - 21, y - 31, 42, 62);
        g.fillStyle(0xa6dfe4).fillRect(obstacle.x - 16, y - 20, 32, 16);
        g.fillStyle(0xf6d598).fillRect(obstacle.x - 16, y + 22, 8, 5).fillRect(obstacle.x + 8, y + 22, 8, 5);
      } else {
        g.fillStyle(0x273b4d).fillRect(obstacle.x - 17, y - 18, 34, 36);
        g.fillStyle(0x8bc5ac).fillRect(obstacle.x - 14, y - 15, 28, 30);
        g.fillStyle(0x273b4d).fillRect(obstacle.x - 18, y - 20, 36, 5);
      }
    }
    g.fillStyle(0xfff3d9);
    for (const paper of this.papers) g.fillRect(paper.x - 8, paper.y - 5, 16, 10);

    if (this.invulnerable <= 0 || Math.floor(this.invulnerable * 8) % 2 === 0) {
      const x = this.playerX;
      const pedal = Math.floor(distance / 25) % 2;
      g.fillStyle(0x20243b).fillRect(x - 6, PLAYER_Y - 36, 12, 24).fillRect(x - 6, PLAYER_Y + 18, 12, 24);
      g.fillStyle(0xf5d17c).fillRect(x - 13, PLAYER_Y - 19, 26, 40);
      g.fillStyle(0xe26869).fillRect(x - 15, PLAYER_Y - 21, 30, 19);
      g.fillStyle(0xf4c59f).fillRect(x - 10, PLAYER_Y - 32, 20, 14);
      g.fillStyle(0x283047).fillRect(x - 11, PLAYER_Y - 37, 22, 9);
      g.fillStyle(0x34445e).fillRect(x - 19, PLAYER_Y + (pedal ? 6 : 13), 7, 16).fillRect(x + 12, PLAYER_Y + (pedal ? 13 : 6), 7, 16);
    }
  }

  private house(x: number, y: number, color: number): void {
    const g = this.graphics;
    g.fillStyle(0x765276).fillRect(x, y, 78, 64);
    g.fillStyle(color).fillRect(x + 5, y + 16, 68, 52);
    g.fillStyle(0x94d8dd).fillRect(x + 13, y + 27, 16, 16).fillRect(x + 48, y + 27, 16, 16);
    g.fillStyle(0x765276).fillRect(x + 33, y + 41, 12, 27);
  }
}
