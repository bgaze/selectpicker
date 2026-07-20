import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/virtual.html');
  await page.locator('.sp__toggle').click();
});

test('windows the list: only a fraction of 1000 options is rendered', async ({ page }) => {
  const count = await page.locator('.sp__item').count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(300);
});

test('scrolling reveals later options and keeps the count bounded', async ({ page }) => {
  await expect(page.locator('.sp__item', { hasText: 'Option 0' })).toBeVisible();
  await expect(page.locator('.sp__item', { hasText: 'Option 900' })).toHaveCount(0);

  await page.locator('.sp__inner').evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });

  await expect(page.locator('.sp__item').last()).toHaveText('Option 999');
  expect(await page.locator('.sp__item').count()).toBeLessThan(300);
});

test('selection works across the virtualized list', async ({ page }) => {
  await page.locator('.sp__inner').evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.locator('.sp__item', { hasText: 'Option 999' }).click();
  await expect(page.locator('.sp__label')).toHaveText('Option 999');
  await expect(page.locator('#big')).toHaveValue('999');
});
