import { describe, expect, it } from 'vitest';
import { applyHitStun, attackPhase, createFighter, updateFighter } from './fighter';

const idleInput = { move: 0 as const, jump: false, block: false, attack: null };

describe('Gnome Karate fighter actions', () => {
  it('uses separate attack startup, active, and recovery windows', () => {
    const fighter = createFighter('player', 200);
    updateFighter(fighter, { ...idleInput, attack: 'punch' }, 0, 100, 540);
    expect(attackPhase(fighter)).toBe('startup');
    updateFighter(fighter, idleInput, 0.1, 100, 540);
    expect(attackPhase(fighter)).toBe('active');
    updateFighter(fighter, idleInput, 0.12, 100, 540);
    expect(attackPhase(fighter)).toBe('recovery');
  });

  it('clamps movement and a hit interrupts an attack and briefly locks controls', () => {
    const fighter = createFighter('player', 530);
    updateFighter(fighter, { ...idleInput, move: 1 }, 0.2, 100, 540);
    expect(fighter.x).toBe(540);
    updateFighter(fighter, { ...idleInput, attack: 'high-kick' }, 0, 100, 540);
    applyHitStun(fighter, 0.4, 1.1);
    updateFighter(fighter, { ...idleInput, move: -1 }, 0.1, 100, 540);
    expect(fighter.x).toBe(540);
    expect(fighter.attack).toBeNull();
    expect(fighter.hitStun).toBeCloseTo(0.3);
    expect(fighter.invulnerable).toBeCloseTo(1);
  });
});
