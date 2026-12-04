import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright'
import fs from 'fs'

const env = Object.fromEntries(
  fs
    .readFileSync('.env.local', 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((l) => !l.startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=')
      return [l.slice(0, i), l.slice(i + 1)]
    }),
)

const APP = 'https://alalawirabab.github.io/past-progressive-v2-test/'
const codes = [process.argv[2], 'F5UCEV'].filter(Boolean)

async function main() {
  const c = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  await c.auth.signInAnonymously()

  let session = null
  let code = null
  for (const tryCode of codes) {
    const { data } = await c.rpc('get_session_by_join_code', { p_code: String(tryCode).toUpperCase() })
    const s = Array.isArray(data) ? data[0] : data
    if (s?.id) {
      session = s
      code = String(tryCode).toUpperCase()
      break
    }
  }
  console.log('session', session ? { id: session.id, code, status: session.status, stage: session.current_stage } : null)
  if (!session) process.exit(2)

  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  await page.goto(`${APP}#/student/join`, { waitUntil: 'domcontentloaded' })
  await page.getByPlaceholder('Sara').fill('Phone Probe')
  await page.getByPlaceholder('ABCD12').fill(code)
  await page.locator('form button[type="button"]').first().click()
  await page.getByRole('button', { name: /Join Team Workspace/i }).click()
  await page.waitForURL(/#\/student\/(lobby|live)/, { timeout: 45000 })
  console.log('after_join', page.url())
  await page.waitForTimeout(2500)
  console.log('after_wait', page.url())

  if (/live/.test(page.url())) {
    const banner = await page.getByTestId('live-activity-banner').innerText()
    const body = await page.getByTestId('live-activity-body').innerText()
    console.log('BANNER', banner.slice(0, 240))
    console.log('BODY', body.slice(0, 240))
    const overflow = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }))
    console.log('overflow', overflow, overflow.sw > overflow.cw + 1)
    console.log('start_mission_cta', await page.getByRole('button', { name: /Start Your Mission/i }).count())
  } else {
    console.log('waiting_screen', await page.getByTestId('student-waiting-screen').count())
    const overflow = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }))
    console.log('overflow', overflow, overflow.sw > overflow.cw + 1)
  }

  // Simulate teacher Start by injecting active session into local store + navigate.
  // Real Start still requires teacher Command Center; this validates the live renderer path.
  await page.evaluate((snap) => {
    const key = 'eda-session-v1'
    const raw = localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : { state: {} }
    parsed.state = parsed.state || {}
    parsed.state.session = {
      ...(parsed.state.session || {}),
      ...snap.session,
    }
    localStorage.setItem(key, JSON.stringify(parsed))
  }, {
    session: {
      id: session.id,
      joinCode: code,
      title: session.title || 'Probe',
      status: 'active',
      paceMode: 'teacher_paced',
      currentStage: 'secret_mission',
      stageRevision: 1,
      activityClosed: false,
    },
  })
  await page.goto(`${APP}#/student/live`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2000)
  console.log('forced_live_url', page.url())
  if (/live/.test(page.url())) {
    const banner = await page.getByTestId('live-activity-banner').innerText().catch((e) => e.message)
    console.log('forced_BANNER', String(banner).slice(0, 240))
    console.log(
      'forced_start_cta',
      await page.getByRole('button', { name: /Start Your Mission/i }).count(),
    )
    // Simulate Next → mission_rooms
    await page.evaluate(() => {
      const key = 'eda-session-v1'
      const parsed = JSON.parse(localStorage.getItem(key) || '{}')
      parsed.state.session.currentStage = 'mission_rooms'
      parsed.state.session.stageRevision = 2
      localStorage.setItem(key, JSON.stringify(parsed))
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2000)
    const body = await page.getByTestId('live-activity-body').innerText().catch((e) => e.message)
    console.log('mission_BODY', String(body).slice(0, 300))
    console.log(
      'mission_not_objectives_default',
      /Skill:|Team Whiteboard|Add Sticky|Request Help/i.test(String(body)) &&
        !/^Learning Objectives/i.test(String(body).trim()),
    )
  }
  await browser.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
