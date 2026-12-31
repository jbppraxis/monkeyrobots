import { ATTACKS, type AttackName } from './combat';
import { attackPhase, type Fighter, type FighterInput } from './fighter';

export interface OpponentAI {
  thinkTimer: number;
  blockTimer: number;
  nextAttack: AttackName | null;
}

export function createOpponentAI(): OpponentAI {
  return { thinkTimer: 0.35, blockTimer: 0, nextAttack: null };
}

export function updateOpponentAI(
  ai: OpponentAI,
  opponent: Fighter,
  player: Fighter,
  deltaSeconds: number,
  random: () => number = Math.random,
): FighterInput {
  ai.thinkTimer -= deltaSeconds;
  ai.blockTimer = Math.max(0, ai.blockTimer - deltaSeconds);
  const distance = Math.abs(player.x - opponent.x);
  const playerAttackPhase = attackPhase(player);
  const playerAttackReach = player.attack ? ATTACKS[player.attack].reach : 0;
  const playerThreatens = playerAttackPhase === 'active' && distance <= playerAttackReach + 10;

  if (playerThreatens && ai.blockTimer === 0 && random() < 0.58) {
    ai.blockTimer = 0.28 + random() * 0.18;
  }

  let attack: AttackName | null = null;
  let move: -1 | 0 | 1 = distance > 82 ? (player.x < opponent.x ? -1 : 1) : 0;
  if (ai.blockTimer > 0) return { move: 0, jump: false, block: true, attack: null };

  if (ai.thinkTimer <= 0 && opponent.hitStun === 0 && !opponent.attack && distance <= 105 && random() < 0.78) {
    attack = distance > 70 ? 'high-kick' : random() < 0.48 ? 'punch' : 'low-kick';
    ai.nextAttack = attack;
    ai.thinkTimer = 0.55 + random() * 0.55;
    move = 0;
  } else if (ai.thinkTimer <= 0) {
    ai.thinkTimer = 0.2 + random() * 0.2;
  }

  return { move, jump: false, block: false, attack };
}
