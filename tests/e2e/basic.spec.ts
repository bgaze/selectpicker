import { expect, test } from '@playwright/test';

test('the entry auto-initializes .selectpicker on load', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/basic.html');
  // The module auto-init enhances the select: a toggle appears and the native
  // select is taken out of the a11y tree.
  await expect(page.locator('.sp__toggle')).toBeVisible();
  await expect(page.locator('#fruit')).toHaveClass(/sp__native/);
});
