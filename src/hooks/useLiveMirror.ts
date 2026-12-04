import { useCallback, useEffect, useRef, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { syncStatusFromRealtime, type SyncStatus } from '../lib/syncStatus'
import { fetchLiveTeamStates, type TeamLiveState } from '../services/mirror'

export function useLiveMirror(sessionId?: string) {
  const [teams, setTeams] = useState<TeamLiveState[]>([])
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline')
  const [error, setError] = useState<string | null>(null)
  const refreshRef = useRef<(opts?: { quiet?: boolean }) => Promise<void>>(async () => undefined)

  const subscribedRef = useRef(false)

  const refresh = useCallback(async (opts?: { quiet?: boolean }) => {
    if (!sessionId) return
    if (!opts?.quiet) {
      setSyncStatus((prev) =>
        prev === 'live' || subscribedRef.current
          ? 'synchronizing'
          : prev === 'offline'
            ? 'connecting'
            : prev,
      )
    }
    try {
      setTeams(await fetchLiveTeamStates(sessionId))
      setError(null)
      if (subscribedRef.current) setSyncStatus('live')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mirror sync failed')
      setSyncStatus('error')
    }
  }, [sessionId])

  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!sessionId || !supabase) {
      setSyncStatus('offline')
      return
    }

    let active = true
    let debounceTimer: number | undefined
    const onChange = () => {
      window.clearTimeout(debounceTimer)
      debounceTimer = window.setTimeout(() => {
        void refreshRef.current({ quiet: true })
      }, 250)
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
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'whiteboard_sections' },
        onChange,
      )
      .subscribe((status) => {
        if (!active) return
        subscribedRef.current = status === 'SUBSCRIBED'
        setSyncStatus(syncStatusFromRealtime(status))
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          void refreshRef.current({ quiet: status === 'SUBSCRIBED' })
        }
      })

    const onOnline = () => {
      setSyncStatus('reconnecting')
      void refreshRef.current()
    }
    window.addEventListener('online', onOnline)

    return () => {
      active = false
      subscribedRef.current = false
      window.clearTimeout(debounceTimer)
      window.removeEventListener('online', onOnline)
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId])

  return {
    teams,
    connected: syncStatus === 'live',
    syncStatus,
    error,
    refresh,
  }
}
