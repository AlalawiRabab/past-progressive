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

function client() {
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

const results = []

function log(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ' — ' + detail : ''}`)
}

const a = client()
const b = client()

const anonA = await a.auth.signInAnonymously({ options: { data: { role: 'student', display_name: 'A' } } })
const anonB = await b.auth.signInAnonymously({ options: { data: { role: 'student', display_name: 'B' } } })
log('anonymous auth A', !anonA.error, anonA.error?.message)
log('anonymous auth B', !anonB.error, anonB.error?.message)

const { data: byCode, error: rpcErr } = await a.rpc('get_session_by_join_code', { p_code: 'NOCODE' })
log('join rpc available', !rpcErr, rpcErr?.message || `rows=${Array.isArray(byCode) ? byCode.length : 0}`)

const { data: keys, error: keysErr } = await a.from('protected_answer_keys').select('*')
log(
  'answer keys not readable as useful data for student',
  !keysErr && (!keys || keys.length === 0),
  keysErr?.message || `rows=${keys?.length ?? 0}`,
)

const { error: scoreErr } = await a.from('score_transactions').insert({
  session_id: '00000000-0000-0000-0000-000000000000',
  team_key: 'time_detectives',
  delta: 100,
  reason: 'hack',
})
log('student cannot insert scores', Boolean(scoreErr), scoreErr?.message || 'unexpected success')

const { error: evalErr } = await a.from('teacher_evaluations').insert({
  session_id: '00000000-0000-0000-0000-000000000000',
  team_key: 'time_detectives',
  scores: {},
  status: 'approved',
})
log('student cannot insert teacher evaluations', Boolean(evalErr), evalErr?.message || 'unexpected success')

await a.auth.signOut()
await b.auth.signOut()

const failed = results.filter((r) => !r.ok)
console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed`)
if (failed.length) process.exitCode = 1
