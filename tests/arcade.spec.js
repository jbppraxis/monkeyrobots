import { expect, test } from '@playwright/test';

test('play, score, pause, complete the route and return to the portal', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await page.getByRole('link', { name: 'Play Paperboy Retro' }).click();
  await page.getByRole('button', { name: 'START GAME' }).click();
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(800);
  await page.keyboard.up('ArrowLeft');

  await page.waitForFunction(() => Number.parseInt(document.querySelector('#progress').textContent) >= 7);
  await page.keyboard.down('Space');
  await expect(page.locator('#score')).not.toHaveText('00000', { timeout: 3000 });
  await page.keyboard.up('Space');
  await page.keyboard.press('Escape');
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  const pausedProgress = await page.locator('#progress').textContent();
  await page.waitForTimeout(1000);
  await expect(page.locator('#progress')).toHaveText(pausedProgress);
  await page.getByRole('button', { name: 'RESUME' }).click();
  await expect(page.getByText('NICE DELIVERY!')).toBeVisible({ timeout: 45_000 });
  await page.getByRole('button', { name: 'PLAY AGAIN' }).click();
  await expect(page.locator('#score')).toHaveText('00000');
  await page.getByRole('link', { name: 'BACK TO ARCADE' }).click();
  await expect(page.getByRole('link', { name: 'Play Paperboy Retro' })).toBeVisible();
  await page.goBack();
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('losing all lives ends the run', async ({ page }) => {
  await page.goto('./#play/paperboy');
  await page.getByRole('button', { name: 'START GAME' }).click();
  await expect(page.getByText('GAME OVER', { exact: true })).toBeVisible({ timeout: 35_000 });
  await expect(page.locator('#lives')).toHaveText('—');
  await page.getByRole('button', { name: 'PLAY AGAIN' }).click();
  await expect(page.locator('#lives')).toHaveText('♥ ♥ ♥');
});

test('Gnome Wars loads, collects a weapon, pauses and restarts', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./#play/gnome-wars');
  await page.getByRole('button', { name: 'START GAME' }).click();
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.locator('#area')).toHaveText('MAIN ST.');
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('#weapon')).toHaveText('PISTOL', { timeout: 5000 });
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowDown');
  await page.keyboard.down('Space');
  await page.waitForTimeout(150);
  await page.keyboard.up('Space');
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(100);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('Shift+L');
  await expect(page.locator('#area')).toHaveText('VILLA RD.');
  await page.keyboard.press('Shift+L');
  await expect(page.locator('#area')).toHaveText('TOWN SQ.');
  await page.keyboard.press('Shift+L');
  await expect(page.getByRole('progressbar', { name: 'Boss health' })).toBeVisible();
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'PAUSE', exact: true }).click();
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'RESUME' }).click();
  await expect(page.getByText('PAUSED', { exact: true })).toBeHidden();
  await page.getByRole('link', { name: 'BACK TO ARCADE' }).click();
  await expect(page.getByRole('link', { name: 'Play Gnome Wars' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Gnome Karate launches the match and follows the correct result path', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./#play/gnome-karate');
  await expect(page.getByRole('heading', { name: 'GNOME KARATE' })).toBeVisible();
  await page.getByRole('button', { name: 'START MATCH' }).click();
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.locator('#round')).toHaveText('MATCH');
  await expect(page.getByRole('button', { name: 'High kick' })).toBeVisible();

  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyZ');
  await expect(page.locator('#round-result')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#round-result-title')).toHaveText(/YOU WIN THE ROUND!|GRINCH WINS THE ROUND!/);
  await expect(page.locator('#round-result-score')).toHaveText(/^YOU \d+ — \d+ GRINCH$/);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('KeyZ');
  const winner = await page.locator('#round-result-title').textContent();
  if (winner === 'YOU WIN THE ROUND!') {
    await expect(page.locator('#round-result-next')).toHaveText('NEXT MATCH');
    await expect(page.locator('#round')).toHaveText('NEXT', { timeout: 10_000 });
    await expect(page.locator('#game-status')).toHaveText('Match won. Next opponent: SNOWMAN.');
  } else {
    await expect(page.locator('#round-result-next')).toHaveText('MATCH OVER');
    await expect(page.locator('#round')).toHaveText('FINAL', { timeout: 10_000 });
    await expect(page.locator('#game-status')).toHaveText('Tournament over. PLAY AGAIN starts at match 1.');
  }
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.locator('#high-score')).toHaveText(/^\d+$/);
  expect(errors).toEqual([]);
});

