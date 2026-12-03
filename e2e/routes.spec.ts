import { test, expect } from '@playwright/test'

test('teacher and student entry routes render light UI', async ({ page }) => {
  await page.goto('/#/teacher/login')
  await expect(page.getByText('Teacher Login').first()).toBeVisible()
  await expect(page.getByText('Welcome, Detective Lead')).toBeVisible()

  await page.goto('/#/student/join')
  await expect(page.getByText('Student Join').first()).toBeVisible()
  await expect(page.getByText('Time Detectives')).toBeVisible()

  await page.goto('/#/observer/join')
  await expect(page.getByText("Observers' Evaluation").first()).toBeVisible()

  await page.goto('/#/teacher/presentation')
  await expect(page.getByText('Presentation Mode').first()).toBeVisible()
})
