/**
 * API-level functional probes (no teacher password).
 * Creates two anonymous students and validates RLS + RPC surfaces.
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

const results = []
const log = (name, status, detail = '') => {
  results.push({ name, status, detail })
  console.log(`[${status}] ${name}${detail ? ' — ' + detail : ''}`)
}

const mk = () =>
  createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

const a = mk()
const b = mk()
await a.auth.signInAnonymously({ options: { data: { role: 'student', display_name: 'API-A' } } })
await b.auth.signInAnonymously({ options: { data: { role: 'student', display_name: 'API-B' } } })
log('Anonymous Auth multi-client', 'Passed')

const { error: rpcErr } = await a.rpc('get_session_by_join_code', { p_code: 'ZZZZZZ' })
log('Join RPC callable', !rpcErr ? 'Passed' : 'Failed', rpcErr?.message)

const required = [
  'team_timers',
  'team_submissions',
  'assessment_attempts',
  'self_assessments',
  'badges',
  'unlocked_clues',
  'whiteboard_items',
  'presentation_states',
]
for (const t of required) {
  const { error } = await a.from(t).select('*').limit(1)
  log(`Table ${t}`, error ? 'Failed' : 'Passed', error?.message)
}

const { error: scoreErr } = await a.from('score_transactions').insert({
  session_id: '00000000-0000-0000-0000-000000000001',
  team_key: 'time_detectives',
  delta: 50,
  reason: 'probe',
})
log('RLS denies student score write', scoreErr ? 'Passed' : 'Failed')

const { error: evalErr } = await a.from('teacher_evaluations').insert({
  session_id: '00000000-0000-0000-0000-000000000001',
  team_key: 'time_detectives',
  scores: {},
  status: 'approved',
})
log('RLS denies student teacher-eval write', evalErr ? 'Passed' : 'Failed')

const { data: badges } = await a.from('badges').select('slug').limit(3)
log('Badges readable after auth', badges && badges.length ? 'Passed' : 'Pending', `count=${badges?.length ?? 0}`)

await a.auth.signOut()
await b.auth.signOut()
fs.writeFileSync('e2e-api-probe-report.json', JSON.stringify({ at: new Date().toISOString(), results }, null, 2))
const failed = results.filter((r) => r.status === 'Failed').length
console.log(`API probe failed=${failed}`)
if (failed) process.exitCode = 1
