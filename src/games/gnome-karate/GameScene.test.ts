import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class {}, Math: { Clamp: (value: number, min: number, max: number) => Math.max(min, Math.min(max, value)) } },
}));

import { GameScene, type Controls } from './GameScene';
import { createFighter, updateFighter } from './fighter';

function createScene() {
  const controls: Controls = {
    left: false, right: false, jump: false, punch: false, highKick: false, lowKick: false, block: false,
    started: true, paused: false, cheatNext: false,
  };
  const callbacks = { update: vi.fn(), finish: vi.fn(), sound: vi.fn() };
  const scene = new GameScene(controls, callbacks);
  Object.defineProperty(scene, 'draw', { value: vi.fn() });
  return { scene, controls, callbacks };
}

describe('Gnome Karate match progression and hit protection', () => {
  it('skips only an active bonus round', () => {
    const { scene, callbacks } = createScene();
    scene['match'].outcome = 'player-won';
    scene['match'].playerScore = 3;
    scene['phase'] = 'bonus';
    scene.skipBonus();
    expect(scene['phase']).toBe('between-matches');
    expect(scene['tournament'].totalScore).toBe(3000);
    expect(callbacks.finish).not.toHaveBeenCalled();

    callbacks.finish.mockClear();
    scene.skipBonus();
    expect(callbacks.finish).not.toHaveBeenCalled();
  });

  it('preserves earned bonus points and starts the next match with fresh fighters', () => {
    const { scene, controls } = createScene();
    scene['match'].playerScore = 3;
    scene['match'].outcome = 'player-won';
    scene['bonus'].score = 200;
    scene['phase'] = 'bonus';
    controls.paused = true;
    scene.skipBonus();
    expect(scene['phase']).toBe('bonus');
    controls.paused = false;
    scene.skipBonus();
    scene.skipBonus();
    scene.nextMatch();
    scene.nextMatch();
    expect(scene['tournament'].matchIndex).toBe(1);
    expect(scene['tournament'].totalScore).toBe(3200);
    expect(scene['phase']).toBe('fight');
    expect(scene['match'].playerScore).toBe(0);
    expect(scene['bonus'].score).toBe(0);
    expect(scene['opponent'].x).toBe(405);
  });

  it('cheats through five matches without awarding extra points or bonus', () => {
    const { scene, controls, callbacks } = createScene();
    scene['match'].playerScore = 1;
    for (let i = 0; i < 5; i++) {
      controls.cheatNext = true;
      scene.update(0, 16);
      expect(scene['tournament'].matchIndex).toBe(Math.min(i + 1, 4));
    }
    expect(callbacks.finish).toHaveBeenCalledOnce();
    expect(callbacks.finish).toHaveBeenCalledWith(expect.objectContaining({ won: true, cheated: true, totalScore: 1000 }));
    const podium = callbacks.finish.mock.calls[0]?.[0].podium;
    expect(podium).not.toBeNull();
    expect(podium?.second).not.toBe(podium?.third);
    expect(scene['podiumRunners']).toHaveLength(2);
  });

  it('ignores cheat in paused fights and non-fight phases', () => {
    const { scene, controls } = createScene();
    controls.paused = true;
    controls.cheatNext = true;
    scene.update(0, 16);
    expect(scene['tournament'].cheated).toBe(false);
    controls.paused = false;
    controls.cheatNext = false;
    for (const phase of ['match-result', 'bonus', 'between-matches', 'result'] as const) {
      scene['phase'] = phase;
      controls.cheatNext = true;
      scene.update(0, 0);
      expect(scene['tournament'].cheated).toBe(false);
      expect(scene['tournament'].matchIndex).toBe(0);
    }
  });

  it('finishes after the final normal bonus and clears cheat on restart', () => {
    const { scene, callbacks } = createScene();
    scene['tournament'].matchIndex = 4;
    scene['tournament'].results = Array.from({ length: 4 }, () => ({ playerScore: 3, opponentScore: 1, bonusScore: 0, won: true }));
    scene['tournament'].totalScore = 12000;
    scene['match'].playerScore = 3;
    scene['match'].outcome = 'player-won';
    scene['bonus'].score = 200;
    scene['phase'] = 'bonus';
    scene.skipBonus();
    expect(callbacks.finish).toHaveBeenCalledWith(expect.objectContaining({ totalScore: 15200, won: true, cheated: false }));
    scene['tournament'].cheated = true;
    const graphics = { setScrollFactor: vi.fn().mockReturnThis() };
    Object.defineProperty(scene, 'add', { value: { graphics: () => graphics } });
    scene.create();
    expect(scene['tournament'].cheated).toBe(false);
    expect(scene['tournament'].matchIndex).toBe(0);
  });

  it('naturally completed bonuses use the same next-match flow', () => {
    const { scene } = createScene();
    scene['match'].playerScore = 3;
    scene['match'].outcome = 'player-won';
    scene['phase'] = 'bonus';
    scene['bonus'].secondsLeft = 0.01;
    scene['bonus'].score = 300;
    scene.update(0, 20);
    expect(scene['phase']).toBe('between-matches');
    expect(scene['tournament'].totalScore).toBe(3300);
  });

  it('does not build a podium after a loss', () => {
    const { scene, callbacks } = createScene();
    scene['match'].outcome = 'opponent-won';
    scene['phase'] = 'match-result';
    scene['phaseTimer'] = 0.01;
    scene['updateMatchResult'](0.01);
    expect(callbacks.finish).toHaveBeenCalledWith(expect.objectContaining({ won: false, podium: null }));
    expect(scene['podiumRunners']).toBeNull();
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
