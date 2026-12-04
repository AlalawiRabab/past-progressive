/**
 * API + storageState latency probe for teacher-led stage sync (no Playwright UI).
 * Measures time from teacher stage write until student-visible session row updates.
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

const URL = env.VITE_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY
const AUTH = '.auth/teacher.json'

function extractAccessToken(storagePath) {
  const raw = JSON.parse(fs.readFileSync(storagePath, 'utf8'))
  const origins = raw.origins || []
  for (const origin of origins) {
    for (const item of origin.localStorage || []) {
      if (!item.name?.includes('auth-token')) continue
      try {
        const parsed = JSON.parse(item.value)
        if (parsed.access_token) return parsed.access_token
      } catch {
        /* ignore */
      }
    }
  }
  throw new Error('No access_token in teacher storageState')
}

async function bump(teacher, sessionId, stage, status = 'active') {
  const { data: current, error: readError } = await teacher
    .from('lesson_sessions')
    .select('settings')
    .eq('id', sessionId)
    .single()
  if (readError) throw readError
  const settings = { ...(current.settings || {}) }
  const live = { ...(settings.live || {}) }
  const stageRevision = Number(live.stageRevision || 0) + 1
  settings.live = {
    ...live,
    stageRevision,
    activityId: stage,
    activityType: stage,
    activityClosed: false,
    updatedAt: new Date().toISOString(),
  }
  const started = Date.now()
  const { data, error } = await teacher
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
  return { row: data, writeMs: Date.now() - started, stageRevision }
}

async function waitForStudentView(student, sessionId, expectStage, expectRev, timeoutMs = 8000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const { data, error } = await student
      .from('lesson_sessions')
      .select('id, status, current_stage, settings, updated_at')
      .eq('id', sessionId)
      .maybeSingle()
    if (error) throw error
    const rev = Number(data?.settings?.live?.stageRevision || 0)
    if (data?.current_stage === expectStage && rev >= expectRev) {
      return { ms: Date.now() - started, row: data, rev }
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error(`Student did not observe ${expectStage} rev>=${expectRev} within ${timeoutMs}ms`)
}

async function main() {
  if (!fs.existsSync(AUTH)) throw new Error('Missing .auth/teacher.json')
  const token = extractAccessToken(AUTH)
  const teacher = createClient(URL, KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: userData, error: userErr } = await teacher.auth.getUser(token)
  if (userErr) throw userErr
  const teacherId = userData.user?.id
  if (!teacherId) throw new Error('Teacher token invalid/expired')

  const student = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  await student.auth.signInAnonymously({
    options: { data: { role: 'student', display_name: 'LatencyProbe' } },
  })

  // Use latest teacher session or create one
  let { data: session } = await teacher
    .from('lesson_sessions')
    .select('*')
    .eq('teacher_id', teacherId)
    .in('status', ['waiting', 'active', 'paused'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!session) {
    const { data: created, error } = await teacher
      .from('lesson_sessions')
      .insert({
        teacher_id: teacherId,
        join_code: `T${Date.now().toString(36).slice(-5).toUpperCase()}`,
        title: 'Latency Probe',
        status: 'waiting',
        pace_mode: 'teacher_paced',
        current_stage: 'secret_mission',
        duration_minutes: 45,
        settings: { live: { stageRevision: 0 } },
      })
      .select('*')
      .single()
    if (error) throw error
    session = created
  }

  console.log('session', session.id, session.join_code, session.status)

  // Student join so RLS allows read
  const { data: teams } = await student.rpc('get_teams_by_join_code', { p_code: session.join_code })
  const team = (Array.isArray(teams) ? teams : [])[0]
  if (team) {
    const uid = (await student.auth.getUser()).data.user.id
    await student.from('session_participants').upsert(
      {
        session_id: session.id,
        team_id: team.id,
        user_id: uid,
        display_name: 'LatencyProbe',
        role: 'student',
        is_online: true,
      },
      { onConflict: 'session_id,user_id' },
    ).catch(async () => {
      await student.from('session_participants').insert({
        session_id: session.id,
        team_id: team.id,
        user_id: uid,
        display_name: 'LatencyProbe',
        role: 'student',
        is_online: true,
      })
    })
  }

  // Realtime subscribe latency
  let realtimeMs = null
  const realtimeSeen = new Promise((resolve) => {
    const channel = student
      .channel(`probe-${session.id}-${Date.now()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lesson_sessions', filter: `id=eq.${session.id}` },
        (payload) => {
          const row = payload.new
          if (row?.current_stage === 'memory_check') {
            realtimeMs = Date.now() - writeStart
            resolve(row)
          }
        },
      )
      .subscribe()
    setTimeout(() => resolve(null), 10000)
    // keep channel referenced
    void channel
  })

  // Start lesson
  const start = await bump(teacher, session.id, 'secret_mission', 'active')
  const startSeen = await waitForStudentView(student, session.id, 'secret_mission', start.stageRevision)
  console.log('PASS | Start Lesson visible to student', `${startSeen.ms}ms (write ${start.writeMs}ms) rev=${start.stageRevision}`)

  const writeStart = Date.now()
  const next = await bump(teacher, session.id, 'memory_check', 'active')
  const nextSeen = await waitForStudentView(student, session.id, 'memory_check', next.stageRevision)
  await realtimeSeen
  console.log('PASS | Next → memory_check visible', `${nextSeen.ms}ms (write ${next.writeMs}ms) rev=${next.stageRevision}`)
  console.log(
    realtimeMs != null
      ? `PASS | Realtime event delivery ${realtimeMs}ms`
      : 'WARN | Realtime event not observed within 10s (poll fallback would cover UI)',
  )

  const mission = await bump(teacher, session.id, 'mission_rooms', 'active')
  const missionSeen = await waitForStudentView(student, session.id, 'mission_rooms', mission.stageRevision)
  console.log('PASS | Mission rooms stage visible', `${missionSeen.ms}ms rev=${mission.stageRevision}`)

  console.log('\nTarget: <1000ms under normal conditions')
  console.log(
    JSON.stringify(
      {
        startMs: startSeen.ms,
        nextMs: nextSeen.ms,
        missionMs: missionSeen.ms,
        realtimeMs,
        joinCode: session.join_code,
      },
      null,
      2,
    ),
  )
}

main().catch((err) => {
  console.error('FAIL', err.message || err)
  process.exit(1)
})
