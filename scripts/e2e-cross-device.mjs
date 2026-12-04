/**
 * Cross-device style probes: independent Playwright contexts + real Supabase API.
 * Does NOT share LocalStorage between teacher and students.
 *
 * Prerequisites:
 * - App running (dev or preview) at E2E_APP_URL
 * - .auth/teacher.json from prior teacher login
 * - APPLY_007 recommended for isolation assertions
 *
 * Usage:
 *   node scripts/e2e-cross-device.mjs [JOIN_CODE]
 */
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright'
import fs from 'fs'
import path from 'path'

const envPath = path.resolve('.env.local')
if (!fs.existsSync(envPath)) {
  console.error('Missing .env.local')
  process.exit(1)
}

const env = Object.fromEntries(
  fs
    .readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((l) => !l.startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=')
      return [l.slice(0, i), l.slice(i + 1)]
    }),
)

const URL = env.VITE_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY
const APP = process.env.E2E_APP_URL || 'http://127.0.0.1:4173/past-progressive/'
const AUTH = path.resolve('.auth/teacher.json')
const REPORT = []
const log = (fn, status, detail = '') => {
  REPORT.push({ fn, status, detail })
  console.log(`[${status}] ${fn}${detail ? ' — ' + detail : ''}`)
}

const mk = () =>
  createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })

async function joinApi(code, name, teamIndex) {
  const c = mk()
  await c.auth.signInAnonymously({ options: { data: { role: 'student', display_name: name } } })
  const { data: sess, error: sErr } = await c.rpc('get_session_by_join_code', { p_code: code })
  if (sErr) throw sErr
  const session = Array.isArray(sess) ? sess[0] : sess
  if (!session?.id) throw new Error(`Session ${code} not found`)
  const { data: teams, error: tErr } = await c.rpc('get_teams_by_join_code', { p_code: code })
  if (tErr) throw tErr
  const teamList = Array.isArray(teams) ? teams : []
  const team = teamList[teamIndex]
  if (!team) throw new Error(`Team index ${teamIndex} missing`)
  const uid = (await c.auth.getUser()).data.user.id
  const { data: existing } = await c
    .from('session_participants')
    .select('*')
    .eq('session_id', session.id)
    .eq('user_id', uid)
    .maybeSingle()
  let part = existing
  if (!existing) {
    const { data: inserted, error: pErr } = await c
      .from('session_participants')
      .insert({
        session_id: session.id,
        team_id: team.id,
        user_id: uid,
        display_name: name,
        role: 'student',
        is_online: true,
      })
      .select('*')
      .single()
    if (pErr) throw pErr
    part = inserted
  }
  return { c, session, team, part, teamKey: team.team_key, teamList }
}

