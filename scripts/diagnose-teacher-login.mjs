/**
 * Diagnose teacher login differences between normal browser and Playwright.
 * - Never logs passwords or email values
 * - Captures Auth URL / status / error code only
 * - Manual login only (no autofill, no reload while typing)
 *
 * Usage: node scripts/diagnose-teacher-login.mjs
 */
import { chromium } from 'playwright'
import fs from 'fs'

const APP = process.env.E2E_APP_URL || 'http://127.0.0.1:4173/past-progressive/'
const AUTH_LOG = []
const REPORT = {
  at: new Date().toISOString(),
  app: APP,
  pageUrlBefore: null,
  pageUrlAfter: null,
  servedBundle: null,
  supabaseProjectFromBundle: null,
  authRequests: [],
  result: null,
  notes: [],
}

function redactAuthBody(text) {
  try {
    const json = JSON.parse(text)
    return {
      error: json.error || null,
      error_code: json.error_code || json.errorCode || null,
      msg: json.msg || json.message || null,
      // never include email/password/access_token/refresh_token
    }
  } catch {
    return { parse: 'non-json', length: text?.length ?? 0 }
  }
}

async function main() {
  const indexHtml = await fetch(APP).then((r) => r.text())
  const m = indexHtml.match(/assets\/([^"']+\.js)/)
  REPORT.servedBundle = m?.[1] || null
  if (m?.[1]) {
    const js = await fetch(new URL(`assets/${m[1]}`, APP)).then((r) => r.text())
    REPORT.supabaseProjectFromBundle = js.includes('sztbmermjwtpvhqyhywz')
      ? 'sztbmermjwtpvhqyhywz'
      : 'NOT_FOUND_IN_BUNDLE'
    REPORT.notes.push(
      js.includes('sb_publishable_')
        ? 'Bundle contains publishable key marker'
        : 'Bundle missing publishable key marker',
    )
  }

  const browser = await chromium.launch({
    headless: false,
    args: ['--start-maximized'],
  })
  // Clean context: no storageState, allow SW like a normal browser for fair compare.
  // Also run a second page with SW blocked to contrast.
  const normalLike = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    // intentionally NOT blocking service workers in this diagnostic pass
  })
  const page = await normalLike.newPage()

  page.on('response', async (response) => {
    const url = response.url()
    if (!/\/auth\/v1\//i.test(url)) return
    let bodyMeta = null
    try {
      bodyMeta = redactAuthBody(await response.text())
    } catch {
      bodyMeta = { read: 'failed' }
    }
    const entry = {
      url: url.replace(/access_token=[^&]+/gi, 'access_token=REDACTED'),
      status: response.status(),
      method: response.request().method(),
      bodyMeta,
    }
    AUTH_LOG.push(entry)
    console.log(
      `[auth] ${entry.method} ${entry.status} ${new URL(url).pathname} code=${bodyMeta?.error_code || bodyMeta?.error || '-'}`,
    )
  })

  console.log('\n=== DIAGNOSTIC LOGIN WINDOW ===')
  console.log('URL:', `${APP}#/teacher/login`)
  console.log('Sign in manually. Script will NOT autofill, reload, or clear fields.')
  console.log('Waiting up to 15 minutes for Teacher Dashboard…\n')

  await page.goto(`${APP}#/teacher/login`, { waitUntil: 'domcontentloaded' })
  REPORT.pageUrlBefore = page.url()

  // Probe runtime config from the page without secrets
  const runtime = await page.evaluate(async () => {
    const scripts = [...document.scripts].map((s) => s.src).filter(Boolean)
    return {
      href: location.href,
      origin: location.origin,
      pathname: location.pathname,
      hash: location.hash,
      scriptCount: scripts.length,
    }
  })
  REPORT.notes.push(`runtime ${JSON.stringify(runtime)}`)

  try {
    await page.waitForURL(/#\/teacher(?!\/login)/, { timeout: 15 * 60 * 1000 })
    REPORT.result = 'login_navigation_ok'
  } catch {
    REPORT.result = 'login_timeout_or_failed'
    const errText = await page.locator('p').filter({ hasText: /invalid|fail|error|credential/i }).first().textContent().catch(() => null)
    if (errText) REPORT.notes.push(`visible_error=${errText}`)
  }

  REPORT.pageUrlAfter = page.url()
  REPORT.authRequests = AUTH_LOG

  // If logged in, optionally save storage state for e2e reuse (gitignored)
  if (REPORT.result === 'login_navigation_ok') {
    fs.mkdirSync('.auth', { recursive: true })
    await normalLike.storageState({ path: '.auth/teacher.json' })
    REPORT.notes.push('Wrote gitignored .auth/teacher.json storageState')
    console.log('Saved .auth/teacher.json for E2E reuse (gitignored).')
  }

  fs.writeFileSync('e2e-login-diagnosis.json', JSON.stringify(REPORT, null, 2))
  console.log('\n=== DIAGNOSIS SUMMARY ===')
  console.log(JSON.stringify({ ...REPORT, authRequests: REPORT.authRequests }, null, 2))
  await browser.close()
  if (REPORT.result !== 'login_navigation_ok') process.exitCode = 1
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err))
  process.exitCode = 1
})
