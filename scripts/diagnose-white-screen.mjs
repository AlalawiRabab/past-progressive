/**
 * Reproduce post-login white screen and capture console/pageerror.
 * Uses gitignored .auth/teacher.json when available; otherwise manual login.
 */
import { chromium } from 'playwright'
import fs from 'fs'

const APP = process.env.E2E_APP_URL || 'http://127.0.0.1:4173/past-progressive/'
const AUTH = '.auth/teacher.json'
const errors = []
const logs = []

async function main() {
  const browser = await chromium.launch({ headless: false, args: ['--start-maximized'] })
  const ctx = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    ...(fs.existsSync(AUTH) ? { storageState: AUTH } : {}),
  })
  const page = await ctx.newPage()
  page.on('pageerror', (err) => {
    errors.push({ type: 'pageerror', message: err.message })
    console.log('PAGEERROR', err.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      logs.push({ type: msg.type(), text: msg.text() })
      console.log('CONSOLE', msg.type(), msg.text())
    }
  })
  page.on('response', (res) => {
    if (res.status() >= 400 && /supabase|rest\/v1|auth\/v1/i.test(res.url())) {
      console.log('NET', res.status(), res.url().split('?')[0])
    }
  })

  if (!fs.existsSync(AUTH)) {
    console.log('No storageState — sign in manually on login page')
    await page.goto(`${APP}#/teacher/login`, { waitUntil: 'domcontentloaded' })
    await page.waitForURL(/#\/teacher(?!\/login)/, { timeout: 15 * 60 * 1000 })
  } else {
    await page.goto(`${APP}#/teacher`, { waitUntil: 'domcontentloaded' })
  }

  await page.waitForTimeout(2500)
  const dashBody = (await page.locator('body').innerText()).trim()
  console.log('dashboard_body_len', dashBody.length)
  console.log('dashboard_has_quick_start', /Quick Start|Create New Session/i.test(dashBody))

  // reload persistence
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const afterReload = (await page.locator('body').innerText()).trim()
  console.log('after_reload_len', afterReload.length)

  const openCmd = page.getByRole('button', { name: /Open Command Center/i })
  if (await openCmd.count()) {
    await openCmd.click()
  } else {
    await page.goto(`${APP}#/teacher/command`, { waitUntil: 'domcontentloaded' })
  }
  await page.waitForTimeout(3500)
  const cmdBody = (await page.locator('body').innerText()).trim()
  const hasNext = (await page.locator('[data-testid="stage-next"]').count()) > 0
  const hasLive = /Live Classroom Command Center/i.test(cmdBody)
  console.log('command_body_len', cmdBody.length)
  console.log('has_live_title', hasLive)
  console.log('has_stage_next', hasNext)
  await page.screenshot({ path: 'e2e-white-screen-check.png', fullPage: true })

  const report = {
    at: new Date().toISOString(),
    errors,
    logs,
    dashboard_body_len: dashBody.length,
    after_reload_len: afterReload.length,
    command_body_len: cmdBody.length,
    hasLive,
    hasNext,
    pass: cmdBody.length > 50 && hasLive && hasNext && errors.length === 0,
  }
  fs.writeFileSync('e2e-white-screen-report.json', JSON.stringify(report, null, 2))
  console.log('REPORT', JSON.stringify(report, null, 2))

  console.log('\nWindow stays open 60s for manual visual check…')
  await page.waitForTimeout(60000)
  await browser.close()
  if (!report.pass) process.exitCode = 1
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