async function main() {
  const stamp = Date.now()
  let joinCode = (process.argv[2] || process.env.E2E_JOIN_CODE || '').toUpperCase()
  const browser = await chromium.launch({ headless: true })

  try {
    if (!fs.existsSync(AUTH)) {
      log('0. Teacher storageState', 'Blocked', 'Missing .auth/teacher.json')
      return
    }

    const teacherContext = await browser.newContext({
      storageState: AUTH,
      baseURL: APP,
    })
    const teacherPage = await teacherContext.newPage()
    await teacherPage.goto(`${APP}#/teacher`)
    await teacherPage.waitForTimeout(1500)

    // Create or resume session from dashboard if needed
    const createBtn = teacherPage.getByRole('button', { name: /create|new session|بدء|جلسة/i })
    if (await createBtn.count()) {
      try {
        await createBtn.first().click({ timeout: 3000 })
        await teacherPage.waitForTimeout(2000)
      } catch {
        /* may already have session */
      }
    }

    // Prefer join code from localStorage session snapshot if argv empty
    const stored = await teacherPage.evaluate(() => {
      try {
        const raw = localStorage.getItem('eda-session-v1')
        return raw ? JSON.parse(raw) : null
      } catch {
        return null
      }
    })
    if (!joinCode) {
      joinCode = String(stored?.state?.session?.joinCode || '').toUpperCase()
    }
    if (!joinCode) {
      log('0b. Session code', 'Blocked', 'Provide JOIN_CODE or create session in UI first')
      return
    }
    log('0b. Session code', 'Passed', joinCode)

    await teacherPage.goto(`${APP}#/teacher/command`)
    await teacherPage.waitForSelector('[data-testid="live-mission-mirror"], [data-testid="command-quick-bar"]', {
      timeout: 20000,
    })
    log('1. Teacher command center', 'Passed')

    // Independent student context (no shared storage)
    const studentContext = await browser.newContext({ baseURL: APP })
    const studentPage = await studentContext.newPage()
    await studentPage.goto(`${APP}#/student/join`)
    await studentPage.getByPlaceholder('Sara').fill(`XD-${stamp}`)
    await studentPage.getByPlaceholder('ABCD12').fill(joinCode)
    await studentPage.getByRole('button', { name: /Time Detectives/i }).click()
    await studentPage.getByRole('button', { name: /Join Team Workspace|Enter Waiting Lobby/i }).click()
    await studentPage.waitForURL(/student\/(lobby|mission)/, { timeout: 20000 })
    log('2. Student join independent context', 'Passed')

    await studentPage.goto(`${APP}#/student/whiteboard`)
    await studentPage.waitForSelector('[data-testid="whiteboard-section-time_detectives"]', {
      timeout: 20000,
    })
    const otherSections = await studentPage.locator('[data-testid^="whiteboard-section-"]').count()
    log(
      '3. Student team isolation UI',
      otherSections === 1 ? 'Passed' : 'Failed',
      `visibleSections=${otherSections}`,
    )

    const stickyText = `XD-STICKY-${stamp}`
    await studentPage.getByTestId('whiteboard-draft').fill(stickyText)
    await studentPage.getByTestId('whiteboard-add').click()
    await studentPage.waitForTimeout(1500)
    const saveStatus = await studentPage.getByTestId('whiteboard-save-status').textContent().catch(() => '')
    log(
      '4. Student sticky save ack',
      (saveStatus || '').includes('Saved') || (await studentPage.getByTestId('whiteboard-card').count()) > 0
        ? 'Passed'
        : 'Failed',
      saveStatus || 'card present check',
    )

    // Teacher should see sticky text without refresh (mirror)
    await teacherPage.goto(`${APP}#/teacher/command`)
    const appeared = await teacherPage
      .getByTestId('mirror-sticky')
      .filter({ hasText: stickyText })
      .first()
      .waitFor({ timeout: 12000 })
      .then(() => true)
      .catch(() => false)
    log('5. Teacher mirror shows sticky live', appeared ? 'Passed' : 'Failed', stickyText)

    // API isolation: student team 0 should not read team 1 items after APPLY_007
    const s0 = await joinApi(joinCode, `API-T0-${stamp}`, 0)
    const s1 = await joinApi(joinCode, `API-T1-${stamp}`, 1)
    const { data: wid } = await s0.c.rpc('ensure_session_whiteboard', { p_session_id: s0.session.id })
    const secret = `SECRET-T1-${stamp}`
    await s1.c.from('whiteboard_items').insert({
      session_id: s1.session.id,
      whiteboard_id: wid,
      team_id: s1.team.id,
      author_id: s1.part.id,
      item_type: 'sticky',
      content: { text: secret },
      position_x: 12,
      position_y: 12,
      status: 'active',
    })
    const { data: leaked } = await s0.c
      .from('whiteboard_items')
      .select('content')
      .eq('session_id', s0.session.id)
      .eq('status', 'active')
    const leakHit = (leaked ?? []).some((row) => String(row.content?.text ?? '') === secret)
    log(
      '6. API team isolation (APPLY_007)',
      leakHit ? 'Failed' : 'Passed',
      leakHit ? 'student saw other team text — apply APPLY_007' : 'no cross-team leak',
    )

    // Lock via teacher browser (RPC/UI path): click Lock on Time Detectives if present.
    await teacherPage.goto(`${APP}#/teacher/whiteboard`)
    await teacherPage.waitForTimeout(2000)
    const lockBtn = teacherPage.getByRole('button', { name: /^Open$|^Locked$/i }).first()
    if (await lockBtn.count()) {
      const label = await lockBtn.textContent()
      if (label && /Open/i.test(label)) await lockBtn.click()
      await teacherPage.waitForTimeout(800)
    }
    const { error: lockErr } = await s0.c.from('whiteboard_items').insert({
      session_id: s0.session.id,
      whiteboard_id: wid,
      team_id: s0.team.id,
      author_id: s0.part.id,
      item_type: 'sticky',
      content: { text: `LOCKED-${stamp}` },
      position_x: 20,
      position_y: 20,
      status: 'active',
    })
    log(
      '7. Server lock blocks insert (APPLY_007)',
      lockErr ? 'Passed' : 'Failed',
      lockErr?.message || 'insert succeeded — lock UI/APPLY_007 may be pending',
    )

    await s0.c.auth.signOut()
    await s1.c.auth.signOut()
    await studentContext.close()
    await teacherContext.close()
  } catch (err) {
    log('X. Suite error', 'Failed', err instanceof Error ? err.message : String(err))
  } finally {
    await browser.close()
    const passed = REPORT.filter((r) => r.status === 'Passed').length
    const failed = REPORT.filter((r) => r.status === 'Failed').length
    const blocked = REPORT.filter((r) => r.status === 'Blocked').length
    console.log(`\nSummary Passed=${passed} Failed=${failed} Blocked=${blocked}`)
    fs.mkdirSync('test-results', { recursive: true })
    fs.writeFileSync(
      'test-results/cross-device-report.json',
      JSON.stringify({ generatedAt: new Date().toISOString(), REPORT }, null, 2),
    )
  }
}

main()
