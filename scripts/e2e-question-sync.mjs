/**
 * Core scenario: teacher opens Memory Check → student sees Q1 → answers → teacher sees
 * name/answer/grade → Next Question → both on Q2.
 *
 * E2E_APP_URL=https://alalawirabab.github.io/past-progressive-v2-test/ node scripts/e2e-question-sync.mjs
 * If .auth/teacher.json is expired: E2E_HEADED=1 node scripts/e2e-question-sync.mjs
 * then sign in manually once (saves storageState).
 */
import { chromium } from 'playwright'
import fs from 'fs'

const APP = (process.env.E2E_APP_URL || 'https://alalawirabab.github.io/past-progressive-v2-test/').replace(
  /\/?$/,
  '/',
)
const AUTH = '.auth/teacher.json'
const HEADED = process.env.E2E_HEADED === '1'
const results = []
const log = (name, ok, detail = '') => {
  results.push({ name, status: ok ? 'Passed' : 'Failed', detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ' — ' + detail : ''}`)
}

async function ensureTeacherAuth(page, ctx) {
  await page.goto(`${APP}#/teacher`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  if (!/teacher\/login/.test(page.url())) {
    log('Teacher auth', true)
    return
  }
  if (!HEADED) {
    log('Teacher auth', false, 'expired — run E2E_HEADED=1 and sign in once')
    process.exit(1)
  }
  console.log('\nSign in as teacher in the opened window (up to 10 minutes)…\n')
  await page.waitForURL(/#\/teacher(?!\/login)/, { timeout: 600_000 })
  fs.mkdirSync('.auth', { recursive: true })
  await ctx.storageState({ path: AUTH })
  log('Teacher auth', true, 'manual login saved')
}

async function main() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: !HEADED,
  })
  const teacherCtx = await browser.newContext({
    ...(fs.existsSync(AUTH) ? { storageState: AUTH } : {}),
    serviceWorkers: 'block',
    viewport: { width: 1400, height: 900 },
  })
  const studentCtx = await browser.newContext({
    serviceWorkers: 'block',
    viewport: { width: 390, height: 844 },
  })
  const teacher = await teacherCtx.newPage()
  const student = await studentCtx.newPage()

  try {
    await ensureTeacherAuth(teacher, teacherCtx)

    const createBtn = teacher.getByRole('button', { name: /Create New Session/i }).first()
    if (await createBtn.isVisible().catch(() => false)) {
      await createBtn.click()
      await teacher.getByText(/Session created\. Join code:/i).waitFor({ timeout: 45000 }).catch(() => null)
      await teacher.waitForTimeout(800)
    }

    await teacher.goto(`${APP}#/teacher/command`)
    await teacher.getByTestId('live-lesson-status').waitFor({ timeout: 45000 })

    const joinCode = (await teacher.locator('text=/Code\\s+[A-Z0-9]{4,}/i').first().textContent())
      ?.match(/([A-Z0-9]{4,})/)?.[1]
    if (!joinCode) throw new Error('join code missing')
    log('Join code', true, joinCode)

    const start = teacher.getByTestId('start-lesson')
    if (await start.isVisible().catch(() => false)) {
      await start.click()
      await teacher.waitForTimeout(1000)
    }

    for (let i = 0; i < 12; i += 1) {
      const label = await teacher.getByTestId('live-lesson-status').innerText()
      if (/memory check|pre.assessment|Memory Check/i.test(label)) break
      const next = teacher.getByTestId('stage-next')
      if (await next.isDisabled()) break
      await next.click()
      await teacher.waitForTimeout(700)
    }
    await teacher.getByTestId('live-assessment-workspace').waitFor({ timeout: 20000 })
    log('Teacher assessment workspace', true)

    await teacher.getByTestId('private-review-mode').click()

    await student.goto(`${APP}#/student/join`)
    await student.getByPlaceholder('Sara').fill('Layla Sync')
    await student.getByPlaceholder('ABCD12').fill(joinCode)
    await student.locator('form button[type="button"]').first().click()
    await student.getByRole('button', { name: /Join Team Workspace/i }).click()
    await student.waitForURL(/#\/student\/(lobby|live)/, { timeout: 45000 })
    if (/lobby/.test(student.url())) {
      if (await start.isVisible().catch(() => false)) await start.click()
      await student.waitForURL(/#\/student\/live/, { timeout: 20000 })
    }

    for (let i = 0; i < 12; i += 1) {
      const body = await student.getByTestId('live-activity-body').innerText().catch(() => '')
      if (/Pre-Assessment|She ___ reading|question 1|Live question/i.test(body)) break
      const label = await teacher.getByTestId('live-lesson-status').innerText()
      if (/memory check/i.test(label)) break
      const next = teacher.getByTestId('stage-next')
      if (await next.isDisabled()) break
      await next.click()
      await teacher.waitForTimeout(800)
    }
    await student.getByTestId('student-question-index').waitFor({ timeout: 20000 })
    const q1 = await student.getByTestId('student-question-index').innerText()
    log('1-2. Student auto shows question', /1\s*\//.test(q1), q1)

    const tAnswer = Date.now()
    await student.getByTestId('option-was').click()
    await student.getByTestId('answer-save-status').waitFor({ timeout: 15000 })
    const save = await student.getByTestId('answer-save-status').innerText()
    log('3. Student answer saved', /Saved/i.test(save), save)

    await teacher.waitForFunction(
      () => {
        const rows = [...document.querySelectorAll('[data-testid="live-student-answer-row"]')]
        return rows.some((r) => {
          const nameOk = /Layla Sync/i.test(r.textContent || '')
          const mark = r.getAttribute('data-mark')
          return nameOk && (mark === 'correct' || mark === 'incorrect' || mark === 'answered')
        })
      },
      null,
      { timeout: 20000 },
    )
    const answerMs = Date.now() - tAnswer
    const row = teacher.locator('[data-testid="live-student-answer-row"]', { hasText: 'Layla Sync' }).first()
    const rowText = await row.innerText()
    const mark = await row.getAttribute('data-mark')
    log(
      '4. Teacher sees name + mark',
      /Layla Sync/i.test(rowText) && Boolean(mark && mark !== 'waiting'),
      `${answerMs}ms · mark=${mark} · ${rowText.slice(0, 80)}`,
    )

    const qNum = await teacher.getByTestId('teacher-question-number').innerText().catch(() => '')
    log('5. Question chrome visible', /Question/i.test(qNum), qNum)

    const tNext = Date.now()
    await teacher.getByTestId('next-question').click()
    await student.waitForFunction(
      () => {
        const el = document.querySelector('[data-testid="student-question-index"]')
        return el && /2\s*\//.test(el.textContent || '')
      },
      null,
      { timeout: 12000 },
    )
    const q2 = await student.getByTestId('student-question-index').innerText()
    const nextMs = Date.now() - tNext
    log('6-7. Next moves both to Q2', /2\s*\//.test(q2), `${nextMs}ms · ${q2}`)

    console.log('\n--- Summary ---')
    for (const r of results) console.log(`${r.status}\t${r.name}\t${r.detail}`)
    process.exit(results.some((r) => r.status === 'Failed') ? 1 : 0)
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
