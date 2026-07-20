import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/search.html');
  await page.locator('.sp__toggle').click();
});

test('live search filters options (contains) and focuses the search box on open', async ({
  page,
}) => {
  await expect(page.locator('.sp__search-input')).toBeFocused();

  // "ap" matches Apple, Apricot and grAPe (substring anywhere).
  await page.locator('.sp__search-input').fill('ap');
  await expect(page.locator('.sp__item')).toHaveCount(3);

  // "apr" narrows to Apricot only.
  await page.locator('.sp__search-input').fill('apr');
  await expect(page.locator('.sp__item')).toHaveCount(1);
  await expect(page.locator('.sp__item')).toHaveText('Apricot');
});

test('shows a no-results message when nothing matches', async ({ page }) => {
  await page.locator('.sp__search-input').fill('zzz');
  await expect(page.locator('.sp__no-results')).toHaveText('No results matched "zzz"');
  await expect(page.locator('.sp__item')).toHaveCount(0);
});

test('actionsBox: select all / deselect all', async ({ page }) => {
  await page.locator('.sp__action--all').click();
  expect(
    await page
      .locator('#fruits')
      .evaluate((el) => (el as HTMLSelectElement).selectedOptions.length),
  ).toBe(5);

  await page.locator('.sp__action--none').click();
  expect(
    await page
      .locator('#fruits')
      .evaluate((el) => (el as HTMLSelectElement).selectedOptions.length),
  ).toBe(0);
});

test('select-all respects the active search (visible only)', async ({ page }) => {
  await page.locator('.sp__search-input').fill('apr');
  await page.locator('.sp__action--all').click();
  const values = await page
    .locator('#fruits')
    .evaluate((el) => Array.from((el as HTMLSelectElement).selectedOptions).map((o) => o.value));
  expect(values).toEqual(['apricot']);
});

test('done button closes the menu', async ({ page }) => {
  await expect(page.locator('.sp__menu')).toBeVisible();
  await page.locator('.sp__done-button').click();
  await expect(page.locator('.sp__menu')).toBeHidden();
});

test('search resets on reopen', async ({ page }) => {
  await page.locator('.sp__search-input').fill('cherry');
  await expect(page.locator('.sp__item')).toHaveCount(1);
  await page.locator('.sp__done-button').click();
  await page.locator('.sp__toggle').click();
  await expect(page.locator('.sp__search-input')).toHaveValue('');
  await expect(page.locator('.sp__item')).toHaveCount(5);
});
