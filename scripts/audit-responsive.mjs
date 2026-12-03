/**
 * Responsive smoke across desktop / laptop / iPad / phone viewports.
 */
import { chromium } from 'playwright'
import fs from 'fs'

const APP = process.env.E2E_APP_URL || 'http://127.0.0.1:4173/past-progressive/'
const AUTH = '.auth/teacher.json'
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'ipad', width: 768, height: 1024 },
  { name: 'phone', width: 390, height: 844 },
]

const routes = [
  { path: '#/', check: /English Detective|Detective Agency|Past Progressive/i },
  { path: '#/teacher', check: /Teacher Control|Quick Start|Create New Session/i, auth: true },
  { path: '#/teacher/command', check: /Command Center|Restoring|Go to Dashboard|Live Classroom/i, auth: true },
  { path: '#/student/join', check: /join|name|code|team/i },
]

const report = []

async function main() {
  const browser = await chromium.launch({ headless: true })
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      ...(fs.existsSync(AUTH) ? { storageState: AUTH } : {}),
    })
    const page = await ctx.newPage()
    const pageErrors = []
    page.on('pageerror', (e) => pageErrors.push(e.message))

    for (const route of routes) {
      if (route.auth && !fs.existsSync(AUTH)) {
        report.push({ viewport: vp.name, route: route.path, status: 'Skipped', detail: 'no auth state' })
        continue
      }
      await page.goto(`${APP}${route.path}`, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(1200)
      const body = await page.locator('body').innerText()
      const overflowX = await page.evaluate(() => {
        const doc = document.documentElement
        return doc.scrollWidth > doc.clientWidth + 2
      })
      const ok = route.check.test(body) && body.trim().length > 40 && pageErrors.length === 0
      report.push({
        viewport: vp.name,
        route: route.path,
        status: ok ? 'Passed' : 'Failed',
        detail: `len=${body.length} overflowX=${overflowX} errors=${pageErrors.length}`,
      })
      pageErrors.length = 0
    }
    await ctx.close()
  }
  await browser.close()
  fs.writeFileSync('e2e-responsive-audit.json', JSON.stringify({ at: new Date().toISOString(), report }, null, 2))
  console.log('\n=== RESPONSIVE AUDIT ===')
  for (const row of report) console.log(`${row.status.padEnd(8)} | ${row.viewport.padEnd(8)} | ${row.route} | ${row.detail}`)
  const failed = report.filter((r) => r.status === 'Failed').length
  console.log(`Failed=${failed} Total=${report.length}`)
  if (failed) process.exitCode = 1
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
