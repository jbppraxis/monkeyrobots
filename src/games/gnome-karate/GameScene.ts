import Phaser from 'phaser';
import { createOpponentAI, updateOpponentAI } from './ai';
import { advanceBonus, catchGift, createBonusState, hitBySnowball, type BonusState } from './bonus';
import { advanceMatchTimer, awardPoint, newMatch, resolveStrike, type MatchState, type MatchSide } from './combat';
import { ARENA_HEIGHT, ARENA_WIDTH, FIGHTER_MAX_X, FIGHTER_MIN_X, FLOOR_Y, drawDojo } from './arena';
import { applyHitStun, attackPhase, createFighter, faceEachOther, updateFighter, type Fighter, type FighterInput } from './fighter';

export interface Controls {
  left: boolean;
  right: boolean;
  jump: boolean;
  punch: boolean;
  highKick: boolean;
  lowKick: boolean;
  block: boolean;
  started: boolean;
  paused: boolean;
}

export type GamePhase = 'fight' | 'match-result' | 'bonus' | 'result';

export interface GameStatus {
  phase: GamePhase;
  matchWinner: MatchSide | null;
  playerScore: number;
  opponentScore: number;
  secondsLeft: number;
  suddenDeath: boolean;
  bonusScore: number;
  bonusSecondsLeft: number;
}

export interface GameResult {
  playerScore: number;
  opponentScore: number;
  bonusScore: number;
  totalScore: number;
  won: boolean;
}

export interface GameCallbacks {
  update(status: GameStatus): void;
  finish(result: GameResult): void;
  sound(kind: 'attack' | 'hit' | 'block' | 'point' | 'catch' | 'hurt' | 'win'): void;
}

interface FallingItem {
  kind: 'gift' | 'snowball';
  x: number;
  y: number;
  speed: number;
  drift: number;
}

const PLAYER_STUN_SECONDS = 0.48;
const HIT_PROTECTION_SECONDS = 1.1;
const SEPARATION = 36;
const BONUS_CATCHER_Y = 306;

export class GameScene extends Phaser.Scene {
  private readonly controls: Controls;
  private readonly callbacks: GameCallbacks;
  private graphics!: Phaser.GameObjects.Graphics;
  private match: MatchState = newMatch();
  private bonus: BonusState = createBonusState();
  private player: Fighter = createFighter('player', 245);
  private opponent: Fighter = createFighter('opponent', 395);
  private opponentAI = createOpponentAI();
  private phase: GamePhase = 'fight';
  private phaseTimer = 0;
  private elapsed = 0;
  private bonusX = ARENA_WIDTH / 2;
  private bonusItems: FallingItem[] = [];
  private bonusSpawnTimer = 0.45;
  private bonusHitFlash = 0;

  constructor(controls: Controls, callbacks: GameCallbacks) {
    super('gnome-karate');
    this.controls = controls;
    this.callbacks = callbacks;
  }

  create(): void {
    this.match = newMatch();
    this.bonus = createBonusState();
    this.player = createFighter('player', 235);
    this.opponent = createFighter('opponent', 405);
    this.opponentAI = createOpponentAI();
    this.phase = 'fight';
    this.phaseTimer = 0;
    this.elapsed = 0;
    this.bonusX = ARENA_WIDTH / 2;
    this.bonusItems = [];
    this.bonusSpawnTimer = 0.45;
    this.bonusHitFlash = 0;
    this.graphics = this.add.graphics().setScrollFactor(0);
    this.callbacks.update(this.status());
    this.draw();
  }

  update(_time: number, delta: number): void {
    if (!this.controls.started || this.controls.paused || this.phase === 'result') return;
    const dt = Math.min(delta, 50) / 1000;
    this.elapsed += dt;
    if (this.phase === 'fight') this.updateFight(dt);
    else if (this.phase === 'match-result') this.updateMatchResult(dt);
    else this.updateBonus(dt);
    this.draw();
    this.callbacks.update(this.status());
  }

