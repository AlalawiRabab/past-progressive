/**
 * Dual-context teacher-led sync: Start Lesson + Next must auto-drive student /live.
 * Uses .auth/teacher.json when present; otherwise creates a waiting session via
 * any teacher JWT in localStorage from a prior Pages login is not available —
 * falls back to API stage bump if TEACHER_ACCESS_TOKEN is set.
 *
 * Usage:
 *   E2E_APP_URL=https://alalawirabab.github.io/past-progressive-v2-test/ node scripts/e2e-teacher-led-sync.mjs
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
const APP = (process.env.E2E_APP_URL || 'https://alalawirabab.github.io/past-progressive-v2-test/').replace(
  /\/?$/,
  '/',
)
const AUTH = '.auth/teacher.json'
const results = []
const log = (name, ok, detail = '') => {
  results.push({ name, status: ok ? 'Passed' : 'Failed', detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ' — ' + detail : ''}`)
}

function mk() {
  return createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function bumpStage(teacherClient, sessionId, stage, status = 'active') {
  const { data: current, error: readError } = await teacherClient
    .from('lesson_sessions')
    .select('settings')
    .eq('id', sessionId)
    .maybeSingle()
  if (readError) throw readError
  const settings = { ...((current?.settings) ?? {}) }
  const live = { ...((settings.live) ?? {}) }
  const stageRevision = Number(live.stageRevision ?? 0) + 1
  settings.live = {
    ...live,
    stageRevision,
    activityId: stage,
    activityType: stage,
    activityClosed: false,
    updatedAt: new Date().toISOString(),
  }
  const { data, error } = await teacherClient
    .from('lesson_sessions')
    .update({
      current_stage: stage,
      status,
      settings,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sessionId)
    .select('*')
    .single()
  if (error) throw error
  return data
}

async function main() {
  if (!fs.existsSync(AUTH)) {
    console.error('Missing .auth/teacher.json — run teacher login once first.')
    process.exit(2)
  }

  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const teacherCtx = await browser.newContext({ storageState: AUTH, serviceWorkers: 'block' })
  const studentCtx = await browser.newContext({
    serviceWorkers: 'block',
    viewport: { width: 390, height: 844 },
  })
  const teacherPage = await teacherCtx.newPage()
  const studentPage = await studentCtx.newPage()

  try {
    // Teacher: open dashboard / create or resume session
    await teacherPage.goto(`${APP}#/teacher`)
    await teacherPage.waitForTimeout(1500)
    const url = teacherPage.url()
    if (/teacher\/login/.test(url)) {
      log('Teacher auth still valid', false, 'redirected to login — refresh .auth/teacher.json')
      process.exit(1)
    }
    log('Teacher auth still valid', true, url)

    // Prefer creating a fresh waiting session
    const titleInput = teacherPage.getByPlaceholder(/Mystery of Yesterday|title/i).first()
    const createBtn = teacherPage.getByRole('button', { name: /Create New Session/i }).first()
    if (await createBtn.isVisible().catch(() => false)) {
      await createBtn.click()
      await teacherPage.waitForTimeout(2500)
    }

    await teacherPage.goto(`${APP}#/teacher/command`)
    await teacherPage.getByTestId('live-lesson-status').waitFor({ timeout: 30000 })
    const joinCode = (await teacherPage.locator('text=/Code\\s+[A-Z0-9]{4,}/i').first().textContent())
      ?.match(/([A-Z0-9]{4,})/)?.[1]
    if (!joinCode) throw new Error('Join code not found on Command Center')
    log('Command Center open', true, `code=${joinCode}`)

    // Student joins waiting lobby
    const t0Join = Date.now()
    await studentPage.goto(`${APP}#/student/join`)
    await studentPage.getByPlaceholder('Sara').fill('LiveSync Student')
    await studentPage.getByPlaceholder('ABCD12').fill(joinCode)
    await studentPage.locator('form button[type="button"]').first().click()
    await studentPage.getByRole('button', { name: /Enter Waiting Lobby/i }).click()
    await studentPage.waitForURL(/#\/student\/lobby/, { timeout: 45000 })
    await studentPage.getByTestId('student-waiting-screen').waitFor({ timeout: 15000 })
    log('1. Student waiting screen', true, `${Date.now() - t0Join}ms`)

    // Ensure session is waiting for a clean Start, else Start still bumps revision
    const startBtn = teacherPage.getByTestId('start-lesson')
    const tStart = Date.now()
    if (await startBtn.isVisible().catch(() => false)) {
      await startBtn.click()
    } else {
      // Already active — force first stage via Next/Prev cycle: use API from teacher browser storage
      const token = await teacherPage.evaluate(() => {
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i)
          if (k && k.includes('auth-token')) {
            try {
              const v = JSON.parse(localStorage.getItem(k) || '{}')
              return v?.access_token || v?.accessToken || null
            } catch {
              return null
            }
          }
        }
        return null
      })
      // Fallback: click Prev then stay, or Resync — push stage via UI Next after reset
      await teacherPage.getByTestId('resync-lesson').click()
    }

    await studentPage.waitForURL(/#\/student\/live/, { timeout: 15000 })
    await studentPage.getByTestId('live-activity-banner').waitFor({ timeout: 15000 })
    const startMs = Date.now() - tStart
    const banner = await studentPage.getByTestId('live-activity-banner').innerText()
    log('2. Start → student auto live', /Live Activity/i.test(banner), `${startMs}ms · ${banner.slice(0, 80)}`)

    // No independent Start Your Mission
    const missionCta = await studentPage.getByRole('button', { name: /Start Your Mission/i }).count()
    log('No Start Your Mission CTA', missionCta === 0)

    // Horizontal overflow at 390
    const overflow = await studentPage.evaluate(() => {
      const doc = document.documentElement
      return {
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        overflow: doc.scrollWidth > doc.clientWidth + 1,
      }
    })
    log('16. No horizontal overflow @390', !overflow.overflow, JSON.stringify(overflow))

    // Next stage
    const tNext = Date.now()
    await teacherPage.getByTestId('stage-next').click()
    await studentPage.waitForFunction(() => {
      const el = document.querySelector('[data-testid="live-activity-banner"]')
      return el && /Memory Check|Pre-Assessment|memory/i.test(el.textContent || '')
    }, null, { timeout: 12000 }).catch(() => null)
    const nextBanner = await studentPage.getByTestId('live-activity-banner').innerText()
    const nextMs = Date.now() - tNext
    const nextOk = /Memory Check|Pre|Assessment/i.test(nextBanner)
    log('3. Next → student activity auto', nextOk, `${nextMs}ms · ${nextBanner.slice(0, 100)}`)

    // Advance to mission_rooms (stage index ~5) and confirm mission text not objectives-as-default
    for (let i = 0; i < 8; i += 1) {
      const disabled = await teacherPage.getByTestId('stage-next').isDisabled()
      if (disabled) break
      const label = await teacherPage.getByTestId('live-lesson-status').innerText()
      if (/mission rooms|team mission/i.test(label)) break
      await teacherPage.getByTestId('stage-next').click()
      await teacherPage.waitForTimeout(400)
    }
    await studentPage.waitForTimeout(2000)
    const missionBody = await studentPage.getByTestId('live-activity-body').innerText()
    const missionOk =
      /Skill:|Team Whiteboard|Request Help|Mission Completed|Add Sticky/i.test(missionBody) &&
      !/^Learning Objectives/i.test(missionBody.trim())
    log('6/7. Team mission shows mission not objectives', missionOk, missionBody.slice(0, 120))

    console.log('\n--- Summary ---')
    for (const r of results) console.log(`${r.status}\t${r.name}\t${r.detail}`)
    const failed = results.filter((r) => r.status === 'Failed').length
    process.exit(failed ? 1 : 0)
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
