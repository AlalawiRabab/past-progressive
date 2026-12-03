import { useCallback, useEffect, useRef, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { fetchLiveTeamStates, type TeamLiveState } from '../services/mirror'

export function useLiveMirror(sessionId?: string) {
  const [teams, setTeams] = useState<TeamLiveState[]>([])
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const refreshRef = useRef<() => Promise<void>>(async () => undefined)

  const refresh = useCallback(async () => {
    if (!sessionId) return
    try {
      setTeams(await fetchLiveTeamStates(sessionId))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mirror sync failed')
    }
  }, [sessionId])

  refreshRef.current = refresh

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!sessionId || !supabase) return

    let active = true
    const onChange = () => {
      void refreshRef.current()
    }

    const channel = createUniqueChannel(supabase, `mirror:${sessionId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams', filter: `session_id=eq.${sessionId}` }, onChange)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'session_participants', filter: `session_id=eq.${sessionId}` },
        onChange,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_submissions', filter: `session_id=eq.${sessionId}` },
        onChange,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_signals', filter: `session_id=eq.${sessionId}` },
        onChange,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mission_completion_events',
          filter: `session_id=eq.${sessionId}`,
        },
        onChange,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'whiteboard_items', filter: `session_id=eq.${sessionId}` },
        onChange,
      )
      .subscribe((status) => {
        if (active) setConnected(status === 'SUBSCRIBED')
      })

    return () => {
      active = false
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId])

  return { teams, connected, error, refresh }
}
