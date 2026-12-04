/**
 * Live verification of APPLY_007 + APPLY_008 (order-independent).
 * Uses anon key only — no service role.
 */
import { createClient } from '@supabase/supabase-js'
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

const url = env.VITE_SUPABASE_URL
const key = env.VITE_SUPABASE_ANON_KEY
const results = []
const log = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ' — ' + detail : ''}`)
}

const mk = () =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

async function join(name, teamIndex, code) {
  const c = mk()
  await c.auth.signInAnonymously({ options: { data: { role: 'student', display_name: name } } })
  const { data: sess, error: sErr } = await c.rpc('get_session_by_join_code', { p_code: code })
  if (sErr) throw sErr
  const session = Array.isArray(sess) ? sess[0] : sess
  if (!session?.id) throw new Error(`No open session for code ${code}`)
  const { data: teams, error: tErr } = await c.rpc('get_teams_by_join_code', { p_code: code })
  if (tErr) throw tErr
  const teamList = Array.isArray(teams) ? teams : []
  const team = teamList[teamIndex]
  if (!team) throw new Error('team missing')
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
  const codeArg = (process.argv[2] || process.env.E2E_JOIN_CODE || '').toUpperCase()

  // --- 008 objects ---
  {
    const c = mk()
    await c.auth.signInAnonymously({ options: { data: { role: 'probe' } } })
    const { error: verErr } = await c.from('lesson_content_versions').select('id').limit(1)
    log(
      '008 lesson_content_versions table',
      !verErr || !/does not exist|PGRST205|schema cache/i.test(verErr.message),
      verErr?.message || 'reachable',
    )
    const { error: mediaErr } = await c.from('lesson_media').select('id').limit(1)
    log(
      '008 lesson_media table',
      !mediaErr || !/does not exist|PGRST205|schema cache/i.test(mediaErr.message),
      mediaErr?.message || 'reachable',
    )
    // Draft insert as anon non-teacher should fail
    const { error: draftDeny } = await c.from('lesson_content_versions').insert({
      owner_id: (await c.auth.getUser()).data.user.id,
      title: 'hack',
      status: 'draft',
    })
    log('008 student cannot create content draft', Boolean(draftDeny), draftDeny?.message)
    await c.auth.signOut()
  }

  // Storage bucket probe
  {
    const c = mk()
    await c.auth.signInAnonymously()
    const { data: buckets, error } = await c.storage.listBuckets()
    // listBuckets may be restricted; try upload path instead
    if (!error && Array.isArray(buckets)) {
      log(
        '008 storage bucket lesson-media listed',
        buckets.some((b) => b.name === 'lesson-media' || b.id === 'lesson-media'),
        buckets.map((b) => b.name).join(','),
      )
    } else {
      const uid = (await c.auth.getUser()).data.user?.id
      const { error: upErr } = await c.storage
        .from('lesson-media')
        .upload(`${uid || 'x'}/probe-${stamp}.txt`, new Blob(['probe']), {
          contentType: 'text/plain',
          upsert: true,
        })
      // Student/non-teacher should be denied; bucket missing is different error
      const msg = upErr?.message || ''
      const bucketMissing = /bucket not found|not found/i.test(msg)
      log(
        '008 lesson-media bucket exists',
        !bucketMissing,
        bucketMissing ? msg : upErr ? `denied as expected: ${msg}` : 'upload unexpectedly allowed',
      )
      log(
        '008 non-teacher cannot write lesson-media',
        Boolean(upErr) && !bucketMissing,
        msg || 'unexpected allow',
      )
    }
    await c.auth.signOut()
  }

  // --- 007 helpers via whiteboard isolation ---
  // Need an open session. Prefer argv code; else create via teacher storage is out of scope.
  let code = codeArg
  if (!code) {
    // Try finding any waiting/active session via student RPC won't list all.
    log('007 suite needs JOIN_CODE', false, 'Pass join code: node scripts/verify-v2-migrations.mjs ABCD12')
  } else {
    const s0 = await join(`V007-T0-${stamp}`, 0, code)
    const s1 = await join(`V007-T1-${stamp}`, 1, code)
    const { data: wid, error: wErr } = await s0.c.rpc('ensure_session_whiteboard', {
      p_session_id: s0.session.id,
    })
    log('007 ensure_session_whiteboard', Boolean(wid) && !wErr, wErr?.message || String(wid))

    // Helper RPCs
    const { data: teamId, error: stErr } = await s0.c.rpc('student_team_id', {
      p_session_id: s0.session.id,
    })
    log('007 student_team_id RPC', !stErr && teamId === s0.team.id, stErr?.message || String(teamId))

    const { data: isMember, error: mErr } = await s0.c.rpc('is_team_member', {
      p_session_id: s0.session.id,
      p_team_id: s0.team.id,
    })
    log('007 is_team_member RPC', !mErr && isMember === true, mErr?.message || String(isMember))

    const secret = `OTHER-TEAM-${stamp}`
    const { error: ins1 } = await s1.c.from('whiteboard_items').insert({
      session_id: s1.session.id,
      whiteboard_id: wid,
      team_id: s1.team.id,
      author_id: s1.part.id,
      item_type: 'sticky',
      content: { text: secret },
      position_x: 11,
      position_y: 11,
      status: 'active',
    })
    log('007 team1 can insert own board', !ins1, ins1?.message)

    const { data: seenBy0, error: selErr } = await s0.c
      .from('whiteboard_items')
      .select('id, content, team_id')
      .eq('session_id', s0.session.id)
      .eq('status', 'active')
    const leaked = (seenBy0 ?? []).some((r) => String(r.content?.text ?? '') === secret)
    log(
      '007 team0 cannot read team1 stickies',
      !selErr && !leaked,
      leaked ? 'LEAK' : `rows=${seenBy0?.length ?? 0}`,
    )

    // Cross-team insert denied
    const { error: crossIns } = await s0.c.from('whiteboard_items').insert({
      session_id: s0.session.id,
      whiteboard_id: wid,
      team_id: s1.team.id,
      author_id: s0.part.id,
      item_type: 'sticky',
      content: { text: `CROSS-${stamp}` },
      position_x: 15,
      position_y: 15,
      status: 'active',
    })
    log('007 cannot insert into other team board', Boolean(crossIns), crossIns?.message)

    // Membership restore: same auth user re-select participant
    const uid = (await s0.c.auth.getUser()).data.user.id
    const { data: restored } = await s0.c
      .from('session_participants')
      .select('id, team_id, display_name')
      .eq('session_id', s0.session.id)
      .eq('user_id', uid)
      .maybeSingle()
    log(
      '007 membership persists for auth user',
      restored?.id === s0.part.id && restored?.team_id === s0.team.id,
      restored?.id,
    )

    // Own sticky save
    const mine = `MINE-${stamp}`
    const { data: mineRow, error: mineErr } = await s0.c
      .from('whiteboard_items')
      .insert({
        session_id: s0.session.id,
        whiteboard_id: wid,
        team_id: s0.team.id,
        author_id: s0.part.id,
        item_type: 'sticky',
        content: { text: mine },
        position_x: 8,
        position_y: 8,
        status: 'active',
      })
      .select('id')
      .single()
    log('007 own sticky persisted', Boolean(mineRow?.id) && !mineErr, mineErr?.message || mineRow?.id)

    // Sections select (policy from 007)
    const { data: sections, error: secErr } = await s0.c
      .from('whiteboard_sections')
      .select('team_id, is_locked')
      .eq('whiteboard_id', wid)
    log(
      '007 whiteboard_sections selectable by participant',
      !secErr,
      secErr?.message || `rows=${sections?.length ?? 0}`,
    )

    // Student cannot lock
    const { error: lockDeny } = await s0.c.from('whiteboard_sections').upsert(
      { whiteboard_id: wid, team_id: s0.team.id, is_locked: true },
      { onConflict: 'whiteboard_id,team_id' },
    )
    log('007 student cannot write section lock', Boolean(lockDeny), lockDeny?.message)

    await s0.c.auth.signOut()
    await s1.c.auth.signOut()
  }

  // Realtime publication probe via channel subscribe (tables exist in publication is server-side;
  // we verify subscribe succeeds for whiteboard_items filter when session known)
  {
    const c = mk()
    await c.auth.signInAnonymously()
    const status = await new Promise((resolve) => {
      const ch = c
        .channel(`verify-rt-${stamp}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'whiteboard_items' },
          () => undefined,
        )
        .subscribe((s) => {
          if (s === 'SUBSCRIBED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') {
            resolve(s)
            void c.removeChannel(ch)
          }
        })
      setTimeout(() => resolve('TIMEOUT'), 8000)
    })
    log('Realtime subscribe whiteboard_items', status === 'SUBSCRIBED', status)
    await c.auth.signOut()
  }

  const passed = results.filter((r) => r.ok).length
  const failed = results.filter((r) => !r.ok).length
  console.log(`\nSummary PASS=${passed} FAIL=${failed}`)
  fs.mkdirSync('test-results', { recursive: true })
  fs.writeFileSync(
    'test-results/verify-v2-migrations.json',
    JSON.stringify({ at: new Date().toISOString(), results }, null, 2),
  )
  process.exit(failed ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
