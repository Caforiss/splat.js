// A standalone copy: the app served from a host that is not arrival.space
// (a fork on GitHub Pages). ARRIVAL (app/js/arrival.js) is off there, forced
// here with ?arrival=0 because the suite runs on localhost.
//
// The contract: no platform UI is drawn, the platform is asked nothing, and
// what is on this device stays reachable. The last test is the other half of
// the same promise — a copy that DOES ask and gets no answer keeps its
// on-device wall (it used to vanish whole when the gallery request threw).
//
// Stubbed API, no GPU: the home page is the only thing under test.
import { test, expect } from '@playwright/test';
import { seedCapture } from './helpers.mjs';

/** record every request to the platform, and refuse it like a blocked origin */
function refuse(page) {
  const asked = [];
  page.route(/arrival\.space/, (route) => { asked.push(route.request().url()); route.abort('failed'); });
  return asked;
}

test('a standalone copy draws no platform UI and asks the platform nothing', async ({ page }) => {
  const asked = refuse(page);
  await page.goto('/app/?arrival=0');
  await page.waitForSelector('[data-sample="synthetic"]', { timeout: 30_000 });
  await expect(page.locator('#acct')).toBeHidden();
  expect(await page.locator('#walltabs [role="tab"]').allTextContents()).toEqual(['Sample']);
  await expect(page.locator('[data-pane="community"]')).toHaveCount(0);
  // the choice outlives the query: tiles and Back are plain links
  await page.goto('/app/');
  await page.waitForSelector('[data-sample="synthetic"]', { timeout: 30_000 });
  await expect(page.locator('#acct')).toBeHidden();
  expect(asked).toEqual([]);
});

test('the bundled sample opens on a card with Start and no View', async ({ page }) => {
  refuse(page);
  await page.goto('/app/?arrival=0');
  await page.click('[data-sample="synthetic"]');
  await expect(page.locator('#detail')).toBeVisible();
  await expect(page.locator('#btn-go')).toHaveText('Start training');
  await expect(page.locator('#detail-view')).toHaveCount(0);   // View is the platform's trained model
  expect(await page.evaluate(() => window.__splat.photos.length)).toBe(12);
});

test('a shared-scene link says where it opens instead of failing', async ({ page }) => {
  const asked = refuse(page);
  await page.goto('/app/index.html?arrival=0&space=42485456_9715');
  const card = page.locator('#failcard');
  await expect(card).toContainText('arrival.space');
  await expect(card.locator('a')).toHaveAttribute('href', 'https://arrival.space/splat-js/index.html?space=42485456_9715');
  await expect(page.locator('[data-sample="synthetic"]')).toBeVisible();   // the home is mounted under the card
  expect(asked).toEqual([]);
});

test('a wall that cannot be reached still shows this device', async ({ page }) => {
  const asked = refuse(page);
  await seedCapture(page);   // localhost: the platform is on, and here it never answers
  const tile = page.locator('[data-pane="device"] .galtile');
  await expect(tile).toHaveCount(1, { timeout: 30_000 });
  await expect(tile).toContainText('12 photos');
  await expect(page.locator('[data-pane="community"]')).toContainText('could not be reached');
  expect(asked.some((u) => /splatjs\/gallery/.test(u))).toBe(true);
});
