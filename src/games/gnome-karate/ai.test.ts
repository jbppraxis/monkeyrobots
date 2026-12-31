import { describe, expect, it } from 'vitest';
import { createOpponentAI, updateOpponentAI } from './ai';
import { createFighter, updateFighter } from './fighter';

describe('Grinch opponent AI', () => {
  it('closes distance and sometimes blocks an active attack', () => {
    const ai = createOpponentAI();
    const player = createFighter('player', 430);
    const opponent = createFighter('opponent', 210);
    expect(updateOpponentAI(ai, opponent, player, 0.4, () => 0).move).toBe(1);

    updateFighter(player, { move: 0, jump: false, block: false, attack: 'punch' }, 0, 100, 540);
    updateFighter(player, { move: 0, jump: false, block: false, attack: null }, 0.1, 100, 540);
    opponent.x = 380;
    const response = updateOpponentAI(ai, opponent, player, 0.01, () => 0);
    expect(response.block).toBe(true);
    expect(response.attack).toBeNull();
  });
});