  private updateFight(dt: number): void {
    advanceMatchTimer(this.match, dt);
    const playerInput: FighterInput = {
      move: this.controls.left === this.controls.right ? 0 : this.controls.left ? -1 : 1,
      jump: this.controls.jump,
      block: this.controls.block,
      attack: this.controls.punch ? 'punch' : this.controls.highKick ? 'high-kick' : this.controls.lowKick ? 'low-kick' : null,
    };
    const opponentInput = updateOpponentAI(this.opponentAI, this.opponent, this.player, dt);
    updateFighter(this.player, playerInput, dt, FIGHTER_MIN_X, FIGHTER_MAX_X);
    updateFighter(this.opponent, opponentInput, dt, FIGHTER_MIN_X, FIGHTER_MAX_X);
    faceEachOther(this.player, this.opponent);
    this.separateFighters();
    this.resolveAttacks();

    if (this.match.outcome !== 'playing') {
      this.phase = 'match-result';
      this.phaseTimer = 3.5;
      if (this.match.outcome === 'player-won') this.callbacks.sound('win');
    } else if (this.match.suddenDeath && this.match.secondsLeft === 0) {
      this.phaseTimer = 0;
    }
  }

  private resolveAttacks(): void {
    this.resolveAttack(this.player, this.opponent, 'player');
    this.resolveAttack(this.opponent, this.player, 'opponent');
  }

  private resolveAttack(attacker: Fighter, defender: Fighter, side: MatchSide): void {
    if (this.match.outcome !== 'playing' || !attacker.attack || attacker.attackLanded || attackPhase(attacker) !== 'active') return;
    const strike = resolveStrike({
      attack: attacker.attack,
      attackerX: attacker.x,
      attackerFacing: attacker.facing,
      defenderX: defender.x,
      defenderFacing: defender.facing,
      defenderBlocking: defender.blocking,
      defenderCrouching: defender.crouching,
      defenderJumping: defender.jumpHeight > 36,
      defenderInRecovery: attackPhase(defender) === 'recovery',
    });
    if (strike === 'miss') return;

    attacker.attackLanded = true;
    if (defender.invulnerable > 0) return;
    if (strike === 'blocked') {
      this.callbacks.sound('block');
      return;
    }

    awardPoint(this.match, side, strike === 'counter' ? 2 : 1);
    applyHitStun(defender, PLAYER_STUN_SECONDS, HIT_PROTECTION_SECONDS);
    this.callbacks.sound('point');
    if (side === 'player') attacker.flash = 0.12;
  }

  private separateFighters(): void {
    const difference = this.opponent.x - this.player.x;
    if (Math.abs(difference) >= SEPARATION) return;
    const direction = difference >= 0 ? 1 : -1;
    const midpoint = (this.player.x + this.opponent.x) / 2;
    this.player.x = Phaser.Math.Clamp(midpoint - direction * SEPARATION / 2, FIGHTER_MIN_X, FIGHTER_MAX_X);
    this.opponent.x = Phaser.Math.Clamp(midpoint + direction * SEPARATION / 2, FIGHTER_MIN_X, FIGHTER_MAX_X);
  }

