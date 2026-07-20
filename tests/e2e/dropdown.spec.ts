import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/dropdown.html');
});

test('opens and closes on toggle click, toggling aria-expanded', async ({ page }) => {
  const toggle = page.locator('#single ~ .sp__toggle, .sp:has(#single) .sp__toggle').first();
  const menu = page.locator('.sp:has(#single) .sp__menu');

  await expect(menu).toBeHidden();
  await toggle.click();
  await expect(menu).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(menu).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('single select: choosing an option updates the label and closes', async ({ page }) => {
  const wrap = page.locator('.sp:has(#single)');
  await wrap.locator('.sp__toggle').click();
  await wrap.locator('.sp__item', { hasText: 'Banana' }).click();

  await expect(wrap.locator('.sp__menu')).toBeHidden();
  await expect(wrap.locator('.sp__label')).toHaveText('Banana');
  await expect(page.locator('#single')).toHaveValue('banana');
});

test('multiple select: toggling keeps the menu open and accumulates values', async ({ page }) => {
  const wrap = page.locator('.sp:has(#multi)');
  await wrap.locator('.sp__toggle').click();

  await wrap.locator('.sp__item', { hasText: 'Orange' }).click();
  await wrap.locator('.sp__item', { hasText: 'Strawberry' }).click();

  await expect(wrap.locator('.sp__menu')).toBeVisible();
  await expect(wrap.locator('.sp__label')).toHaveText('Orange, Strawberry');

  const values = await page
    .locator('#multi')
    .evaluate((el) => Array.from((el as HTMLSelectElement).selectedOptions).map((o) => o.value));
  expect(values).toEqual(['orange', 'straw']);
});

test('renders optgroup headers and dividers', async ({ page }) => {
  const wrap = page.locator('.sp:has(#multi)');
  await wrap.locator('.sp__toggle').click();
  await expect(wrap.locator('.sp__group')).toHaveCount(2);
  await expect(wrap.locator('.sp__group').first()).toHaveText('Citrus');
  await expect(wrap.locator('.sp__divider')).toHaveCount(1);
});

test('disabled options are not selectable', async ({ page }) => {
  const wrap = page.locator('.sp:has(#multi)');
  await wrap.locator('.sp__toggle').click();
  const disabled = wrap.locator('.sp__item', { hasText: 'Blueberry' });
  await expect(disabled).toHaveAttribute('aria-disabled', 'true');
  // Force past Playwright's disabled-actionability guard: the click must be a no-op.
  await disabled.click({ force: true });
  await expect(wrap.locator('.sp__label')).not.toContainText('Blueberry');
});

test('closes on outside click and on Escape (restoring focus)', async ({ page }) => {
  const wrap = page.locator('.sp:has(#single)');
  await wrap.locator('.sp__toggle').click();
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await expect(wrap.locator('.sp__menu')).toBeHidden();

  await wrap.locator('.sp__toggle').click();
  await page.keyboard.press('Escape');
  await expect(wrap.locator('.sp__menu')).toBeHidden();
  await expect(wrap.locator('.sp__toggle')).toBeFocused();
});
