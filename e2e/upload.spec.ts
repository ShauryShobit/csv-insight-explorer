import { expect, test } from '@playwright/test';

test('upload, read a finding and run SQL', async ({ page }) => {
  await page.goto('/');
  await page.setInputFiles('input[type=file]', 'tests/fixtures/dupes.csv');
  await expect(page.getByText('4 rows, 4 columns')).toBeVisible({ timeout: 30000 });
  await expect(page.getByText('50% missing values')).toBeVisible();
  await page
    .getByRole('textbox', { name: 'SQL query' })
    .fill('SELECT count(*) AS total FROM data');
  await page.getByRole('button', { name: 'Run query' }).click();
  await expect(page.getByRole('cell', { name: '4', exact: true }).last()).toBeVisible();
});
