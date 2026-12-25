import { test, expect } from '@playwright/test';

test.describe('VT BuildOS smoke tests', () => {
  test('renders landing screen with zero uncaught page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByText('VT BuildOS').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('opens Sign In modal and closes cleanly on Escape', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Sign In' }).first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('opens Book a Demo modal and closes cleanly on Escape', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Book a Demo' }).first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('handles URL parameters and browser back/forward without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/?mode=landing&lang=te');
    await expect(page.getByText('VT BuildOS').first()).toBeVisible();

    await page.goto('/?mode=landing&lang=en');
    await expect(page.getByRole('button', { name: 'Book a Demo' }).first()).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/lang=te/);

    await page.goForward();
    await expect(page).toHaveURL(/lang=en/);
    expect(errors).toEqual([]);
  });
});
