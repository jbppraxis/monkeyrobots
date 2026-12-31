export const STARTING_LIVES = 3;
export const WEAPONS = ['fists', 'pistol', 'shotgun', 'snowball', 'fireball'] as const;
export type Weapon = (typeof WEAPONS)[number];
export type AmmoWeapon = Exclude<Weapon, 'fists'>;
export type Outcome = 'playing' | 'won' | 'lost';

export const WEAPON_DETAILS: Record<Weapon, { label: string; ammo: number | null; damage: number }> = {
  fists: { label: 'FISTS', ammo: null, damage: 2 },
  pistol: { label: 'PISTOL', ammo: 32, damage: 2 },
  shotgun: { label: 'SHOTGUN', ammo: 12, damage: 2 },
  snowball: { label: 'SNOWBALL', ammo: 24, damage: 1 },
  fireball: { label: 'FIREBALL', ammo: 8, damage: 5 },
};

export interface RunState {
  score: number;
  lives: number;
  outcome: Outcome;
  activeWeapon: Weapon;
  ammo: Record<AmmoWeapon, number>;
  weaponHistory: AmmoWeapon[];
}

export function newRun(): RunState {
  return {
    score: 0,
    lives: STARTING_LIVES,
    outcome: 'playing',
    activeWeapon: 'fists',
    ammo: { pistol: 0, shotgun: 0, snowball: 0, fireball: 0 },
    weaponHistory: [],
  };
}

export function collectWeapon(state: RunState, weapon: AmmoWeapon, amount = WEAPON_DETAILS[weapon].ammo ?? 0): void {
  if (state.outcome !== 'playing' || amount <= 0) return;
  state.ammo[weapon] += amount;
  state.weaponHistory = state.weaponHistory.filter((item) => item !== weapon);
  state.weaponHistory.push(weapon);
  state.activeWeapon = weapon;
}

export function currentAmmo(state: RunState): number | null {
  return state.activeWeapon === 'fists' ? null : state.ammo[state.activeWeapon];
}

export function spendAmmo(state: RunState): boolean {
  if (state.outcome !== 'playing') return false;
  if (state.activeWeapon === 'fists') return true;
  if (state.ammo[state.activeWeapon] <= 0) {
    switchToAvailableWeapon(state);
    return false;
  }
  state.ammo[state.activeWeapon] -= 1;
  if (state.ammo[state.activeWeapon] === 0) switchToAvailableWeapon(state);
  return true;
}

export function defeatEnemy(state: RunState, points: number): void {
  if (state.outcome === 'playing') state.score += points;
}

export function hurtPlayer(state: RunState): void {
  if (state.outcome !== 'playing') return;
  state.lives = Math.max(0, state.lives - 1);
  if (state.lives === 0) state.outcome = 'lost';
}

export function recoverLife(state: RunState): boolean {
  if (state.outcome !== 'playing' || state.lives >= STARTING_LIVES) return false;
  state.lives += 1;
  return true;
}

export function winRun(state: RunState): void {
  if (state.outcome === 'playing') state.outcome = 'won';
}

function switchToAvailableWeapon(state: RunState): void {
  for (let index = state.weaponHistory.length - 1; index >= 0; index -= 1) {
    const weapon = state.weaponHistory[index];
    if (weapon && state.ammo[weapon] > 0) {
      state.activeWeapon = weapon;
      return;
    }
  }
  state.activeWeapon = 'fists';
}
