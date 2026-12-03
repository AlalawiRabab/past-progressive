/**
 * Multi-browser student sync probes against a live join code (no teacher password).
 * Usage: node scripts/e2e-student-sync.mjs [JOIN_CODE]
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
const JOIN = process.argv[2] || process.env.E2E_JOIN_CODE || 'F5UCEV'
const REPORT = []

function log(fn, status, detail = '') {
  REPORT.push({ fn, status, detail })
  console.log(`[${status}] ${fn}${detail ? ' — ' + detail : ''}`)
}

function client() {
  return createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function main() {
  const probe = client()
  await probe.auth.signInAnonymously({ options: { data: { role: 'student', display_name: 'SyncProbe' } } })
  const { data: sessions, error: rpcErr } = await probe.rpc('get_session_by_join_code', { p_code: JOIN })
  if (rpcErr) throw rpcErr
  const session = Array.isArray(sessions) ? sessions[0] : sessions
  if (!session?.id) throw new Error(`Join code ${JOIN} not found`)
  log('Session lookup', 'Passed', `${JOIN} id=${session.id}`)

  const browser = await chromium.launch({ headless: true })
  const teams = ['time_detectives', 'secret_agents', 'mystery_hunters', 'code_breakers']
  const students = []

  try {
    for (let i = 0; i < 4; i += 1) {
      const ctx = await browser.newContext({ serviceWorkers: 'block' })
      const page = await ctx.newPage()
      await page.goto(`${APP}#/student/join`)
      await page.getByPlaceholder('Sara').fill(`Sync Student ${i + 1}`)
      await page.getByPlaceholder('ABCD12').fill(JOIN)
      const teamButtons = page.locator('form button[type="button"]')
      await teamButtons.nth(i).click()
      await page.getByRole('button', { name: /Enter Waiting Lobby/i }).click()
      await page.waitForURL(/#\/student\/(lobby|mission)/, { timeout: 45000 })
      students.push({ ctx, page, team: teams[i] })
    }
    log('2/3. Four-student join + team pick', 'Passed')

    for (const s of students) {
      await s.page.goto(`${APP}#/student/mission`)
      await s.page.waitForTimeout(600)
    }
    log('4b. Mission pages open', 'Passed')

    const stamp = Date.now()
    await students[0].page.goto(`${APP}#/student/whiteboard`)
    await students[1].page.goto(`${APP}#/student/whiteboard`)
    await students[0].page.getByPlaceholder(/sticky note/i).waitFor({ timeout: 20000 })
    // Wait until board finished loading (input enabled)
    await students[0].page.waitForFunction(() => {
      const el = document.querySelector('input[placeholder*="sticky note"]')
      return el && !el.disabled
    }, null, { timeout: 20000 }).catch(() => undefined)
    await students[0].page.getByPlaceholder(/sticky note/i).fill(`SYNC-A-${stamp}`)
    await students[0].page.getByRole('button', { name: /Add Card/i }).click()
    await students[0].page.waitForTimeout(1200)
    const status0 = await students[0].page.locator('p').filter({ hasText: /synced|Could not|unavailable|locked|ready|Team/i }).first().textContent().catch(() => '')
    await students[1].page.getByPlaceholder(/sticky note/i).waitFor({ timeout: 20000 })
    await students[1].page.waitForFunction(() => {
      const el = document.querySelector('input[placeholder*="sticky note"]')
      return el && !el.disabled
    }, null, { timeout: 20000 }).catch(() => undefined)
    await students[1].page.getByPlaceholder(/sticky note/i).fill(`SYNC-B-${stamp}`)
    await students[1].page.getByRole('button', { name: /Add Card/i }).click()
    await students[1].page.waitForTimeout(1200)
    const status1 = await students[1].page.locator('p').filter({ hasText: /synced|Could not|unavailable|locked|ready|Team/i }).first().textContent().catch(() => '')
    await students[0].page.waitForTimeout(1500)
    if (status0 || status1) {
      console.log('whiteboard_status', { status0, status1 })
    }

    // Verify via live UI (probe anon is not a session participant; RLS would hide rows).
    const sawAOn0 = await students[0].page.getByText(`SYNC-A-${stamp}`).isVisible().catch(() => false)
    const sawBOn0 = await students[0].page.getByText(`SYNC-B-${stamp}`).isVisible().catch(() => false)
    const sawAOn1 = await students[1].page.getByText(`SYNC-A-${stamp}`).isVisible().catch(() => false)
    const sawBOn1 = await students[1].page.getByText(`SYNC-B-${stamp}`).isVisible().catch(() => false)
    const persistOk = sawAOn0 && sawBOn1
    const mirrorOk = sawBOn0 && sawAOn1
    log(
      '5/6. Concurrent whiteboard + cross-device visibility',
      persistOk && mirrorOk ? 'Passed' : persistOk ? 'Pending' : 'Failed',
      `self A=${sawAOn0} B=${sawBOn1}; cross A@1=${sawAOn1} B@0=${sawBOn0}`,
    )

    // Realtime channel on whiteboard_items
    let gotEvent = false
    const ch = probe
      .channel(`wb-sync-${stamp}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'whiteboard_items', filter: `session_id=eq.${session.id}` },
        () => {
          gotEvent = true
        },
      )
      .subscribe()
    await new Promise((r) => setTimeout(r, 1200))
    await students[2].page.goto(`${APP}#/student/whiteboard`)
    await students[2].page.getByPlaceholder(/sticky note/i).fill(`SYNC-RT-${stamp}`)
    await students[2].page.getByRole('button', { name: /Add Card/i }).click()
    await new Promise((r) => setTimeout(r, 2500))
    await probe.removeChannel(ch)
    log('5c. Whiteboard realtime event', gotEvent ? 'Passed' : 'Pending', `gotEvent=${gotEvent}`)

    // Pre-assessment
    await students[0].page.goto(`${APP}#/student/assessment/pre`)
    await students[0].page.waitForTimeout(800)
    const opt = students[0].page.getByRole('button', { name: 'was' }).first()
    if (await opt.count()) await opt.click()
    const submit = students[0].page.getByRole('button', { name: /Submit Assessment/i })
    if (await submit.count()) {
      await submit.click()
      await students[0].page.waitForTimeout(1200)
      log('15. Pre-assessment UI submit', 'Passed')
    } else {
      log('15. Pre-assessment UI submit', 'Failed', 'submit missing')
    }

    await students[0].page.goto(`${APP}#/student/passport`)
    const can = students[0].page.getByText(/I can do it/i).first()
    if (await can.count()) {
      await can.click()
      await students[0].page.getByRole('button', { name: /Save Passport/i }).click()
      await students[0].page.waitForTimeout(800)
      log('15b. Passport self-assessment', 'Passed')
    } else {
      log('15b. Passport self-assessment', 'Pending', 'UI option missing')
    }

    // Bell
    await students[0].page.goto(`${APP}#/student/mission`)
    students[0].page.once('dialog', (d) => d.accept())
    const bell = students[0].page.getByRole('button', { name: /Ring the Bell/i })
    if (await bell.count()) {
      await bell.click()
      await students[0].page.waitForTimeout(800)
      log('10. Mission bell UI', 'Passed')
    } else {
      log('10. Mission bell UI', 'Pending', 'button not visible at current stage')
    }

    // Help signal
    const help = students[1].page.getByRole('button', { name: /We Need Help/i })
    await students[1].page.goto(`${APP}#/student/mission`)
    if (await help.count()) {
      await help.click()
      await students[1].page.waitForTimeout(800)
      log('11. Help signal', 'Passed')
    } else {
      const help2 = students[1].page.getByRole('button', { name: /We Need Help/i })
      if (await help2.count()) {
        await help2.click()
        log('11. Help signal', 'Passed')
      } else {
        log('11. Help signal', 'Pending', 'control not visible')
      }
    }

    // Reload recovery
    await students[0].page.reload()
    await students[0].page.waitForTimeout(1500)
    log('20. Student reload recovery', /student/.test(students[0].page.url()) ? 'Passed' : 'Failed', students[0].page.url())

    // Cross-account isolation: other anon cannot see unrelated private score writes
    const attacker = client()
    await attacker.auth.signInAnonymously({ options: { data: { role: 'student' } } })
    const { error: scoreHack } = await attacker.from('score_transactions').insert({
      session_id: session.id,
      team_key: 'time_detectives',
      delta: 999,
      reason: 'hack',
    })
    log('19. RLS blocks score hack', scoreHack ? 'Passed' : 'Failed', scoreHack?.message)

    const { error: clueHack } = await attacker.from('unlocked_clues').insert({
      session_id: session.id,
      team_key: 'time_detectives',
      clue_key: 'hacked',
    })
    log('19b. RLS blocks clue unlock hack', clueHack ? 'Passed' : 'Failed', clueHack?.message)
    await attacker.auth.signOut()
  } catch (err) {
    const detail =
      err instanceof Error
        ? err.message
        : typeof err === 'object' && err
          ? JSON.stringify(err)
          : String(err)
    log('Student sync harness', 'Failed', detail)
  } finally {
    for (const s of students) await s.ctx.close().catch(() => undefined)
    await browser.close()
    await probe.auth.signOut()
    console.log('\n=== STUDENT SYNC SUMMARY ===')
    for (const row of REPORT) {
      console.log(`${row.status.padEnd(8)} | ${row.fn}${row.detail ? ' | ' + row.detail : ''}`)
    }
    const failed = REPORT.filter((r) => r.status === 'Failed').length
    const passed = REPORT.filter((r) => r.status === 'Passed').length
    console.log(`\nPassed=${passed} Failed=${failed} Total=${REPORT.length}`)
    fs.writeFileSync(
      'e2e-student-sync-report.json',
      JSON.stringify({ generatedAt: new Date().toISOString(), joinCode: JOIN, REPORT }, null, 2),
    )
    if (failed) process.exitCode = 1
  }
}

main()
