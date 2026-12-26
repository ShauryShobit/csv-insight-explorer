import { expect, test } from '@playwright/test';

test('two files: suggest the join and query both', async ({ page }) => {
  await page.goto('/');
  await page.setInputFiles('input[type=file]', [
    'tests/fixtures/orders.csv',
    'tests/fixtures/customers.csv',
  ]);
  await expect(page.getByText('orders.customer_id → customers.id: 100%')).toBeVisible({
    timeout: 30000,
  });
  await page
    .getByRole('textbox', { name: 'SQL query' })
    .fill(
      'SELECT name FROM orders JOIN customers c ON customer_id = c.id WHERE amount = 900',
    );
  await page.getByRole('button', { name: 'Run query' }).click();
  await expect(page.getByRole('cell', { name: 'Meena' })).toBeVisible();
  await page.getByRole('button', { name: 'customers.csv' }).click();
  await expect(page.getByText('3 rows, 2 columns')).toBeVisible();
});
