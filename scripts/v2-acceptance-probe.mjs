/**
 * Live acceptance probes after APPLY_007 + APPLY_008.
 * Teacher .auth may be expired — falls back to an open session join code.
 * Usage: node scripts/v2-acceptance-probe.mjs [JOIN_CODE]
 */
import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'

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
const results = []
const log = (name, ok, detail = '') => {
  results.push({ name, status: ok ? 'Passed' : 'Failed', detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ' — ' + detail : ''}`)
}

const mk = () =>
  createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })

async function joinStudent(code, name, teamIndex) {
  const c = mk()
  await c.auth.signInAnonymously({ options: { data: { role: 'student', display_name: name } } })
  const { data: sess, error: sErr } = await c.rpc('get_session_by_join_code', { p_code: code })
  if (sErr) throw sErr
  const session = Array.isArray(sess) ? sess[0] : sess
  if (!session?.id) throw new Error('session missing')
  const { data: teams } = await c.rpc('get_teams_by_join_code', { p_code: code })
  const teamList = Array.isArray(teams) ? teams : []
  const team = teamList[teamIndex]
  if (!team) throw new Error(`team index ${teamIndex} missing`)
  const uid = (await c.auth.getUser()).data.user.id
  const { data: existing } = await c
    .from('session_participants')
    .select('*')
    .eq('session_id', session.id)
    .eq('user_id', uid)
    .maybeSingle()
  let part = existing
  if (!existing) {
    const { data: inserted, error } = await c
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
    if (error) throw error
    part = inserted
  }
  return { c, session, team, part, teamList }
}

async function main() {
  const stamp = Date.now()
  let joinCode = (process.argv[2] || process.env.E2E_JOIN_CODE || '').toUpperCase()
  let sessionId = null

  // --- Schema / 008 presence (anon) ---
  {
    const c = mk()
    await c.auth.signInAnonymously()
    const { error: vErr } = await c.from('lesson_content_versions').select('id').limit(1)
    log(
      '008 lesson_content_versions exists',
      !vErr || !/does not exist|PGRST205|schema cache/i.test(vErr.message || ''),
      vErr?.message || 'ok',
    )
    const { error: mErr } = await c.from('lesson_media').select('id').limit(1)
    log(
      '008 lesson_media exists',
      !mErr || !/does not exist|PGRST205|schema cache/i.test(mErr.message || ''),
      mErr?.message || 'ok',
    )
    const { error: draftDeny } = await c.from('lesson_content_versions').insert({
      owner_id: (await c.auth.getUser()).data.user.id,
      title: 'hack',
      status: 'draft',
    })
    log('008 anon cannot create draft', Boolean(draftDeny), draftDeny?.message)

    const uid = (await c.auth.getUser()).data.user.id
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    )
    const { error: upErr } = await c.storage
      .from('lesson-media')
      .upload(`${uid}/probe-${stamp}.png`, png, { contentType: 'image/png', upsert: true })
    const msg = upErr?.message || ''
    const missing = /bucket not found|not found/i.test(msg)
    log('008 lesson-media bucket exists', !missing, missing ? msg : upErr ? `deny:${msg}` : 'allowed')
    log('008 non-teacher storage write denied', Boolean(upErr) && !missing, msg || 'unexpected allow')

    // Find open session if no code
    if (!joinCode) {
      const { data: open } = await c
        .from('lesson_sessions')
        .select('id, join_code, status')
        .in('status', ['waiting', 'active', 'paused'])
        .order('created_at', { ascending: false })
        .limit(1)
      if (open?.[0]) {
        joinCode = open[0].join_code
        sessionId = open[0].id
        log('Open session discovered', true, `${joinCode} (${open[0].status})`)
      } else {
        log('Open session discovered', false, 'none — create a session in Teacher Dashboard then re-run')
      }
    }
    await c.auth.signOut()
  }

  // --- 007 helpers ---
  {
    const c = mk()
    await c.auth.signInAnonymously()
    const { error: h1 } = await c.rpc('student_team_id', {
      p_session_id: '00000000-0000-0000-0000-000000000000',
    })
    log(
      '007 student_team_id RPC registered',
      !h1 || !/could not find|PGRST202|does not exist/i.test(h1.message || ''),
      h1?.message || 'callable',
    )
    const { error: h2 } = await c.rpc('is_team_member', {
      p_session_id: '00000000-0000-0000-0000-000000000000',
      p_team_id: '00000000-0000-0000-0000-000000000000',
    })
    log(
      '007 is_team_member(session,team) RPC registered',
      !h2 || !/could not find|PGRST202|does not exist/i.test(h2.message || ''),
      h2?.message || 'callable',
    )
    const { error: h3 } = await c.rpc('can_write_whiteboard_team', {
      p_session_id: '00000000-0000-0000-0000-000000000000',
      p_whiteboard_id: '00000000-0000-0000-0000-000000000000',
      p_team_id: '00000000-0000-0000-0000-000000000000',
    })
    log(
      '007 can_write_whiteboard_team RPC registered',
      !h3 || !/could not find|PGRST202|does not exist/i.test(h3.message || ''),
      h3?.message || 'callable',
    )
    await c.auth.signOut()
  }

  if (!joinCode) {
    // Realtime smoke still useful
    const c = mk()
    await c.auth.signInAnonymously()
    const status = await new Promise((resolve) => {
      const ch = c
        .channel(`accept-rt-${stamp}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'whiteboard_items' }, () => undefined)
        .subscribe((s) => {
          if (s === 'SUBSCRIBED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') resolve(s)
        })
      setTimeout(() => resolve('TIMEOUT'), 8000)
    })
    log('Realtime whiteboard_items subscribe', status === 'SUBSCRIBED', status)
    await c.auth.signOut()
    finish(null)
    return
  }

  if (!sessionId) {
    const scout = mk()
    await scout.auth.signInAnonymously()
    const { data: sess } = await scout.rpc('get_session_by_join_code', { p_code: joinCode })
    const row = Array.isArray(sess) ? sess[0] : sess
    sessionId = row?.id
    await scout.auth.signOut()
  }
  log('Session for probes', Boolean(sessionId), joinCode)

  const s0 = await joinStudent(joinCode, `S0-${stamp}`, 0)
  const s1 = await joinStudent(joinCode, `S1-${stamp}`, 0)
  const s2 = await joinStudent(joinCode, `S2-${stamp}`, 1)

  // Membership restore
  {
    const uid = (await s0.c.auth.getUser()).data.user.id
    const { data: row } = await s0.c
      .from('session_participants')
      .select('id, team_id')
      .eq('user_id', uid)
      .eq('session_id', s0.session.id)
      .maybeSingle()
    log('Membership restore query', row?.id === s0.part.id, row?.id)
  }

  const { data: wid, error: wErr } = await s0.c.rpc('ensure_session_whiteboard', {
    p_session_id: s0.session.id,
  })
  log('Whiteboard ensure', Boolean(wid) && !wErr, wErr?.message || String(wid))

  // Sections selectable
  {
    const { error: secErr } = await s0.c
      .from('whiteboard_sections')
      .select('team_id, is_locked')
      .eq('whiteboard_id', wid)
    log('007 whiteboard_sections selectable', !secErr, secErr?.message || 'ok')
    const { error: lockDeny } = await s0.c.from('whiteboard_sections').upsert(
      { whiteboard_id: wid, team_id: s0.team.id, is_locked: true },
      { onConflict: 'whiteboard_id,team_id' },
    )
    log('007 student cannot write locks', Boolean(lockDeny), lockDeny?.message)
  }

  const textA = `CONCUR-A-${stamp}`
  const textB = `CONCUR-B-${stamp}`
  const [{ error: eA, data: rowA }, { error: eB, data: rowB }] = await Promise.all([
    s0.c
      .from('whiteboard_items')
      .insert({
        session_id: s0.session.id,
        whiteboard_id: wid,
        team_id: s0.team.id,
        author_id: s0.part.id,
        item_type: 'sticky',
        content: { text: textA },
        position_x: 10,
        position_y: 10,
        status: 'active',
      })
      .select('id')
      .single(),
    s1.c
      .from('whiteboard_items')
      .insert({
        session_id: s1.session.id,
        whiteboard_id: wid,
        team_id: s1.team.id,
        author_id: s1.part.id,
        item_type: 'sticky',
        content: { text: textB },
        position_x: 30,
        position_y: 10,
        status: 'active',
      })
      .select('id')
      .single(),
  ])
  log('Concurrent same-team writes', !eA && !eB && rowA?.id && rowB?.id, `${eA?.message || ''} ${eB?.message || ''}`.trim())

  // Persist read-back
  const { data: mine } = await s0.c
    .from('whiteboard_items')
    .select('content')
    .eq('session_id', s0.session.id)
    .eq('status', 'active')
  const mineTexts = (mine ?? []).map((r) => String(r.content?.text ?? ''))
  log(
    'Sticky persistence read-back',
    mineTexts.includes(textA) && mineTexts.includes(textB),
    `rows=${mineTexts.length}`,
  )

  // Isolation
  const secret = `TEAM2-${stamp}`
  await s2.c.from('whiteboard_items').insert({
    session_id: s2.session.id,
    whiteboard_id: wid,
    team_id: s2.team.id,
    author_id: s2.part.id,
    item_type: 'sticky',
    content: { text: secret },
    position_x: 12,
    position_y: 40,
    status: 'active',
  })
  const { data: s0view } = await s0.c
    .from('whiteboard_items')
    .select('content')
    .eq('session_id', s0.session.id)
    .eq('status', 'active')
  const leak = (s0view ?? []).some((r) => String(r.content?.text ?? '') === secret)
  log('API isolation no cross-team read', !leak, leak ? 'LEAK' : `s0rows=${s0view?.length}`)

  const { error: crossIns } = await s0.c.from('whiteboard_items').insert({
    session_id: s0.session.id,
    whiteboard_id: wid,
    team_id: s2.team.id,
    author_id: s0.part.id,
    item_type: 'sticky',
    content: { text: `CROSS-${stamp}` },
    position_x: 15,
    position_y: 15,
    status: 'active',
  })
  log('API isolation no cross-team insert', Boolean(crossIns), crossIns?.message)

  // Help + completion (student)
  const team0Key = s0.team.team_key
  const { data: signal, error: sigErr } = await s0.c
    .from('team_signals')
    .insert({ session_id: s0.session.id, team_key: team0Key, signal_type: 'help' })
    .select('id')
    .single()
  log('Request Help insert', Boolean(signal?.id) && !sigErr, sigErr?.message || signal?.id)

  const { data: bell, error: bellErr } = await s0.c
    .from('mission_completion_events')
    .insert({
      session_id: s0.session.id,
      team_key: team0Key,
      idempotency_key: `${s0.session.id}:${team0Key}:probe:${stamp}`,
      completed_at: new Date().toISOString(),
    })
    .select('id')
    .single()
  log('Completion event insert', Boolean(bell?.id) && !bellErr, bellErr?.message || bell?.id)

  // Timers readable
  {
    const { data: timers, error: tErr } = await s0.c
      .from('team_timers')
      .select('id, status, team_key')
      .eq('session_id', s0.session.id)
    log('Timers selectable by student', !tErr, tErr?.message || `rows=${timers?.length ?? 0}`)
  }

  // Presentation readable if exists
  {
    const { data: pres, error: pErr } = await s0.c
      .from('presentation_states')
      .select('mode, payload')
      .eq('session_id', s0.session.id)
      .maybeSingle()
    log(
      'Presentation state selectable',
      !pErr,
      pErr?.message || (pres ? `mode=${pres.mode}` : 'empty row ok'),
    )
  }

  // Realtime
  {
    const status = await new Promise((resolve) => {
      const ch = s0.c
        .channel(`accept-rt-${stamp}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'whiteboard_items',
            filter: `session_id=eq.${s0.session.id}`,
          },
          () => undefined,
        )
        .subscribe((s) => {
          if (s === 'SUBSCRIBED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') resolve(s)
        })
      setTimeout(() => resolve('TIMEOUT'), 8000)
    })
    log('Realtime whiteboard_items subscribe', status === 'SUBSCRIBED', status)
  }

  await s0.c.auth.signOut()
  await s1.c.auth.signOut()
  await s2.c.auth.signOut()
  finish(joinCode)
}

function finish(joinCode) {
  const passed = results.filter((r) => r.status === 'Passed').length
  const failed = results.filter((r) => r.status === 'Failed').length
  if (joinCode) console.log(`\nJOIN_CODE=${joinCode}`)
  console.log(`Summary Passed=${passed} Failed=${failed}`)
  fs.mkdirSync('test-results', { recursive: true })
  fs.writeFileSync(
    'test-results/v2-acceptance-probe.json',
    JSON.stringify({ joinCode, at: new Date().toISOString(), results }, null, 2),
  )
  process.exit(failed ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
