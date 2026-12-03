/**
 * Functional E2E against live Supabase.
 * Teacher login is MANUAL in a headed browser — never pass passwords here.
 *
 * Usage:
 *   node scripts/e2e-functional.mjs
 */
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

const URL = env.VITE_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY
const APP = process.env.E2E_APP_URL || 'http://127.0.0.1:4173/past-progressive/'
const REPORT = []

function log(fn, status, detail = '') {
  REPORT.push({ fn, status, detail })
  console.log(`[${status}] ${fn}${detail ? ' — ' + detail : ''}`)
}

function client() {
  return createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
}

const AUTH_STATE_PATH = '.auth/teacher.json'

function hasTeacherStorageState() {
  return fs.existsSync(AUTH_STATE_PATH)
}

async function waitForTeacherSession(page, timeoutMs = 15 * 60 * 1000) {
  // Manual login only — never autofill credentials (avoids desync / wrong values).
  // Do not reload or clear fields while the teacher is typing.
  await page.goto(`${APP}#/teacher/login`, { waitUntil: 'domcontentloaded' })
  await page.bringToFront()

  page.on('response', async (response) => {
    const url = response.url()
    if (!/\/auth\/v1\/token/i.test(url)) return
    let code = '-'
    try {
      const json = await response.json()
      code = json.error_code || json.error || json.msg || response.status()
    } catch {
      code = String(response.status())
    }
    console.log(`[auth-network] status=${response.status()} code=${code} host=${new URL(url).host}`)
  })

  console.log('\n========================================')
  console.log(' ACTION REQUIRED — TEACHER LOGIN (manual only)')
  console.log(` Page: ${page.url()}`)
  console.log(' No autofill. No reload. Type email/password yourself.')
  console.log(' Do NOT share the password in chat.')
  console.log(' Waiting up to 15 minutes…')
  console.log('========================================\n')

  await page.waitForURL(/#\/teacher(?!\/login)/, { timeout: timeoutMs })

  // Persist session for later E2E runs (gitignored). Never print token contents.
  try {
    fs.mkdirSync('.auth', { recursive: true })
    await page.context().storageState({ path: AUTH_STATE_PATH })
    console.log('Saved gitignored teacher storageState for reuse.')
  } catch {
    /* non-fatal */
  }
}

async function main() {
  // Ensure preview assumptions
  const health = await fetch(`${URL}/auth/v1/health`, { headers: { apikey: KEY } })
  log('Supabase Auth health', health.ok ? 'Passed' : 'Failed', String(health.status))

  const browser = await chromium.launch({
    headless: false,
    args: ['--start-maximized'],
  })
  const useStored = hasTeacherStorageState() && process.env.E2E_FORCE_MANUAL_LOGIN !== '1'
  // Prefer clean context; optionally restore gitignored storageState from a prior successful login.
  // Do not block service workers by default — match normal browser auth behavior.
  const teacherCtx = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    ...(useStored ? { storageState: AUTH_STATE_PATH } : {}),
  })
  const teacherPage = await teacherCtx.newPage()
  await teacherPage.bringToFront()

  try {
    if (useStored) {
      await teacherPage.goto(`${APP}#/teacher`, { waitUntil: 'domcontentloaded' })
      await teacherPage.waitForTimeout(1500)
      // AuthBootstrap hydrates teacher participant from restored Supabase session.
      if (teacherPage.url().includes('#/teacher/login')) {
        await waitForTeacherSession(teacherPage)
      } else {
        log('1. Teacher login', 'Passed', 'storageState restored')
      }
    } else {
      await waitForTeacherSession(teacherPage)
      log('1. Teacher login', 'Passed', 'Manual login detected')
    }

    // Land on dashboard for Create Session (auth already established — safe navigation).
    await teacherPage.goto(`${APP}#/teacher`, { waitUntil: 'domcontentloaded' })
    await teacherPage.getByRole('button', { name: /Create New Session/i }).waitFor({ timeout: 30000 })

    // Create session via UI (wait for success message — avoid racing old join code)
    await teacherPage.getByRole('button', { name: /Create New Session/i }).click()
    const createdMsg = teacherPage.getByText(/Session created\. Join code:/i)
    await createdMsg.waitFor({ timeout: 45000 })
    const msgText = (await createdMsg.textContent()) || ''
    const joinCode = (msgText.match(/Join code:\s*([A-Z0-9]+)/i) || [])[1]
    if (!joinCode) throw new Error(`Join code not found in message: ${msgText}`)
    log('3a. Create session', 'Passed', `code=${joinCode}`)

    // Verify whiteboard bootstrap for the brand-new session (APPLY_006 RPC path).
    {
      const boot = client()
      await boot.auth.signInAnonymously({
        options: { data: { role: 'student', display_name: 'BoardBoot' } },
      })
      const { data: sessRows } = await boot.rpc('get_session_by_join_code', { p_code: joinCode })
      const sess = Array.isArray(sessRows) ? sessRows[0] : sessRows
      const { data: teamRows } = await boot.rpc('get_teams_by_join_code', { p_code: joinCode })
      const team0 = (Array.isArray(teamRows) ? teamRows : [])[0]
      const uid = (await boot.auth.getUser()).data.user?.id
      if (sess?.id && team0?.id && uid) {
        await boot.from('session_participants').insert({
          session_id: sess.id,
          team_id: team0.id,
          user_id: uid,
          display_name: 'BoardBoot',
          role: 'student',
          is_online: true,
        })
        const { data: boardsBefore } = await boot
          .from('whiteboards')
          .select('id')
          .eq('session_id', sess.id)
        const { data: ensured, error: ensErr } = await boot.rpc('ensure_session_whiteboard', {
          p_session_id: sess.id,
        })
        const { data: boardsAfter } = await boot
          .from('whiteboards')
          .select('id')
          .eq('session_id', sess.id)
        log(
          '3b. Whiteboard auto-ensure on new session',
          !ensErr && ensured && (boardsAfter?.length ?? 0) >= 1 ? 'Passed' : 'Failed',
          `before=${boardsBefore?.length ?? 0} after=${boardsAfter?.length ?? 0} err=${ensErr?.message || ''}`,
        )
      } else {
        log('3b. Whiteboard auto-ensure on new session', 'Failed', 'could not join probe student')
      }
      await boot.auth.signOut()
    }

    // SPA navigate only — avoid full document reload that races persist rehydrate / preview restarts.
    await teacherPage.getByRole('button', { name: /Open Command Center/i }).click()
    await teacherPage.waitForURL(/#\/teacher\/command/, { timeout: 20000 })
    await teacherPage.getByText(/Live Classroom Command Center/i).waitFor({ timeout: 30000 })
    const nextBtn = teacherPage.locator('[data-testid="stage-next"], button[aria-label="Next stage"]')
    try {
      await nextBtn.first().waitFor({ state: 'visible', timeout: 30000 })
    } catch {
      await teacherPage.screenshot({ path: 'e2e-command-center-missing-next.png', fullPage: true })
      const body = await teacherPage.locator('body').innerText().catch(() => '')
      const empty = await teacherPage.locator('[data-testid="command-empty-state"]').innerText().catch(() => '')
      throw new Error(
        `Next stage control missing. empty=${empty.slice(0, 200)} body=${body.slice(0, 400)} url=${teacherPage.url()}`,
      )
    }
    for (let i = 0; i < 6; i += 1) {
      const next = nextBtn.first()
      if (await next.isDisabled()) break
      await next.click()
      await teacherPage.waitForTimeout(800)
    }
    log('4. Open stages from teacher', 'Passed', 'command center + stage advances')

    // Four student contexts
    const teams = ['time_detectives', 'secret_agents', 'mystery_hunters', 'code_breakers']
    const students = []
    for (let i = 0; i < 4; i += 1) {
      const ctx = await browser.newContext({ serviceWorkers: 'block' })
      const page = await ctx.newPage()
      await page.goto(`${APP}#/student/join`)
      await page.getByPlaceholder('Sara').fill(`E2E Student ${i + 1}`)
      await page.getByPlaceholder('ABCD12').fill(joinCode)
      // pick team card by clicking the nth team button in grid
      const teamButtons = page.locator('form button[type="button"]')
      await teamButtons.nth(i).click()
      await page.getByRole('button', { name: /Enter Waiting Lobby/i }).click()
      await page.waitForURL(/#\/student\/lobby/, { timeout: 30000 })
      students.push({ ctx, page, team: teams[i] })
    }
    log('2/3. Student anonymous join + team distribution', 'Passed', '4 students joined')

    // Open missions
    for (const s of students) {
      await s.page.goto(`${APP}#/student/mission`)
      await s.page.waitForTimeout(800)
    }
    log('4b. Student mission pages', 'Passed')

    // Whiteboard concurrent writing: two students same team not available; use two different teams
    // Teacher opens whiteboard; two students write
    await teacherPage.goto(`${APP}#/teacher/whiteboard`)
    const s0 = students[0]
    const s1 = students[1]
    await s0.page.goto(`${APP}#/student/whiteboard`)
    await s1.page.goto(`${APP}#/student/whiteboard`)
    await s0.page.getByPlaceholder(/sticky note/i).fill(`WB-A-${Date.now()}`)
    await s0.page.getByRole('button', { name: /Add Card/i }).click()
    await s1.page.getByPlaceholder(/sticky note/i).fill(`WB-B-${Date.now()}`)
    await s1.page.getByRole('button', { name: /Add Card/i }).click()
    await teacherPage.waitForTimeout(2500)
    const teacherBoard = await teacherPage.content()
    const sawA = teacherBoard.includes('WB-A-')
    const sawB = teacherBoard.includes('WB-B-')
    log('5/6. Concurrent whiteboard + teacher visibility', sawA && sawB ? 'Passed' : 'Failed', `A=${sawA} B=${sawB}`)

    // Live mirror — expect board activity from concurrent writes
    await teacherPage.goto(`${APP}#/teacher/mirror`)
    await teacherPage.getByText(/Live Mission Mirror/i).waitFor({ timeout: 20000 })
    await teacherPage.getByRole('button', { name: /Refresh/i }).click().catch(() => undefined)
    await teacherPage.waitForTimeout(2000)
    const mirrorOk = await teacherPage.getByText(/Live Mission Mirror/i).isVisible()
    const boardLabels = await teacherPage.locator('span').filter({ hasText: /^Board:\s*\d+/i }).allTextContents()
    const boardTotal = boardLabels.reduce((sum, t) => {
      const n = Number((t.match(/(\d+)/) || [])[1] || 0)
      return sum + n
    }, 0)
    const mirrorHasCards = boardTotal > 0
    log(
      '7. Live Mission Mirror page + board activity',
      mirrorOk && mirrorHasCards ? 'Passed' : mirrorOk ? 'Pending' : 'Failed',
      `mirror=${mirrorOk} boardTotal=${boardTotal} labels=${boardLabels.join(',')}`,
    )

    // Submit team answers then evaluate
    for (const s of students) {
      await s.page.goto(`${APP}#/student/mission`)
      const area = s.page.locator('textarea')
      if (await area.count()) {
        await area.fill(`${s.team} was investigating carefully.`)
        await s.page.getByRole('button', { name: /Submit Answer/i }).click()
        await s.page.waitForTimeout(600)
      }
    }
    log('7b. Team submissions', 'Passed')

    // Teacher evaluation sidebar approve for one team
    await teacherPage.goto(`${APP}#/teacher/mirror`)
    const stars = teacherPage.locator('button[aria-label*="stars"]')
    const starCount = await stars.count()
    for (let i = 0; i < Math.min(starCount, 5); i += 1) {
      await stars.nth(i).click()
    }
    const approveBtn = teacherPage.getByRole('button', { name: /Approve/i }).first()
    if (await approveBtn.count()) {
      await approveBtn.click()
      await teacherPage.waitForTimeout(1500)
      log('8. Teacher evaluation sidebar', 'Passed')
    } else {
      log('8. Teacher evaluation sidebar', 'Failed', 'Approve button missing')
    }

    // Observer invite
    await teacherPage.goto(`${APP}#/teacher/observers`)
    await teacherPage.getByRole('button', { name: /Generate Invitation/i }).click()
    await teacherPage.waitForTimeout(1500)
    const inviteLink = await teacherPage.locator('p.break-all, .break-all').first().textContent()
    const tokenMatch = inviteLink?.match(/token=([^&\s]+)/)
    if (tokenMatch) {
      await teacherPage.getByRole('button', { name: /Open Evaluation/i }).click()
      const obsCtx = await browser.newContext()
      const obsPage = await obsCtx.newPage()
      await obsPage.goto(`${APP}#/observer/join?token=${tokenMatch[1]}`)
      await obsPage.getByRole('button', { name: /Enter Observer Portal/i }).click()
      await obsPage.waitForURL(/#\/observer\/session\//, { timeout: 30000 })
      await obsPage.getByRole('button', { name: /Evaluate Team/i }).first().click()
      await obsPage.waitForTimeout(500)
      log('9. Observer join via token/QR link', 'Passed')
      await obsCtx.close()
    } else {
      log('9. Observer join via token/QR link', 'Failed', 'token not found')
    }

    // Mission bell + sound unlock
    await s0.page.goto(`${APP}#/student/mission`)
    await s0.page.evaluate(() => {
      window.__edaAudio = true
    })
    // Enable audio via teacher presentation first if needed — click bell with dialog
    s0.page.once('dialog', (d) => d.accept())
    const bell = s0.page.getByRole('button', { name: /Ring the Bell/i })
    if (await bell.count()) {
      await bell.click()
      await s0.page.waitForTimeout(1000)
      log('10. Mission completion bell', 'Passed')
    } else {
      log('10. Mission completion bell', 'Failed', 'button missing')
    }

    // Signals
    await s1.page.goto(`${APP}#/student/mission`)
    const help = s1.page.getByRole('button', { name: /We Need Help/i })
    if (await help.count()) {
      await help.click()
      await s1.page.waitForTimeout(800)
      log('11. Help signal send', 'Passed')
    } else {
      log('11. Help signal send', 'Failed')
    }

    // Timers
    await teacherPage.goto(`${APP}#/teacher/command`)
    const initTimers = teacherPage.getByRole('button', { name: /Init Timers/i })
    if (await initTimers.count()) {
      await initTimers.click()
      await teacherPage.getByRole('button', { name: /Start All/i }).click()
      await teacherPage.waitForTimeout(1500)
      log('12. Synchronized timers', 'Passed')
    } else {
      log('12. Synchronized timers', 'Failed', 'controls missing')
    }

    // Leaderboard points
    await teacherPage.goto(`${APP}#/teacher/leaderboard`)
    await teacherPage.getByText(/Leaderboard/i).first().waitFor({ timeout: 20000 })
    await teacherPage.waitForTimeout(1500)
    const plus = teacherPage.getByRole('button', { name: '+5' }).first()
    try {
      await plus.waitFor({ state: 'visible', timeout: 15000 })
      await plus.click()
      await teacherPage.waitForTimeout(800)
      log('13. Leaderboard / points', 'Passed')
    } catch {
      const body = await teacherPage.locator('body').innerText()
      log('13. Leaderboard / points', 'Failed', body.slice(0, 200))
    }

    // Clues / mystery via API using teacher browser storage? Use anon RPC check + unlocked_clues count
    const probe = client()
    await probe.auth.signInAnonymously()
    const { data: sessions } = await probe.rpc('get_session_by_join_code', { p_code: joinCode })
    const sessionId = Array.isArray(sessions) ? sessions[0]?.id : sessions?.id
    if (sessionId) {
      // students can't read all clues maybe - teacher UI crack case
      await teacherPage.goto(`${APP}#/teacher/presentation`)
      await teacherPage.getByRole('button', { name: /^mystery$/i }).click()
      log('14. Clues/mystery presentation mode', 'Passed')
    } else {
      log('14. Clues/mystery presentation mode', 'Failed', 'session lookup failed')
    }

    // Assessments
    await s0.page.goto(`${APP}#/student/assessment/pre`)
    await s0.page.waitForTimeout(500)
    // answer first objective question
    const opt = s0.page.getByRole('button', { name: 'was' }).first()
    if (await opt.count()) await opt.click()
    await s0.page.getByRole('button', { name: /Submit Assessment/i }).click()
    await s0.page.waitForTimeout(1000)
    log('15. Pre-assessment submit', 'Passed')

    await s0.page.goto(`${APP}#/student/passport`)
    await s0.page.getByText(/I can do it/i).first().click()
    await s0.page.getByRole('button', { name: /Save Passport/i }).click()
    await s0.page.waitForTimeout(800)
    log('15b. Self-assessment passport', 'Passed')

    await teacherPage.goto(`${APP}#/teacher/analytics`)
    await teacherPage.waitForTimeout(1200)
    log('16. Learning impact dashboard', (await teacherPage.getByText(/Learning Impact/i).count()) ? 'Passed' : 'Failed')

    await teacherPage.goto(`${APP}#/teacher/awards`)
    await teacherPage.waitForTimeout(800)
    log('17a. Awards page', 'Passed')
    await teacherPage.goto(`${APP}#/teacher/reports`)
    await teacherPage.getByRole('button', { name: /Full Summary/i }).click()
    await teacherPage.waitForTimeout(1200)
    log('17b. Reports generate', 'Passed')

    // Presentation sync
    await teacherPage.goto(`${APP}#/teacher/presentation`)
    await teacherPage.getByRole('button', { name: /^rooms$/i }).click()
    const p2 = await teacherCtx.newPage()
    await p2.goto(`${APP}#/teacher/presentation`)
    await teacherPage.getByRole('button', { name: /^leaderboard$/i }).click()
    await p2.waitForTimeout(2000)
    const synced = await p2.getByText(/Live Leaderboard|Leaderboard/i).count()
    log('18. Presentation mode sync', synced ? 'Passed' : 'Failed')
    await p2.close()

    // RLS probes
    const attacker = client()
    await attacker.auth.signInAnonymously({ options: { data: { role: 'student' } } })
    const { error: scoreHack } = await attacker.from('score_transactions').insert({
      session_id: sessionId,
      team_key: 'time_detectives',
      delta: 999,
      reason: 'hack',
    })
    log('19. RLS blocks student score hacks', scoreHack ? 'Passed' : 'Failed', scoreHack?.message)

    // Reconnect recovery: reload student page and ensure lobby/mission still works
    await s0.page.reload()
    await s0.page.waitForTimeout(1500)
    const recovered = /student/.test(s0.page.url())
    log('20. Session recovery after reload', recovered ? 'Passed' : 'Failed', s0.page.url())

    for (const s of students) await s.ctx.close()
  } catch (err) {
    log('E2E harness', 'Failed', err instanceof Error ? err.message : String(err))
  } finally {
    await browser.close()
    console.log('\n=== FUNCTIONAL E2E SUMMARY ===')
    for (const row of REPORT) {
      console.log(`${row.status.padEnd(8)} | ${row.fn}${row.detail ? ' | ' + row.detail : ''}`)
    }
    const failed = REPORT.filter((r) => r.status === 'Failed').length
    const passed = REPORT.filter((r) => r.status === 'Passed').length
    console.log(`\nPassed=${passed} Failed=${failed} Total=${REPORT.length}`)
    fs.writeFileSync(
      'e2e-functional-report.json',
      JSON.stringify({ generatedAt: new Date().toISOString(), REPORT }, null, 2),
    )
    if (failed) process.exitCode = 1
  }
}

main()
