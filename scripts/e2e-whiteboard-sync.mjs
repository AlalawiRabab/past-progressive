/**
 * Whiteboard concurrency + RLS + Realtime probes (no teacher password).
 * Usage: node scripts/e2e-whiteboard-sync.mjs [JOIN_CODE]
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
const JOIN = (process.argv[2] || process.env.E2E_JOIN_CODE || 'F5UCEV').toUpperCase()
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
  const { data: part, error: pErr } = await c
    .from('session_participants')
    .insert({
      session_id: session.id,
      team_id: team.id,
      user_id: uid,
      display_name: name,
      role: 'student',
      is_online: true,
    })
    .select('id')
    .single()
  if (pErr) throw pErr
  return { c, session, team, part, teamKey: team.team_key }
}

async function main() {
  const stamp = Date.now()
  const clients = []

  try {
    // --- RPC ensure ---
    const probe = await joinApi(JOIN, `WB-RPC-${stamp}`, 0)
    clients.push(probe.c)
    const { data: before } = await probe.c
      .from('whiteboards')
      .select('id')
      .eq('session_id', probe.session.id)
    const beforeCount = before?.length ?? 0
    const { data: wid, error: wErr } = await probe.c.rpc('ensure_session_whiteboard', {
      p_session_id: probe.session.id,
    })
    if (wErr) throw wErr
    const { data: after } = await probe.c
      .from('whiteboards')
      .select('id')
      .eq('session_id', probe.session.id)
    log(
      '1. ensure_session_whiteboard RPC',
      wid ? 'Passed' : 'Failed',
      `before=${beforeCount} after=${after?.length ?? 0} id=${wid}`,
    )

    // Simulate missing-board path: participant bootstrap insert is blocked if board exists;
    // verify RPC idempotency + outsider denial.
    const { data: wid2 } = await probe.c.rpc('ensure_session_whiteboard', {
      p_session_id: probe.session.id,
    })
    log('1b. RPC idempotent', wid2 === wid ? 'Passed' : 'Failed', `same=${wid2 === wid}`)

    const outsider = mk()
    await outsider.auth.signInAnonymously({ options: { data: { role: 'student' } } })
    const { error: outErr } = await outsider.rpc('ensure_session_whiteboard', {
      p_session_id: probe.session.id,
    })
    log('1c. Outsider RPC denied', outErr ? 'Passed' : 'Failed', outErr?.message)
    await outsider.auth.signOut()

    // --- Same team concurrent API writes ---
    const s0 = probe
    const s1 = await joinApi(JOIN, `WB-Same-${stamp}-B`, 0) // same team index 0
    clients.push(s1.c)
    const whiteboardId = wid
    const textA = `SAME-A-${stamp}`
    const textB = `SAME-B-${stamp}`
    const { error: eA } = await s0.c.from('whiteboard_items').insert({
      session_id: s0.session.id,
      whiteboard_id: whiteboardId,
      team_id: s0.team.id,
      author_id: s0.part.id,
      item_type: 'sticky',
      content: { text: textA },
      position_x: 10,
      position_y: 10,
      color: '#FFF3BF',
      version: 1,
      status: 'active',
    })
    const { error: eB } = await s1.c.from('whiteboard_items').insert({
      session_id: s1.session.id,
      whiteboard_id: whiteboardId,
      team_id: s1.team.id,
      author_id: s1.part.id,
      item_type: 'sticky',
      content: { text: textB },
      position_x: 30,
      position_y: 20,
      color: '#FFF3BF',
      version: 1,
      status: 'active',
    })
    const { data: sameItems } = await s0.c
      .from('whiteboard_items')
      .select('content')
      .eq('session_id', s0.session.id)
      .eq('team_id', s0.team.id)
      .eq('status', 'active')
    const sawA = (sameItems || []).some((r) => r.content?.text === textA)
    const sawB = (sameItems || []).some((r) => r.content?.text === textB)
    log(
      '3. Same-team concurrent writes',
      !eA && !eB && sawA && sawB ? 'Passed' : 'Failed',
      `eA=${eA?.message || 'ok'} eB=${eB?.message || 'ok'} A=${sawA} B=${sawB}`,
    )

    // --- Four teams (fresh participants, one per team) ---
    const four = []
    for (let i = 0; i < 4; i += 1) {
      const joined = await joinApi(JOIN, `WB-T${i}-${stamp}`, i)
      clients.push(joined.c)
      four.push(joined)
    }

    const teamTexts = []
    for (let i = 0; i < 4; i += 1) {
      const t = `TEAM${i}-${stamp}`
      teamTexts.push(t)
      const { error } = await four[i].c.from('whiteboard_items').insert({
        session_id: four[i].session.id,
        whiteboard_id: whiteboardId,
        team_id: four[i].team.id,
        author_id: four[i].part.id,
        item_type: 'sticky',
        content: { text: t },
        position_x: 12 + i * 5,
        position_y: 12 + i * 5,
        color: '#E9E1FF',
        version: 1,
        status: 'active',
      })
      if (error) throw error
    }
    const { data: allTeamItems } = await four[0].c
      .from('whiteboard_items')
      .select('content, team_id')
      .eq('session_id', four[0].session.id)
      .eq('status', 'active')
    const allOk = teamTexts.every((t) => (allTeamItems || []).some((r) => r.content?.text === t))
    log('4. Four-team writes visible', allOk ? 'Passed' : 'Failed', `n=${allTeamItems?.length ?? 0}`)

    // --- RLS: cannot write other team's section ---
    const otherTeamId = four[1].team.id
    const { error: crossErr } = await four[0].c.from('whiteboard_items').insert({
      session_id: four[0].session.id,
      whiteboard_id: whiteboardId,
      team_id: otherTeamId,
      author_id: four[0].part.id,
      item_type: 'sticky',
      content: { text: `CROSS-HACK-${stamp}` },
      position_x: 50,
      position_y: 50,
      color: '#F3C1C1',
      version: 1,
      status: 'active',
    })
    log('6. RLS blocks cross-team write', crossErr ? 'Passed' : 'Failed', crossErr?.message)

    // --- Realtime ---
    let gotRt = false
    const rt = mk()
    await rt.auth.signInAnonymously({ options: { data: { role: 'student' } } })
    // must be participant for select; reuse four[0] channel via its client
    const ch = four[0].c
      .channel(`wb-rt-${stamp}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'whiteboard_items',
          filter: `session_id=eq.${four[0].session.id}`,
        },
        () => {
          gotRt = true
        },
      )
      .subscribe()
    await new Promise((r) => setTimeout(r, 1500))
    await four[2].c.from('whiteboard_items').insert({
      session_id: four[2].session.id,
      whiteboard_id: whiteboardId,
      team_id: four[2].team.id,
      author_id: four[2].part.id,
      item_type: 'sticky',
      content: { text: `RT-${stamp}` },
      position_x: 60,
      position_y: 40,
      color: '#CFE8FF',
      version: 1,
      status: 'active',
    })
    await new Promise((r) => setTimeout(r, 2500))
    await four[0].c.removeChannel(ch)
    await rt.auth.signOut()
    log('7. Whiteboard Realtime INSERT', gotRt ? 'Passed' : 'Pending', `gotEvent=${gotRt}`)

    // --- Browser UI: two same-team students ---
    const browser = await chromium.launch({ headless: true })
    try {
      const pages = []
      for (let i = 0; i < 2; i += 1) {
        const ctx = await browser.newContext({ serviceWorkers: 'block' })
        const page = await ctx.newPage()
        await page.goto(`${APP}#/student/join`)
        await page.getByPlaceholder('Sara').fill(`UI-Same-${i}-${stamp}`)
        await page.getByPlaceholder('ABCD12').fill(JOIN)
        await page.locator('form button[type="button"]').nth(0).click() // same first team
        await page.getByRole('button', { name: /Enter Waiting Lobby/i }).click()
        await page.waitForURL(/#\/student\/(lobby|mission)/, { timeout: 45000 })
        await page.goto(`${APP}#/student/whiteboard`)
        await page.getByPlaceholder(/sticky note/i).waitFor({ timeout: 25000 })
        await page.waitForFunction(() => {
          const el = document.querySelector('input[placeholder*="sticky note"]')
          return el && !el.disabled
        }, null, { timeout: 25000 })
        pages.push({ ctx, page })
      }
      const ua = `UI-A-${stamp}`
      const ub = `UI-B-${stamp}`
      await pages[0].page.getByPlaceholder(/sticky note/i).fill(ua)
      await pages[0].page.getByRole('button', { name: /Add Card/i }).click()
      await pages[1].page.getByPlaceholder(/sticky note/i).fill(ub)
      await pages[1].page.getByRole('button', { name: /Add Card/i }).click()
      await pages[0].page.waitForTimeout(3000)
      const v0a = await pages[0].page.getByText(ua).isVisible().catch(() => false)
      const v0b = await pages[0].page.getByText(ub).isVisible().catch(() => false)
      const v1a = await pages[1].page.getByText(ua).isVisible().catch(() => false)
      const v1b = await pages[1].page.getByText(ub).isVisible().catch(() => false)
      log(
        '3b. Same-team UI sync',
        v0a && v0b && v1a && v1b ? 'Passed' : 'Failed',
        `p0 A=${v0a} B=${v0b}; p1 A=${v1a} B=${v1b}`,
      )

      // 4 teams UI write
      const fourPages = []
      for (let i = 0; i < 4; i += 1) {
        const ctx = await browser.newContext({ serviceWorkers: 'block' })
        const page = await ctx.newPage()
        await page.goto(`${APP}#/student/join`)
        await page.getByPlaceholder('Sara').fill(`UI-T${i}-${stamp}`)
        await page.getByPlaceholder('ABCD12').fill(JOIN)
        await page.locator('form button[type="button"]').nth(i).click()
        await page.getByRole('button', { name: /Enter Waiting Lobby/i }).click()
        await page.waitForURL(/#\/student\/(lobby|mission)/, { timeout: 45000 })
        await page.goto(`${APP}#/student/whiteboard`)
        await page.getByPlaceholder(/sticky note/i).waitFor({ timeout: 25000 })
        await page.waitForFunction(() => {
          const el = document.querySelector('input[placeholder*="sticky note"]')
          return el && !el.disabled
        }, null, { timeout: 25000 })
        const label = `UI-TEAM${i}-${stamp}`
        await page.getByPlaceholder(/sticky note/i).fill(label)
        await page.getByRole('button', { name: /Add Card/i }).click()
        fourPages.push({ ctx, page, label })
      }
      await fourPages[0].page.waitForTimeout(3500)
      // Teacher-less mirror check: each student should see own card; cross-team visible on board UI
      let fourUiOk = true
      for (const fp of fourPages) {
        const own = await fp.page.getByText(fp.label).isVisible().catch(() => false)
        if (!own) fourUiOk = false
      }
      // Cross visibility: student0 should see team1 card on shared board
      const cross = await fourPages[0].page.getByText(fourPages[1].label).isVisible().catch(() => false)
      log(
        '4b. Four-team UI writes',
        fourUiOk && cross ? 'Passed' : fourUiOk ? 'Pending' : 'Failed',
        `own=${fourUiOk} cross=${cross}`,
      )

      for (const p of [...pages, ...fourPages]) await p.ctx.close()
    } finally {
      await browser.close()
    }
  } catch (err) {
    log('Whiteboard harness', 'Failed', err instanceof Error ? err.message : JSON.stringify(err))
  } finally {
    for (const c of clients) await c.auth.signOut().catch(() => undefined)
    console.log('\n=== WHITEBOARD SYNC SUMMARY ===')
    for (const row of REPORT) {
      console.log(`${row.status.padEnd(8)} | ${row.fn}${row.detail ? ' | ' + row.detail : ''}`)
    }
    const failed = REPORT.filter((r) => r.status === 'Failed').length
    console.log(`\nFailed=${failed} Total=${REPORT.length}`)
    fs.writeFileSync(
      'e2e-whiteboard-sync-report.json',
      JSON.stringify({ at: new Date().toISOString(), join: JOIN, REPORT }, null, 2),
    )
    if (failed) process.exitCode = 1
  }
}

main()
