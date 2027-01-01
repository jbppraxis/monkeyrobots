import Phaser from 'phaser';

export const ARENA_WIDTH = 640;
export const ARENA_HEIGHT = 360;
export const FLOOR_Y = 282;
export const FIGHTER_MIN_X = 115;
export const FIGHTER_MAX_X = ARENA_WIDTH - FIGHTER_MIN_X;

export function drawDojo(g: Phaser.GameObjects.Graphics, time: number): void {
  g.clear();
  g.fillStyle(0x171a38).fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  g.fillStyle(0x26254a).fillRect(0, 32, ARENA_WIDTH, 220);
  g.fillStyle(0x393255).fillRect(0, 42, ARENA_WIDTH, 14).fillRect(0, 238, ARENA_WIDTH, 16);

  g.fillStyle(0x1d1d3b).fillRect(0, 56, ARENA_WIDTH, 182);
  g.fillStyle(0x302e50).fillRect(52, 56, 536, 182);
  g.fillStyle(0x3d3a5c).fillRect(52, 56, 536, 6).fillRect(52, 232, 536, 6);

  for (let x = 52; x <= 588; x += 67) {
    g.fillStyle(0x292844).fillRect(x, 62, 5, 170);
    g.fillStyle(0x51495f).fillRect(x + 5, 62, 2, 170);
  }
  g.fillStyle(0x292844).fillRect(52, 121, 536, 5).fillRect(52, 177, 536, 5);
  g.fillStyle(0x51495f).fillRect(52, 126, 536, 2).fillRect(52, 182, 536, 2);

  g.fillStyle(0xd34c5b).fillRect(26, 54, 58, 174).fillRect(556, 54, 58, 174);
  g.fillStyle(0xf1d179).fillRect(32, 63, 46, 8).fillRect(562, 63, 46, 8);
  g.fillStyle(0xa83d52).fillRect(26, 54, 58, 8).fillRect(556, 54, 58, 8);
  g.fillStyle(0x8d3149).fillRect(26, 220, 58, 8).fillRect(556, 220, 58, 8);
  g.fillStyle(0x37334f).fillRect(95, 78, 450, 122);
  g.fillStyle(0x6a5575).fillRect(106, 88, 428, 100);
  g.fillStyle(0x292642).fillRect(114, 96, 412, 84);

  for (let x = 138; x < 516; x += 94) {
    g.fillStyle(0x443957).fillRect(x, 97, 6, 82);
    g.fillStyle(0x443957).fillRect(x + 43, 97, 6, 82);
    g.fillStyle(0xf0cd75).fillRect(x + 18, 106, 12, 12).fillRect(x + 20, 108, 8, 8);
  }

  g.fillStyle(0xf4e7c7).fillRect(292, 55, 56, 44);
  g.fillStyle(0xc94355).fillRect(298, 61, 44, 32);
  g.fillStyle(0xf4e7c7).fillRect(309, 69, 22, 16);
  g.fillStyle(0x36435e).fillRect(318, 73, 4, 5);
  g.fillStyle(0x395c5f).fillRect(309, 77, 5, 6).fillRect(326, 77, 5, 6);
  g.fillStyle(0x20243b).fillRect(305, 88, 30, 4);

  g.fillStyle(0x20243b).fillRect(133, 184, 34, 15).fillRect(473, 184, 34, 15);
  g.fillStyle(0xe4c56f).fillRect(138, 189, 24, 5).fillRect(478, 189, 24, 5);
  g.fillStyle(0x7d4c5a).fillRect(141, 176, 18, 8).fillRect(481, 176, 18, 8);

  g.fillStyle(0xe4c56f);
  for (let x = 100; x < 555; x += 38) {
    const y = 44 + Math.sin(time * 2 + x * 0.03) * 3;
    g.fillCircle(x, y, 4);
  }
  g.fillStyle(0xe46c73);
  for (let x = 119; x < 540; x += 76) g.fillCircle(x, 57 + Math.sin(time * 2 + x) * 2, 4);
  g.fillStyle(0x79c6ae);
  for (let x = 157; x < 510; x += 102) g.fillCircle(x, 47 + Math.cos(time * 2 + x) * 2, 4);

  g.fillStyle(0xe3e8ec).fillRect(0, 252, ARENA_WIDTH, 7);
  g.fillStyle(0x52667c).fillRect(0, 259, ARENA_WIDTH, FLOOR_Y - 259);
  g.fillStyle(0x647b88).fillRect(0, 259, ARENA_WIDTH, 4);
  g.fillStyle(0x35485f);
  for (let x = 0; x < ARENA_WIDTH; x += 80) g.fillRect(x, 276, 40, 2);
  for (let y = 264; y < FLOOR_Y; y += 14) {
    for (let x = (y % 2) * 40; x < ARENA_WIDTH; x += 80) g.fillRect(x, y, 2, 11);
  }

  g.fillStyle(0xf4e9d1).fillRect(0, FLOOR_Y, ARENA_WIDTH, ARENA_HEIGHT - FLOOR_Y);
  g.fillStyle(0xe2e4de).fillRect(0, FLOOR_Y, ARENA_WIDTH, 5);
  g.fillStyle(0x9ba9b0);
  for (let x = 12; x < ARENA_WIDTH; x += 37) {
    const y = FLOOR_Y + 12 + (x % 3) * 5;
    g.fillRect(x, y, 11, 3);
    g.fillRect(x + 9, y + 3, 5, 2);
  }

  g.fillStyle(0x463d59).fillRect(38, 235, 564, 5);
  g.fillStyle(0xf0cd75).fillRect(293, 231, 54, 9);
  g.fillStyle(0x463d59).fillRect(310, 229, 20, 2);
}

export function drawReferee(g: Phaser.GameObjects.Graphics): void {
  const x = 530;
  const feet = 246;

  g.fillStyle(0x191b33).fillRect(x - 8, feet - 12, 7, 12).fillRect(x + 2, feet - 12, 7, 12);
  g.fillStyle(0xf0eee2).fillRect(x - 15, feet - 49, 30, 37);
  g.fillStyle(0xd9d9d6).fillRect(x - 19, feet - 47, 6, 26).fillRect(x + 13, feet - 47, 6, 26);
  g.fillStyle(0x25243b).fillRect(x - 15, feet - 25, 30, 6);
  g.fillStyle(0xf0c6a9).fillRect(x - 11, feet - 71, 22, 21);
  g.fillStyle(0x4b3540).fillRect(x - 12, feet - 74, 24, 8);
  g.fillStyle(0x25243b).fillRect(x - 8, feet - 62, 4, 3).fillRect(x + 4, feet - 62, 4, 3);
  g.fillStyle(0x25243b).fillRect(x - 3, feet - 53, 7, 2);
  g.fillStyle(0x25243b).fillRect(x - 23, feet - 45, 9, 5).fillRect(x + 14, feet - 45, 9, 5);
  g.fillStyle(0xe5a45b).fillRect(x - 2, feet - 82, 8, 3).fillRect(x - 1, feet - 88, 3, 7);
}
