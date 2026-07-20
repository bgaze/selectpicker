import { expect, test } from '@playwright/test';

test.describe('sheet mode (mobile)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/e2e/fixtures/sheet.html');
  });

  test('opens as a full-screen sheet with a real backdrop', async ({ page }) => {
    await page.locator('.sp__toggle').click();
    await expect(page.locator('.sp')).toHaveClass(/sp--sheet/);
    await expect(page.locator('.sp__backdrop')).toBeVisible();
    // The menu is portaled to <body> and marked as a sheet.
    await expect(page.locator('body > .sp__menu[data-presentation="sheet"]')).toBeVisible();
  });

  test('locks body scroll while open and restores it on close', async ({ page }) => {
    await page.locator('.sp__toggle').click();
    await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
    await page.locator('.sp__backdrop').click();
    await expect(page.locator('.sp__backdrop')).toHaveCount(0);
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  });

  test('selecting an option works and closes (single)', async ({ page }) => {
    await page.locator('.sp__toggle').click();
    await page.locator('.sp__item', { hasText: 'Bravo' }).click();
    await expect(page.locator('.sp__menu')).toBeHidden();
    await expect(page.locator('#picker')).toHaveValue('b');
    await expect(page.locator('.sp__label')).toHaveText('Bravo');
  });

  test('closes on Escape', async ({ page }) => {
    await page.locator('.sp__toggle').click();
    await expect(page.locator('.sp__backdrop')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.sp__backdrop')).toHaveCount(0);
    await expect(page.locator('.sp')).not.toHaveClass(/sp--sheet/);
  });
});

test.describe('responsive auto (breakpoint switch)', () => {
  test('uses the sheet below the breakpoint and the dropdown above', async ({ page }) => {
    await page.goto('/tests/e2e/fixtures/sheet.html');
    // Re-create the picker in auto mode with a 768px breakpoint.
    await page.evaluate(() => {
      window.picker.destroy();
      const el = document.getElementById('picker') as HTMLSelectElement;
      window.picker = new window.Selectpicker(el, {
        responsive: 'auto',
        responsiveBreakpoint: '768px',
      });
    });

    await page.setViewportSize({ width: 500, height: 800 });
    await page.locator('.sp__toggle').click();
    await expect(page.locator('.sp')).toHaveClass(/sp--sheet/);
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 1000, height: 800 });
    await page.locator('.sp__toggle').click();
    await expect(page.locator('.sp')).not.toHaveClass(/sp--sheet/);
  });
});
