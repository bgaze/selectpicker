import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/source.html');
});

test('loads the first page from the source and fires selectpicker:fetched', async ({ page }) => {
  await expect.poll(() => page.evaluate(() => window.fetched)).toBeGreaterThanOrEqual(1);
  await page.locator('.sp__toggle').click();
  await expect(page.locator('.sp__item', { hasText: 'Item 0' })).toBeVisible();
});

test('paginates on scroll (loads more pages)', async ({ page }) => {
  await page.locator('.sp__toggle').click();
  await expect(page.locator('.sp__item', { hasText: 'Item 19' })).toBeVisible();
  await expect(page.locator('.sp__item', { hasText: 'Item 40' })).toHaveCount(0);

  const fetchedBefore = (await page.evaluate(() => window.fetched)) ?? 0;
  // Scroll to the bottom repeatedly to pull further pages.
  for (let i = 0; i < 4; i += 1) {
    await page.locator('.sp__inner').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await page.waitForTimeout(50);
  }
  expect(await page.evaluate(() => window.fetched)).toBeGreaterThan(fetchedBefore);
  await expect(page.locator('.sp__item', { hasText: 'Item 40' })).toBeVisible();
});

test('server search replaces results', async ({ page }) => {
  await page.locator('.sp__toggle').click();
  await page.locator('.sp__search-input').fill('Item 7');
  // "Item 7", "Item 70".."Item 79" all contain "item 7".
  await expect(page.locator('.sp__item', { hasText: 'Item 70' })).toBeVisible();
  await expect(page.locator('.sp__item', { hasText: 'Item 0' })).toHaveCount(0);
});

test('selecting a source option sets the native value (synthesized option)', async ({ page }) => {
  await page.locator('.sp__toggle').click();
  await page.locator('.sp__item', { hasText: 'Item 3' }).first().click();
  await expect(page.locator('.sp__label')).toHaveText('Item 3');
  await expect(page.locator('#remote')).toHaveValue('3');
});