test('winning two Gnome Karate matches unlocks Snowball Catch', async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0.99; });
  await page.goto('./#play/gnome-karate');
  await page.getByRole('button', { name: 'START MATCH' }).click();
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyZ');
  await expect(page.locator('#round-result-title')).toHaveText('YOU WIN THE ROUND!', { timeout: 25_000 });
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('KeyZ');
  await expect(page.locator('#round-result-next')).toHaveText('NEXT MATCH');
  await expect(page.locator('#round')).toHaveText('NEXT', { timeout: 10_000 });
  await page.getByRole('button', { name: 'NEXT MATCH' }).click();
  await expect(page.locator('#opponent-name')).toHaveText('SNOWMAN');
  await expect(page.locator('#round-result')).toBeHidden();
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyZ');
  await expect(page.locator('#round-result')).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('#round-result-title')).toHaveText('YOU WIN THE ROUND!', { timeout: 25_000 });
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('KeyZ');
  await expect(page.locator('#round-result-next')).toHaveText('SNOWBALL CATCH NEXT');
  await expect(page.locator('#round')).toHaveText('SNOWBALL', { timeout: 10_000 });
  await page.keyboard.press('Shift+L');
  await expect(page.locator('#round')).toHaveText('SNOWBALL');
  await expect(page.locator('#cheat-label')).toBeHidden();
  await expect(page.getByRole('button', { name: 'SKIP BONUS ROUND' })).toBeVisible();
  await page.getByRole('button', { name: 'SKIP BONUS ROUND' }).click();
  await expect(page.locator('#round')).toHaveText('NEXT');
  await expect(page.locator('#overlay-title')).toHaveText('YOU WIN THE ROUND!');
  await expect(page.locator('#overlay-message')).toContainText('Next: VIKING');
  await page.getByRole('button', { name: 'NEXT MATCH' }).click();
  await expect(page.locator('#opponent-name')).toHaveText('VIKING');
  await expect(page.locator('#match-number')).toHaveText('3/5');
  await expect(page.locator('#player-score')).toHaveText('0');
  await expect(page.locator('#round')).toHaveText('MATCH');
  await expect(page.locator('#overlay')).toBeHidden();
});

test('losing Gnome Karate ends without a bonus round', async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0.1; });
  await page.goto('./#play/gnome-karate');
  await page.getByRole('button', { name: 'START MATCH' }).click();
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('#round-result-title')).toHaveText('GRINCH WINS THE ROUND!', { timeout: 25_000 });
  await page.keyboard.up('ArrowRight');
  await expect(page.locator('#round-result-next')).toHaveText('MATCH OVER');
  await expect(page.locator('#round')).toHaveText('FINAL', { timeout: 10_000 });
  await expect(page.locator('#bonus-score')).toHaveText('0');
  await expect(page.locator('#game-status')).toHaveText('Tournament over. PLAY AGAIN starts at match 1.');
  await page.getByRole('button', { name: 'PLAY AGAIN' }).click();
  await expect(page.locator('#match-number')).toHaveText('1/5');
  await expect(page.locator('#total-score')).toHaveText('0');
});

