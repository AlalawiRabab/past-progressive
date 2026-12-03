import { getSupabase } from '../lib/supabase'
import type { TeamKey } from '../lib/teams'

export interface TeamTimerRow {
  id: string
  session_id: string
  team_key: string
  scope: 'session' | 'team'
  duration_seconds: number
  remaining_seconds: number | null
  status: 'idle' | 'running' | 'paused' | 'finished'
  started_at: string | null
  ends_at: string | null
  updated_at: string
}

export function computeRemaining(timer: TeamTimerRow, nowMs = Date.now()) {
  if (timer.status === 'finished') return 0
  if (timer.status === 'paused' || timer.status === 'idle') {
    return timer.remaining_seconds ?? timer.duration_seconds
  }
  if (!timer.ends_at) return timer.remaining_seconds ?? timer.duration_seconds
  return Math.max(0, Math.ceil((new Date(timer.ends_at).getTime() - nowMs) / 1000))
}

export async function fetchTimers(sessionId: string) {
  const supabase = getSupabase()
  const { data, error } = await supabase.from('team_timers').select('*').eq('session_id', sessionId)
  if (error) throw error
  return (data ?? []) as TeamTimerRow[]
}

export async function upsertSessionTimer(sessionId: string, durationSeconds: number) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('team_timers')
    .upsert(
      {
        session_id: sessionId,
        team_key: '__session__',
        scope: 'session',
        duration_seconds: durationSeconds,
        remaining_seconds: durationSeconds,
        status: 'idle',
        started_at: null,
        ends_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'session_id,team_key,scope' },
    )
    .select('*')
    .single()
  if (error) throw error
  return data as TeamTimerRow
}

export async function upsertTeamTimer(
  sessionId: string,
  teamKey: TeamKey,
  durationSeconds: number,
) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('team_timers')
    .upsert(
      {
        session_id: sessionId,
        team_key: teamKey,
        scope: 'team',
        duration_seconds: durationSeconds,
        remaining_seconds: durationSeconds,
        status: 'idle',
        started_at: null,
        ends_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'session_id,team_key,scope' },
    )
    .select('*')
    .single()
  if (error) throw error
  return data as TeamTimerRow
}

export async function startTimer(timerId: string, remainingSeconds: number) {
  const supabase = getSupabase()
  const now = new Date()
  const ends = new Date(now.getTime() + remainingSeconds * 1000)
  const { data, error } = await supabase
    .from('team_timers')
    .update({
      status: 'running',
      started_at: now.toISOString(),
      ends_at: ends.toISOString(),
      remaining_seconds: remainingSeconds,
      updated_at: now.toISOString(),
    })
    .eq('id', timerId)
    .select('*')
    .single()
  if (error) throw error
  return data as TeamTimerRow
}

export async function pauseTimer(timer: TeamTimerRow) {
  const remaining = computeRemaining(timer)
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('team_timers')
    .update({
      status: 'paused',
      remaining_seconds: remaining,
      ends_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', timer.id)
    .select('*')
    .single()
  if (error) throw error
  return data as TeamTimerRow
}

export async function addTimerSeconds(timer: TeamTimerRow, extraSeconds: number) {
  const remaining = computeRemaining(timer) + extraSeconds
  const supabase = getSupabase()
  if (timer.status === 'running') {
    const ends = new Date(Date.now() + remaining * 1000)
    const { data, error } = await supabase
      .from('team_timers')
      .update({
        remaining_seconds: remaining,
        ends_at: ends.toISOString(),
        duration_seconds: Math.max(timer.duration_seconds, remaining),
        updated_at: new Date().toISOString(),
      })
      .eq('id', timer.id)
      .select('*')
      .single()
    if (error) throw error
    return data as TeamTimerRow
  }
  const { data, error } = await supabase
    .from('team_timers')
    .update({
      remaining_seconds: remaining,
      duration_seconds: Math.max(timer.duration_seconds, remaining),
      updated_at: new Date().toISOString(),
    })
    .eq('id', timer.id)
    .select('*')
    .single()
  if (error) throw error
  return data as TeamTimerRow
}

export async function stopTeamTimer(sessionId: string, teamKey: TeamKey) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('team_timers')
    .update({
      status: 'finished',
      remaining_seconds: 0,
      ends_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('session_id', sessionId)
    .eq('team_key', teamKey)
    .eq('scope', 'team')
    .select('*')
  if (error) throw error
  return (data ?? []) as TeamTimerRow[]
}

export function formatTimer(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
