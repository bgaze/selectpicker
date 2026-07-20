import { expect, test } from '@playwright/test';

test('fixture loads and the entry auto-inits', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/basic.html');
  await expect.poll(() => page.evaluate(() => window.__selectpicker_ready)).toBe(1);
});