test('Gnome Karate cheat advances five opponents, guards states and never saves a high score', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { Math.random = () => 0.99; });
  await page.goto('./#play/gnome-karate');
  await page.evaluate(() => localStorage.setItem('monkey-robots-gnome-karate-high-score', '123'));
  await page.reload();
  await page.keyboard.press('Shift+L');
  await expect(page.locator('#match-number')).toHaveText('1/5');
  await expect(page.locator('#cheat-label')).toBeHidden();
  await page.getByRole('button', { name: 'START MATCH' }).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+L');
  await expect(page.locator('#match-number')).toHaveText('1/5');
  await expect(page.locator('#cheat-label')).toBeHidden();
  await page.getByRole('button', { name: 'RESUME' }).click();
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyZ');
  await expect(page.locator('#player-score')).not.toHaveText('0', { timeout: 5000 });
  await page.keyboard.up('KeyZ');
  await page.keyboard.up('ArrowRight');
  const earnedScore = Number(await page.locator('#player-score').textContent()) * 1000;
  await page.keyboard.press('Shift+L');
  await expect(page.locator('#opponent-name')).toHaveText('SNOWMAN');
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL', shiftKey: true, repeat: true })));
  await page.waitForTimeout(100);
  await expect(page.locator('#match-number')).toHaveText('2/5');
  for (const opponent of ['VIKING', 'GRANDMA', 'EVIL SANTA']) {
    await page.keyboard.press('Shift+L');
    await expect(page.locator('#opponent-name')).toHaveText(opponent);
    await expect(page.locator('#round')).toHaveText('MATCH');
    await expect(page.locator('#overlay')).toBeHidden();
  }
  await page.keyboard.press('Shift+L');
  await expect(page.locator('#overlay-title')).toHaveText('CHAMPIONSHIP WON!');
  await expect(page.locator('#overlay-message')).toContainText('1. GNOME · 2.');
  await expect(page.locator('#overlay-message')).toContainText('· 3.');
  await expect(page.locator('#overlay')).toHaveClass(/championship-finish/);
  await expect(page.locator('#cheat-label')).toBeVisible();
  await expect(page.locator('#total-score')).toHaveText(String(earnedScore));
  await expect(page.locator('#high-score')).toHaveText('123');
  await expect(page.locator('#overlay-message')).toContainText('CHEAT — high score not saved.');
  expect(await page.evaluate(() => localStorage.getItem('monkey-robots-gnome-karate-high-score'))).toBe('123');
  await page.keyboard.press('Shift+L');
  await expect(page.locator('#round')).toHaveText('FINAL');
  await page.getByRole('button', { name: 'PLAY AGAIN' }).click();
  await expect(page.locator('#opponent-name')).toHaveText('GRINCH');
  await expect(page.locator('#match-number')).toHaveText('1/5');
  await expect(page.locator('#cheat-label')).toBeHidden();
  await expect(page.locator('#total-score')).toHaveText('0');
  await expect(page.locator('#overlay')).not.toHaveClass(/championship-finish/);
  expect(errors).toEqual([]);
});

test('Gnome Karate Shift+B jumps directly between bonus rounds for testing', async ({ page }) => {
  await page.goto('./#play/gnome-karate');
  await page.getByRole('button', { name: 'START MATCH' }).click();
  await page.keyboard.press('Shift+B');
  await expect(page.locator('#round')).toHaveText('SNOWBALL');
  await expect(page.locator('#match-number')).toHaveText('2/5');
  await expect(page.locator('#cheat-label')).toBeVisible();
  await page.keyboard.press('Shift+B');
  await expect(page.locator('#round')).toHaveText('BRICK');
  await expect(page.locator('#match-number')).toHaveText('4/5');
  await page.keyboard.press('Shift+B');
  await expect(page.locator('#round')).toHaveText('FINAL');
  await expect(page.locator('#overlay-title')).toHaveText('CHAMPIONSHIP WON!');
  await expect(page.locator('#total-score')).toHaveText('0');
  await expect(page.locator('#overlay-message')).toContainText('CHEAT — high score not saved.');
});

