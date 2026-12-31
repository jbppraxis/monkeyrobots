import { describe, expect, it } from 'vitest';
import { collectWeapon, currentAmmo, defeatEnemy, hurtPlayer, newRun, recoverLife, spendAmmo, STARTING_LIVES, winRun } from './rules';

describe('Gnome Wars run rules', () => {
  it('starts with fists and falls back to the most recently collected weapon with ammo', () => {
    const run = newRun();
    expect(run.activeWeapon).toBe('fists');
    collectWeapon(run, 'pistol', 2);
    collectWeapon(run, 'shotgun', 1);
    expect(spendAmmo(run)).toBe(true);
    expect(run.activeWeapon).toBe('pistol');
    expect(currentAmmo(run)).toBe(2);
    spendAmmo(run);
    spendAmmo(run);
    expect(run.activeWeapon).toBe('fists');
  });

  it('always permits fists and does not permit firing after a run ends', () => {
    const run = newRun();
    expect(spendAmmo(run)).toBe(true);
    hurtPlayer(run);
    hurtPlayer(run);
    hurtPlayer(run);
    expect(run.outcome).toBe('lost');
    expect(spendAmmo(run)).toBe(false);
  });

  it('recovers missing lives without exceeding the starting maximum', () => {
    const run = newRun();
    hurtPlayer(run);
    expect(recoverLife(run)).toBe(true);
    expect(run.lives).toBe(STARTING_LIVES);
    expect(recoverLife(run)).toBe(false);
  });

  it('awards score only during play and makes wins terminal', () => {
    const run = newRun();
    defeatEnemy(run, 100);
    winRun(run);
    defeatEnemy(run, 50);
    hurtPlayer(run);
    expect(run).toMatchObject({ score: 100, lives: 3, outcome: 'won' });
  });
});
