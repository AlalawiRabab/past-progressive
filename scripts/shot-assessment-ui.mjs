import { chromium } from 'playwright'
import path from 'path'

const OUT = path.resolve('tmp-assessment-ui.png')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => {
  localStorage.setItem(
    'eda-session-v1',
    JSON.stringify({
      state: {
        session: {
          id: '11111111-1111-1111-1111-111111111111',
          joinCode: 'UI001',
          title: 'The Mystery of Yesterday',
          status: 'active',
          paceMode: 'teacher_led',
          currentStage: 'memory_check',
          teacherName: 'Rabab',
          stageRevision: 3,
          questionIndex: 0,
          activityClosed: false,
        },
        participant: { id: 'teacher-demo', displayName: 'Rabab', role: 'teacher' },
        reducedMotion: true,
      },
      version: 0,
    }),
  )
})
const page = await ctx.newPage()
await page.goto('http://127.0.0.1:4173/past-progressive/#/teacher/command', {
  waitUntil: 'domcontentloaded',
  timeout: 60000,
})
await page.getByTestId('live-assessment-workspace').waitFor({ timeout: 20000 })
await page.getByTestId('private-review-mode').click()
await page.waitForTimeout(500)
await page.screenshot({ path: OUT, fullPage: false })
console.log('saved', OUT)
await browser.close()
