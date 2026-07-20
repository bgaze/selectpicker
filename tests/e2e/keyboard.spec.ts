import { expect, test } from '@playwright/test';

test.describe('keyboard navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/e2e/fixtures/dropdown.html');
  });

  test('opens on ArrowDown from the toggle and highlights the first option', async ({ page }) => {
    const wrap = page.locator('.sp:has(#single)');
    await wrap.locator('.sp__toggle').focus();
    await page.keyboard.press('ArrowDown');
    await expect(wrap.locator('.sp__menu')).toBeVisible();
    await expect(wrap.locator('.sp__item--active')).toHaveText('Apple');
  });

  test('arrows move the active item and wrap; Enter selects (single closes)', async ({ page }) => {
    const wrap = page.locator('.sp:has(#single)');
    await wrap.locator('.sp__toggle').focus();
    await page.keyboard.press('ArrowDown'); // Apple
    await page.keyboard.press('ArrowDown'); // Banana
    await expect(wrap.locator('.sp__item--active')).toHaveText('Banana');
    await page.keyboard.press('Enter');
    await expect(wrap.locator('.sp__menu')).toBeHidden();
    await expect(page.locator('#single')).toHaveValue('banana');
  });

  test('End jumps to the last option, Home to the first', async ({ page }) => {
    const wrap = page.locator('.sp:has(#single)');
    await wrap.locator('.sp__toggle').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await expect(wrap.locator('.sp__item--active')).toHaveText('Cherry');
    await page.keyboard.press('Home');
    await expect(wrap.locator('.sp__item--active')).toHaveText('Apple');
  });

  test('type-ahead jumps to a matching option', async ({ page }) => {
    const wrap = page.locator('.sp:has(#single)');
    await wrap.locator('.sp__toggle').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('c'); // Cherry
    await expect(wrap.locator('.sp__item--active')).toHaveText('Cherry');
  });

  test('Space toggles options in a multiple select and keeps the menu open', async ({ page }) => {
    const wrap = page.locator('.sp:has(#multi)');
    await wrap.locator('.sp__toggle').focus();
    await page.keyboard.press('ArrowDown'); // first navigable: Orange
    await page.keyboard.press(' ');
    await expect(wrap.locator('.sp__menu')).toBeVisible();
    const values = await page
      .locator('#multi')
      .evaluate((el) => Array.from((el as HTMLSelectElement).selectedOptions).map((o) => o.value));
    expect(values).toEqual(['orange']);
  });
});
