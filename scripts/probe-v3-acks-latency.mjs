/**
 * Verify APPLY_009 stage acks + measure teacher→student session stage latency (API).
 * Usage: node scripts/probe-v3-acks-latency.mjs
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

function mk() {
  return createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

async function main() {
  const student = mk()
  await student.auth.signInAnonymously({
    options: { data: { role: 'student', display_name: 'AckProbe' } },
  })
  const { error: colErr } = await student
    .from('session_participants')
    .select('confirmed_stage, confirmed_stage_revision, confirmed_at')
    .limit(1)
  console.log(colErr ? `FAIL | 009 columns — ${colErr.message}` : 'PASS | 009 confirmed_* columns readable')

  const { data: sessions } = await student
    .from('lesson_sessions')
    .select('id, join_code, status, current_stage, settings, updated_at')
    .in('status', ['waiting', 'active', 'paused'])
    .order('updated_at', { ascending: false })
    .limit(1)
  const { error: dErr } = await student.from('team_discussion_messages').select('id').limit(1)
  console.log(
    dErr
      ? /does not exist|PGRST205|Could not find the table/i.test(dErr.message)
        ? 'Blocked | APPLY_010 required for team discussion'
        : `WARN | discussion — ${dErr.message}`
      : 'PASS | team_discussion_messages table reachable',
  )

  const session = sessions?.[0]
  if (!session) {
    console.log('Blocked | No open session to measure latency (create a session as teacher first)')
    return
  }

  const t0 = Date.now()
  const { data: row, error } = await student
    .from('lesson_sessions')
    .select('id, current_stage, settings, updated_at')
    .eq('id', session.id)
    .maybeSingle()
  const readMs = Date.now() - t0
  console.log(
    error
      ? `WARN | student session read — ${error.message}`
      : `PASS | student session read ${readMs}ms stage=${row?.current_stage} rev=${row?.settings?.live?.stageRevision ?? 0}`,
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
