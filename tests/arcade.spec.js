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
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'PAUSE', exact: true }).click();
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'RESUME' }).click();
  await expect(page.getByText('PAUSED', { exact: true })).toBeHidden();
  await page.getByRole('link', { name: 'BACK TO ARCADE' }).click();
  await expect(page.getByRole('link', { name: 'Play Gnome Wars' })).toBeVisible();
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
  await page.getByRole('button', { name: 'START GAME' }).tap();
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Crouch' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Jump' })).toBeVisible();
  await page.getByRole('button', { name: 'Crouch' }).tap();
  await page.getByRole('button', { name: 'Jump' }).tap();
  await page.getByRole('button', { name: 'Fire weapon' }).tap();
  await page.getByRole('button', { name: 'PAUSE', exact: true }).tap();
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await context.close();
});
