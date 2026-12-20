import { test, expect } from '@playwright/test';

// Synthetic values only. Start the bundled checkout with npm start.
test('RG-1047 · Payment gateway timeout', async ({ page }) => {
  const base = process.env.REPLAY_BASE_URL || 'http://127.0.0.1:4173';
  const scenario = process.env.REPLAY_SCENARIO || 'timeout';
  const path = process.env.REPLAY_CHECKOUT_PATH || '/checkout.html?scenario=' + encodeURIComponent(scenario);
  await page.goto(base + path);
  await page.getByTestId('email').fill('qa@example.test');
  await page.getByTestId('card').fill('4242 4242 4242 4242');
  await page.getByTestId('expiry').fill('12/34');
  await page.getByTestId('cvv').fill('000');
  await page.getByTestId('pay').click();
  const result = page.getByTestId('result');
  await expect(result).toHaveAttribute('data-status', '504');
  await expect(result).toHaveText('Payment timed out. Please try again.');
});