  private updateMatchResult(dt: number): void {
    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) {
      if (this.match.outcome === 'opponent-won') {
        this.finishGame();
        return;
      }
      this.bonus = createBonusState();
      this.bonusItems = [];
      this.bonusSpawnTimer = 0.35;
      this.phase = 'bonus';
    }
  }

  private updateBonus(dt: number): void {
    advanceBonus(this.bonus, dt);
    this.bonusHitFlash = Math.max(0, this.bonusHitFlash - dt);
    const movement = Number(this.controls.right) - Number(this.controls.left);
    this.bonusX = Phaser.Math.Clamp(this.bonusX + movement * 250 * dt, 28, ARENA_WIDTH - 28);
    this.bonusSpawnTimer -= dt;
    if (this.bonusSpawnTimer <= 0 && this.bonus.outcome === 'playing') {
      this.bonusItems.push({
        kind: Math.random() < 0.27 ? 'snowball' : 'gift',
        x: 24 + Math.random() * (ARENA_WIDTH - 48),
        y: -18,
        speed: 105 + Math.random() * 95,
        drift: (Math.random() - 0.5) * 44,
      });
      this.bonusSpawnTimer = 0.32 + Math.random() * 0.36;
    }

    for (const item of this.bonusItems) {
      item.y += item.speed * dt;
      item.x += item.drift * dt;
      if (item.y >= BONUS_CATCHER_Y - 9 && item.y <= BONUS_CATCHER_Y + 18 && Math.abs(item.x - this.bonusX) < 30) {
        item.y = ARENA_HEIGHT + 100;
        if (item.kind === 'gift') {
          catchGift(this.bonus);
          this.callbacks.sound('catch');
        } else {
          hitBySnowball(this.bonus);
          this.bonusHitFlash = 0.35;
          this.callbacks.sound('hurt');
        }
      }
    }
    this.bonusItems = this.bonusItems.filter((item) => item.y < ARENA_HEIGHT + 20);
    if (this.bonus.outcome === 'complete') this.finishGame();
  }

  private finishGame(): void {
    if (this.phase === 'result') return;
    this.phase = 'result';
    const totalScore = this.match.playerScore * 1000 + this.bonus.score;
    this.callbacks.finish({
      playerScore: this.match.playerScore,
      opponentScore: this.match.opponentScore,
      bonusScore: this.bonus.score,
      totalScore,
      won: this.match.outcome === 'player-won',
    });
  }

  public skipBonus(): void {
    if (this.phase === 'bonus') this.finishGame();
  }

  private status(): GameStatus {
    return {
      phase: this.phase,
      matchWinner: this.match.outcome === 'playing' ? null : this.match.outcome === 'player-won' ? 'player' : 'opponent',
      playerScore: this.match.playerScore,
      opponentScore: this.match.opponentScore,
      secondsLeft: this.match.secondsLeft,
      suddenDeath: this.match.suddenDeath,
      bonusScore: this.bonus.score,
      bonusSecondsLeft: this.bonus.secondsLeft,
    };
  }

  private draw(): void {
    const g = this.graphics;
    drawDojo(g, this.elapsed);
    if (this.phase === 'bonus') {
      this.drawBonus(g);
      return;
    }
    this.drawFighter(g, this.player);
    this.drawFighter(g, this.opponent);
    if (this.phase === 'match-result') this.drawMatchResult(g);
  }

  private drawFighter(g: Phaser.GameObjects.Graphics, fighter: Fighter): void {
    if (fighter.invulnerable > 0 && Math.floor(fighter.invulnerable * 10) % 2 === 0) return;
    const x = Math.round(fighter.x);
    const feet = FLOOR_Y - fighter.jumpHeight;
    const facing = fighter.facing;
    const isPlayer = fighter.side === 'player';
    const color = isPlayer ? 0xc94758 : 0x45955c;
    const highlight = isPlayer ? 0xf06e6a : 0x72bd72;
    const walk = fighter.hitStun > 0 ? 0 : Math.floor(fighter.animation * 8) % 2;

    if (fighter.flash > 0) g.fillStyle(0xf8edcc);
    else g.fillStyle(0x25243b);
    g.fillRect(x - 15, feet - 20, 13, 19).fillRect(x + 2, feet - 20, 13, 19);
    g.fillStyle(isPlayer ? 0x8d3c4e : 0x31564f);
    g.fillRect(x - 16, feet - 4 + walk * 2, 14, 5).fillRect(x + 2, feet - 4 + (1 - walk) * 2, 14, 5);

    g.fillStyle(fighter.flash > 0 ? 0xf8edcc : color);
    g.fillRect(x - 18, feet - 58, 36, 39);
    g.fillStyle(highlight).fillRect(x - 19, feet - 56, 38, 6);
    g.fillStyle(0xf0cd73).fillRect(x - 19, feet - 26, 38, 6);
    g.fillStyle(0x332d43).fillRect(x - 19, feet - 20, 38, 4);

    g.fillStyle(fighter.flash > 0 ? 0xf8edcc : isPlayer ? 0xf4cdb0 : highlight);
    g.fillRect(x - 15, feet - 87, 30, 28);
    g.fillStyle(0x9f6557).fillRect(x - 3, feet - 80, 8, 7);
    if (isPlayer) {
      g.fillStyle(fighter.flash > 0 ? 0xf8edcc : 0x25243b).fillRect(x - 10, feet - 78, 5, 4).fillRect(x + 5, feet - 78, 5, 4);
      g.fillStyle(0x25243b).fillRect(x - 4, feet - 69, 8, 3);
    } else {
      g.fillStyle(0x25243b).fillRect(x - 3, feet - 72, 3, 3).fillRect(x + 2, feet - 72, 3, 3);
    }
    if (isPlayer) {
      g.fillStyle(0xf5eee0).fillRect(x - 18, feet - 68, 36, 10).fillRect(x - 22, feet - 61, 44, 5).fillRect(x - 14, feet - 58, 28, 5);
      g.fillStyle(0xb83c51).fillRect(x - 20, feet - 96, 40, 11).fillRect(x - 12, feet - 108, 29, 14).fillRect(x + 9, feet - 116, 13, 9).fillRect(x - 22, feet - 91, 44, 5);
      g.fillStyle(0xf4dfb8).fillRect(x - 20, feet - 87, 40, 4).fillRect(x - 12, feet - 112, 25, 4);
      g.fillStyle(0xe5a45b).fillRect(x - 16, feet - 101, 6, 5).fillRect(x + 10, feet - 101, 6, 5);
    } else {
      g.fillStyle(0x2d523e).fillRect(x - 16, feet - 96, 32, 12).fillRect(x - 9, feet - 108, 24, 14).fillRect(x - 20, feet - 91, 40, 5);
      g.fillStyle(0x25243b).fillRect(x - 15, feet - 68, 30, 8).fillRect(x - 12, feet - 61, 24, 5);
      g.fillStyle(0xe75b65).fillRect(x - 12, feet - 86, 8, 3).fillRect(x + 4, feet - 86, 8, 3);
      g.fillStyle(0xf4d16e).fillRect(x - 10, feet - 85, 3, 3).fillRect(x + 6, feet - 85, 3, 3);
      g.fillStyle(0x25243b).fillRect(x - 12, feet - 89, 10, 2).fillRect(x + 2, feet - 89, 10, 2);
    }
    g.fillStyle(0x28273b).fillRect(x + facing * 7 - 2, feet - 77, 4, 4);

    const attackPhaseNow = attackPhase(fighter);
    const attacking = fighter.attack !== null;
    const blockFrontX = x + facing * 21;
    if (fighter.blocking) {
      g.fillStyle(0x80614d).fillRect(x + facing * 14, feet - 58, 12, 8);
      g.fillStyle(0xf0c6a9).fillRect(blockFrontX, feet - 70, 9, 15);
      g.fillStyle(0xf2da86).fillRect(blockFrontX - facing * 2, feet - 72, 12, 4);
    } else if (attacking && attackPhaseNow === 'active' && fighter.attack === 'punch') {
      g.fillStyle(0x80614d).fillRect(x + facing * 17, feet - 56, 20, 8);
      g.fillStyle(0xf0c6a9).fillRect(x + facing * 34, feet - 57, 14, 9);
      g.fillStyle(0x80614d).fillRect(x - facing * 16, feet - 48, 12, 8);
    } else if (attacking && attackPhaseNow === 'active' && fighter.attack === 'high-kick') {
      g.fillStyle(0x25243b).fillRect(x + facing * 15, feet - 24, 24, 10);
      g.fillStyle(isPlayer ? 0xc94758 : 0x45955c).fillRect(x + facing * 35, feet - 32, 14, 9);
      g.fillStyle(0x25243b).fillRect(x - facing * 13, feet - 19, 11, 6);
    } else if (attacking && attackPhaseNow === 'active' && fighter.attack === 'low-kick') {
      g.fillStyle(0x25243b).fillRect(x + facing * 14, feet - 19, 24, 9);
      g.fillStyle(isPlayer ? 0xc94758 : 0x45955c).fillRect(x + facing * 35, feet - 17, 14, 8);
      g.fillStyle(0x25243b).fillRect(x - facing * 14, feet - 19, 12, 7);
    } else {
      g.fillStyle(0x80614d).fillRect(x + facing * 14, feet - 47, 13, 8);
      g.fillStyle(0xf0c6a9).fillRect(x + facing * 23, feet - 48, 8, 8);
      g.fillStyle(0x80614d).fillRect(x - facing * 17, feet - 47, 12, 8);
    }

    if (fighter.hitStun > 0) {
      g.fillStyle(0xf6d16e).fillRect(x - 19, feet - 119, 7, 7).fillRect(x + 12, feet - 114, 7, 7);
      g.fillStyle(0xf4e7c7).fillRect(x - 4, feet - 123, 8, 4);
    }
    if (fighter.blocking) g.fillStyle(0x73cdb5).fillRect(x - 23, feet - 74, 3, 14).fillRect(x + 20, feet - 74, 3, 14);
    if (fighter.attack && attackPhaseNow === 'active' && !fighter.attackLanded) {
      g.fillStyle(0xf6d16e).fillRect(x + facing * 48, feet - (fighter.attack === 'low-kick' ? 14 : 53), 6, 6);
    }
  }

  private drawMatchResult(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0x17172d, 0.75).fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    g.fillStyle(0x302a4b).fillRect(116, 113, 408, 116);
    g.fillStyle(0xf3cb73).fillRect(116, 113, 408, 4).fillRect(116, 225, 408, 4);
    g.fillStyle(0xe4e1d3).fillRect(145, 147, 350, 8);
    g.fillStyle(0xf3cb73).fillRect(236, 177, 168, 8);
    g.fillStyle(0x34304b).fillRect(292, 175, 56, 12);
  }

  private drawBonus(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0x17233f).fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    g.fillStyle(0x243b59).fillRect(0, 0, ARENA_WIDTH, 248);
    g.fillStyle(0xf1eddf);
    for (let i = 0; i < 34; i += 1) {
      const x = (i * 97 + Math.floor(this.elapsed * (18 + i % 4))) % ARENA_WIDTH;
      const y = (i * 61 + Math.floor(this.elapsed * (24 + i % 5))) % 244;
      g.fillRect(x, y, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
    }
    g.fillStyle(0xd7e3e3).fillRect(0, 250, ARENA_WIDTH, 9);
    g.fillStyle(0x889da7).fillRect(0, 259, ARENA_WIDTH, 101);
    g.fillStyle(0xb6c4c6).fillRect(0, 259, ARENA_WIDTH, 4);
    for (const item of this.bonusItems) this.drawBonusItem(g, item);

    const flash = this.bonusHitFlash > 0;
    g.fillStyle(flash ? 0xe75d64 : 0xc74758).fillRect(this.bonusX - 30, BONUS_CATCHER_Y - 10, 60, 25);
    g.fillStyle(0xf0cd73).fillRect(this.bonusX - 25, BONUS_CATCHER_Y - 16, 50, 8);
    g.fillStyle(0xf5eee0).fillRect(this.bonusX - 16, BONUS_CATCHER_Y - 34, 32, 18);
    g.fillStyle(0xb83c51).fillRect(this.bonusX - 18, BONUS_CATCHER_Y - 43, 35, 10).fillRect(this.bonusX - 8, BONUS_CATCHER_Y - 53, 24, 12);
    g.fillStyle(0x34304b).fillRect(this.bonusX - 4, BONUS_CATCHER_Y - 29, 4, 4);
  }

  private drawBonusItem(g: Phaser.GameObjects.Graphics, item: FallingItem): void {
    if (item.kind === 'gift') {
      g.fillStyle(0xe35b67).fillRect(item.x - 9, item.y - 8, 18, 17);
      g.fillStyle(0xf2d270).fillRect(item.x - 2, item.y - 8, 4, 17).fillRect(item.x - 9, item.y - 2, 18, 4);
      g.fillStyle(0x74c4ad).fillRect(item.x - 7, item.y - 12, 7, 5).fillRect(item.x + 1, item.y - 12, 7, 5);
    } else {
      g.fillStyle(0xf4f0e2).fillCircle(item.x, item.y, 10);
      g.fillStyle(0x9bc6d0).fillRect(item.x - 5, item.y - 5, 4, 4).fillRect(item.x + 2, item.y + 1, 4, 4);
    }
  }
}
