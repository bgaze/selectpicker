import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/api.html');
});

test('data-* attributes configure the picker (auto-init)', async ({ page }) => {
  // liveSearch + placeholder came from data attributes.
  await expect(page.locator('.sp__label')).toHaveText('Choose up to 2');
  await page.locator('.sp__toggle').click();
  await expect(page.locator('.sp__search-input')).toBeVisible();
});

test('maxOptions blocks extra selections and fires selectpicker:maxReached', async ({ page }) => {
  await page.locator('.sp__toggle').click();
  await page.locator('.sp__item', { hasText: 'Alpha' }).click();
  await page.locator('.sp__item', { hasText: 'Bravo' }).click();
  await page.locator('.sp__item', { hasText: 'Charlie' }).click(); // blocked

  await expect(page.locator('.sp__notify')).toBeVisible();
  const selected = await page
    .locator('#cfg')
    .evaluate((el) => Array.from((el as HTMLSelectElement).selectedOptions).map((o) => o.value));
  expect(selected).toEqual(['a', 'b']);
  expect(await page.evaluate(() => window.maxReached)).toBe(1);
});

test('allowClear resets the selection', async ({ page }) => {
  await page.locator('.sp__toggle').click();
  await page.locator('.sp__item', { hasText: 'Alpha' }).click();
  await page.locator('.sp__toggle').click(); // close
  await expect(page.locator('.sp')).toHaveClass(/sp--has-value/);

  await page.locator('.sp__clear').click();
  await expect(page.locator('.sp')).not.toHaveClass(/sp--has-value/);
  expect(
    await page.locator('#cfg').evaluate((el) => (el as HTMLSelectElement).selectedOptions.length),
  ).toBe(0);
});

test('destroy restores the original select and removes the UI', async ({ page }) => {
  await page.evaluate(() => window.picker.destroy());
  await expect(page.locator('.sp')).toHaveCount(0);
  await expect(page.locator('#cfg')).toBeVisible();
  await expect(page.locator('#cfg')).not.toHaveClass(/sp__native/);
});
