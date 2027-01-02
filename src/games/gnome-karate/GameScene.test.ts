import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class {}, Math: { Clamp: (value: number, min: number, max: number) => Math.max(min, Math.min(max, value)) } },
}));

import { GameScene, type Controls } from './GameScene';
import { createFighter, updateFighter } from './fighter';

function createScene() {
  const controls: Controls = {
    left: false, right: false, jump: false, punch: false, highKick: false, lowKick: false, block: false,
    started: true, paused: false, cheatNext: false, cheatBonus: false, brickActionPresses: 0,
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
  });

  it('jumps to each next bonus with Shift+B and finishes a cheated tournament', () => {
    const { scene, controls, callbacks } = createScene();
    controls.cheatBonus = true;
    scene.update(0, 16);
    expect(scene['phase']).toBe('bonus');
    expect(scene['activeBonusKind']).toBe('snowball-catch');
    expect(scene['tournament'].matchIndex).toBe(1);
    expect(scene['tournament'].cheated).toBe(true);

    controls.cheatBonus = true;
    scene.update(0, 16);
    expect(scene['phase']).toBe('bonus');
    expect(scene['activeBonusKind']).toBe('brick-breaker');
    expect(scene['tournament'].matchIndex).toBe(3);
    expect(scene['tournament'].results).toHaveLength(4);

    controls.cheatBonus = true;
    scene.update(0, 16);
    expect(scene['phase']).toBe('result');
    expect(callbacks.finish).toHaveBeenCalledWith(expect.objectContaining({
      won: true,
      cheated: true,
      totalScore: 0,
    }));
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

  it('starts scheduled bonuses only after wins and direct advances between other wins', () => {
    const directWin = createScene();
    directWin.scene['match'].outcome = 'player-won';
    directWin.scene['match'].playerScore = 3;
    directWin.scene['phase'] = 'match-result';
    directWin.scene['phaseTimer'] = 0.1;
    directWin.scene['updateMatchResult'](0.1);
    expect(directWin.scene['phase']).toBe('between-matches');
    expect(directWin.scene['activeBonusKind']).toBeNull();
    expect(directWin.callbacks.finish).not.toHaveBeenCalled();

    const snowballWin = createScene();
    snowballWin.scene['tournament'].matchIndex = 1;
    snowballWin.scene['tournament'].results.push({ playerScore: 3, opponentScore: 0, bonusScore: 0, won: true });
    snowballWin.scene['match'].outcome = 'player-won';
    snowballWin.scene['phase'] = 'match-result';
    snowballWin.scene['phaseTimer'] = 0.1;
    snowballWin.scene['updateMatchResult'](0.1);
    expect(snowballWin.scene['phase']).toBe('bonus');
    expect(snowballWin.scene['activeBonusKind']).toBe('snowball-catch');

    const brickWin = createScene();
    brickWin.scene['tournament'].matchIndex = 3;
    brickWin.scene['tournament'].results = Array.from({ length: 3 }, () => ({ playerScore: 3, opponentScore: 0, bonusScore: 0, won: true }));
    brickWin.scene['match'].outcome = 'player-won';
    brickWin.scene['phase'] = 'match-result';
    brickWin.scene['phaseTimer'] = 0.1;
    brickWin.scene['updateMatchResult'](0.1);
    expect(brickWin.scene['phase']).toBe('bonus');
    expect(brickWin.scene['activeBonusKind']).toBe('brick-breaker');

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

  it('counts Brick Breaker press edges and awards the strike once', () => {
    const { scene, controls } = createScene();
    scene['phase'] = 'bonus';
    scene['activeBonusKind'] = 'brick-breaker';
    controls.brickActionPresses = 1;
    scene.update(0, 16);
    scene.update(0, 16);
    expect(scene['brickBreaker'].presses).toBe(1);
    controls.brickActionPresses = 1;
    scene.update(0, 16);
    expect(scene['brickBreaker'].presses).toBe(2);
    scene['brickBreaker'].presses = 16;
    scene['brickBreaker'].secondsLeft = 0.01;
    scene.update(0, 20);
    expect(scene['brickBreaker']).toMatchObject({ phase: 'strike', bricksBroken: 8, score: 800 });
    for (let frame = 0; frame < 40; frame++) scene.update(0, 50);
    expect(scene['phase']).toBe('between-matches');
    expect(scene['tournament'].totalScore).toBe(800);
  });

  it('does not award a free Brick Breaker strike when skipped during charging', () => {
    const { scene } = createScene();
    scene['match'].playerScore = 3;
    scene['match'].outcome = 'player-won';
    scene['phase'] = 'bonus';
    scene['activeBonusKind'] = 'brick-breaker';
    scene.skipBonus();
    expect(scene['tournament'].totalScore).toBe(3000);
    expect(scene['brickBreaker'].score).toBe(0);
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
