import type { AttackName } from './combat';

export interface OpponentProfile {
  name: string;
  kind: 'grinch' | 'snowman' | 'viking' | 'grandma' | 'santa';
  color: number;
  highlight: number;
  speed: number;
  blockChance: number;
  attackChance: number;
  thinkSeconds: number;
  preferredAttack: AttackName;
}

export const OPPONENTS = [
  { name: 'GRINCH', kind: 'grinch', color: 0x45955c, highlight: 0x72bd72, speed: 165, blockChance: 0.42, attackChance: 0.7, thinkSeconds: 0.65, preferredAttack: 'punch' },
  { name: 'SNOWMAN', kind: 'snowman', color: 0xd7e3e3, highlight: 0xf4f0e2, speed: 125, blockChance: 0.48, attackChance: 0.8, thinkSeconds: 0.6, preferredAttack: 'high-kick' },
  { name: 'VIKING', kind: 'viking', color: 0x9f6557, highlight: 0xe5a45b, speed: 170, blockChance: 0.52, attackChance: 0.82, thinkSeconds: 0.5, preferredAttack: 'high-kick' },
  { name: 'GRANDMA', kind: 'grandma', color: 0x806698, highlight: 0xd6b7d6, speed: 180, blockChance: 0.56, attackChance: 0.86, thinkSeconds: 0.42, preferredAttack: 'low-kick' },
  { name: 'EVIL SANTA', kind: 'santa', color: 0x8d3149, highlight: 0xe75b65, speed: 195, blockChance: 0.62, attackChance: 0.9, thinkSeconds: 0.35, preferredAttack: 'punch' },
] as const satisfies readonly OpponentProfile[];
