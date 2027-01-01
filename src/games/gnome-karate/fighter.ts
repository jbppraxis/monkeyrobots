import { ATTACKS, type AttackName } from './combat';

export type FighterSide = 'player' | 'opponent';
export type AttackPhase = 'startup' | 'active' | 'recovery' | null;

export interface Fighter {
  side: FighterSide;
  x: number;
  facing: -1 | 1;
  jumpHeight: number;
  jumpVelocity: number;
  jumpHeld: boolean;
  attack: AttackName | null;
  attackElapsed: number;
  attackLanded: boolean;
  blocking: boolean;
  crouching: boolean;
  hitStun: number;
  invulnerable: number;
  flash: number;
  animation: number;
}

export interface FighterInput {
  move: -1 | 0 | 1;
  jump: boolean;
  block: boolean;
  attack: AttackName | null;
}

export function createFighter(side: FighterSide, x: number): Fighter {
  return {
    side, x, facing: side === 'player' ? 1 : -1,
    jumpHeight: 0, jumpVelocity: 0, jumpHeld: false,
    attack: null, attackElapsed: 0, attackLanded: false,
    blocking: false, crouching: false, hitStun: 0, invulnerable: 0, flash: 0, animation: 0,
  };
}

export function attackPhase(fighter: Fighter): AttackPhase {
  if (!fighter.attack) return null;
  const profile = ATTACKS[fighter.attack];
  if (fighter.attackElapsed < profile.startup) return 'startup';
  if (fighter.attackElapsed < profile.startup + profile.active) return 'active';
  return 'recovery';
}

export function updateFighter(fighter: Fighter, input: FighterInput, deltaSeconds: number, minX: number, maxX: number, speed = 165): void {
  fighter.animation += deltaSeconds;
  fighter.flash = Math.max(0, fighter.flash - deltaSeconds);
  fighter.invulnerable = Math.max(0, fighter.invulnerable - deltaSeconds);
  const jumpPressed = input.jump && !fighter.jumpHeld;
  fighter.jumpHeld = input.jump;

  if (fighter.hitStun > 0) {
    fighter.hitStun = Math.max(0, fighter.hitStun - deltaSeconds);
    fighter.blocking = false;
    fighter.crouching = false;
    return;
  }

  if (fighter.attack) {
    fighter.attackElapsed += deltaSeconds;
    const profile = ATTACKS[fighter.attack];
    if (fighter.attackElapsed >= profile.startup + profile.active + profile.recovery) {
      fighter.attack = null;
      fighter.attackElapsed = 0;
      fighter.attackLanded = false;
    }
  } else if (input.attack && fighter.jumpHeight === 0 && !input.block) {
    fighter.attack = input.attack;
    fighter.attackElapsed = 0;
    fighter.attackLanded = false;
  }

  const canMove = !fighter.attack;
  fighter.blocking = canMove && input.block && fighter.jumpHeight === 0;
  fighter.crouching = fighter.blocking && input.move === 0;

  if (jumpPressed && canMove && !fighter.blocking && fighter.jumpHeight === 0) {
    fighter.jumpVelocity = 410;
  }
  if (fighter.jumpVelocity > 0 || fighter.jumpHeight > 0) {
    fighter.jumpHeight += fighter.jumpVelocity * deltaSeconds;
    fighter.jumpVelocity -= 1000 * deltaSeconds;
    if (fighter.jumpHeight <= 0) {
      fighter.jumpHeight = 0;
      fighter.jumpVelocity = 0;
    }
  }

  if (canMove && !fighter.blocking && fighter.jumpHeight === 0) {
    fighter.x = Math.max(minX, Math.min(maxX, fighter.x + input.move * speed * deltaSeconds));
  }
}

export function applyHitStun(fighter: Fighter, seconds: number, protectionSeconds: number): void {
  fighter.hitStun = Math.max(fighter.hitStun, seconds);
  fighter.invulnerable = Math.max(fighter.invulnerable, protectionSeconds);
  fighter.attack = null;
  fighter.attackElapsed = 0;
  fighter.attackLanded = false;
  fighter.blocking = false;
  fighter.crouching = false;
  fighter.flash = 0.2;
}

export function faceEachOther(player: Fighter, opponent: Fighter): void {
  player.facing = player.x <= opponent.x ? 1 : -1;
  opponent.facing = player.facing === 1 ? -1 : 1;
}
