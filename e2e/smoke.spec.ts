import { test, expect } from '@playwright/test'

test('home page loads light brand experience', async ({ page }) => {
  await page.goto('/#/')
  await expect(page.getByText('English Detective Agency').first()).toBeVisible()
  await expect(page.getByText('The Mystery of Yesterday').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Teacher Login' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start as Student' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Observer/i }).first()).toBeVisible()
  await expect(page.getByText('Supabase Ready').first()).toBeVisible()
})
