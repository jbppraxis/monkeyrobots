import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class {}, Math: { Clamp: (value: number, min: number, max: number) => Math.max(min, Math.min(max, value)) } },
}));

import { GameScene, type Controls } from './GameScene';
import { createFighter, updateFighter } from './fighter';

function createScene() {
  const controls: Controls = {
    left: false, right: false, jump: false, punch: false, highKick: false, lowKick: false, block: false,
    started: true, paused: false,
  };
  const callbacks = { update: vi.fn(), finish: vi.fn(), sound: vi.fn() };
  return { scene: new GameScene(controls, callbacks), callbacks };
}

describe('Gnome Karate match progression and hit protection', () => {
  it('skips only an active bonus round', () => {
    const { scene, callbacks } = createScene();
    scene['match'].outcome = 'player-won';
    scene['match'].playerScore = 3;
    scene['phase'] = 'bonus';
    scene.skipBonus();
    expect(scene['phase']).toBe('result');
    expect(callbacks.finish).toHaveBeenCalledWith(expect.objectContaining({ won: true, bonusScore: 0 }));

    callbacks.finish.mockClear();
    scene.skipBonus();
    expect(callbacks.finish).not.toHaveBeenCalled();
  });

  it('starts the bonus only after a win and ends immediately after a loss', () => {
    const won = createScene();
    won.scene['match'].outcome = 'player-won';
    won.scene['phase'] = 'match-result';
    won.scene['phaseTimer'] = 0.1;
    won.scene['updateMatchResult'](0.1);
    expect(won.scene['phase']).toBe('bonus');
    expect(won.callbacks.finish).not.toHaveBeenCalled();

    const lost = createScene();
    lost.scene['match'].outcome = 'opponent-won';
    lost.scene['match'].playerScore = 1;
    lost.scene['phase'] = 'match-result';
    lost.scene['phaseTimer'] = 0.1;
    lost.scene['updateMatchResult'](0.1);
    expect(lost.scene['phase']).toBe('result');
    expect(lost.callbacks.finish).toHaveBeenCalledOnce();
    expect(lost.callbacks.finish).toHaveBeenCalledWith(expect.objectContaining({
      won: false, playerScore: 1, bonusScore: 0, totalScore: 1000,
    }));
  });

  it.each(['player', 'opponent'] as const)('protects the %s after a hit, then allows a new hit', (defenderSide) => {
    const { scene } = createScene();
    const defender = createFighter(defenderSide, 140);
    const attacker = createFighter(defenderSide === 'player' ? 'opponent' : 'player', 100);
    attacker.facing = 1;
    defender.facing = -1;
    const attackSide = attacker.side;
    const strike = () => {
      attacker.attack = 'punch';
      attacker.attackElapsed = 0.15;
      attacker.attackLanded = false;
      scene['resolveAttack'](attacker, defender, attackSide);
    };

    strike();
    expect(scene['match'][attackSide === 'player' ? 'playerScore' : 'opponentScore']).toBe(1);
    updateFighter(defender, { move: 0, jump: false, block: false, attack: null }, 0.5, 0, 640);
    strike();
    expect(attacker.attackLanded).toBe(true);
    expect(scene['match'][attackSide === 'player' ? 'playerScore' : 'opponentScore']).toBe(1);

    updateFighter(defender, { move: 0, jump: false, block: false, attack: null }, 0.61, 0, 640);
    strike();
    expect(scene['match'][attackSide === 'player' ? 'playerScore' : 'opponentScore']).toBe(2);
  });
});