test('Gnome Karate completes five normal victories with bonuses and saves the cumulative high score', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => { Math.random = () => 0.99; });
  await page.goto('./#play/gnome-karate');
  await page.evaluate(() => localStorage.removeItem('monkey-robots-gnome-karate-high-score'));
  await page.reload();
  const assertPanelFits = async () => {
    const frame = await page.locator('.canvas-wrap').boundingBox();
    const panel = await page.locator('.overlay-panel').boundingBox();
    expect(panel.y).toBeGreaterThanOrEqual(frame.y);
    expect(panel.y + panel.height).toBeLessThanOrEqual(frame.y + frame.height);
  };
  await assertPanelFits();
  await page.getByRole('button', { name: 'START MATCH' }).click();
  let accumulatedScore = 0;
  for (const [index, opponent] of ['GRINCH', 'SNOWMAN', 'VIKING', 'GRANDMA', 'EVIL SANTA'].entries()) {
    await expect(page.locator('#opponent-name')).toHaveText(opponent);
    await expect(page.locator('#match-number')).toHaveText(`${index + 1}/5`);
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('KeyZ');
    await expect(page.locator('#round-result')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#round-result-title')).toHaveText('YOU WIN THE ROUND!', { timeout: 15_000 });
    await page.keyboard.up('KeyZ');
    await page.keyboard.up('ArrowRight');
    accumulatedScore += Number(await page.locator('#player-score').textContent()) * 1000;
    if (index === 1) {
      await expect(page.locator('#round')).toHaveText('SNOWBALL', { timeout: 5000 });
      await page.getByRole('button', { name: 'SKIP BONUS ROUND' }).click();
    } else if (index === 3) {
      await expect(page.locator('#round')).toHaveText('BRICK', { timeout: 5000 });
      for (let press = 0; press < 16; press++) await page.getByRole('button', { name: 'Punch' }).click();
      await expect(page.locator('#bonus-score')).toHaveText('800', { timeout: 6500 });
      await expect(page.locator('#round')).toHaveText('NEXT', { timeout: 6500 });
      accumulatedScore += 800;
    } else if (index < 4) {
      await expect(page.locator('#round')).toHaveText('NEXT', { timeout: 5000 });
    } else {
      await expect(page.locator('#round')).toHaveText('FINAL', { timeout: 5000 });
    }
    await expect(page.locator('#total-score')).toHaveText(String(accumulatedScore));
    await expect(page.locator('#cheat-label')).toBeHidden();
    if (index < 4) {
      await expect(page.locator('#round')).toHaveText('NEXT');
      await page.keyboard.press('Shift+L');
      await expect(page.locator('#match-number')).toHaveText(`${index + 1}/5`);
      await expect(page.locator('#cheat-label')).toBeHidden();
      await assertPanelFits();
      await page.getByRole('button', { name: 'NEXT MATCH' }).click();
    }
  }
  await expect(page.locator('#round')).toHaveText('FINAL');
  await expect(page.locator('#overlay-title')).toHaveText('CHAMPIONSHIP WON!');
  await expect(page.locator('#high-score')).toHaveText(String(accumulatedScore));
  expect(await page.evaluate(() => localStorage.getItem('monkey-robots-gnome-karate-high-score'))).toBe(String(accumulatedScore));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('mobile layout exposes working touch and pause controls', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto('./#play/paperboy');
  await page.getByRole('button', { name: 'START GAME' }).tap();
  const left = await page.getByRole('button', { name: 'Move left' }).boundingBox();
  const throwButton = await page.getByRole('button', { name: 'Throw newspaper' }).boundingBox();
  const touch = await context.newCDPSession(page);
  const point = (box, id) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2, id });
  const leftPoint = point(left, 1);
  const throwPoint = point(throwButton, 2);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [leftPoint] });
  await page.waitForFunction(() => Number.parseInt(document.querySelector('#progress').textContent) >= 7);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [leftPoint, throwPoint] });
  await expect(page.locator('#score')).not.toHaveText('00000', { timeout: 5000 });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.getByRole('button', { name: 'PAUSE', exact: true }).tap();
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'RESUME' }).tap();
  await expect(page.getByText('PAUSED', { exact: true })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.goto('./#play/gnome-wars');
  const overlayBox = await page.locator('#overlay').boundingBox();
  const panelBox = await page.locator('.overlay-panel').boundingBox();
  expect(panelBox.y).toBeGreaterThanOrEqual(overlayBox.y);
  expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(overlayBox.y + overlayBox.height);
  await page.getByRole('button', { name: 'START GAME' }).tap();
  await expect(page.locator('canvas')).toHaveCount(1);
  expect((await page.locator('.gnome-wars-page .game-frame').boundingBox()).width).toBeGreaterThan(370);
  expect((await page.getByRole('button', { name: 'Jump' }).boundingBox()).height).toBeGreaterThanOrEqual(64);
  await expect(page.getByRole('button', { name: 'Crouch' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Jump' })).toBeVisible();
  await page.getByRole('button', { name: 'Crouch' }).tap();
  await page.getByRole('button', { name: 'Jump' }).tap();
  await page.getByRole('button', { name: 'Fire weapon' }).tap();
  await page.getByRole('button', { name: 'PAUSE', exact: true }).tap();
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.goto('./#play/gnome-karate');
  await expect(page.getByRole('button', { name: 'High kick' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Block' })).toBeVisible();
  await page.getByRole('button', { name: 'START MATCH' }).tap();
  await page.getByRole('button', { name: 'Punch' }).tap();
  await page.getByRole('button', { name: 'Block' }).tap();
  await page.getByRole('button', { name: 'PAUSE', exact: true }).tap();
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await context.close();
});
