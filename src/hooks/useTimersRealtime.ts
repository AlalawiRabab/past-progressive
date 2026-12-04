import { useCallback, useEffect, useRef, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import {
  computeRemaining,
  fetchTimers,
  type TeamTimerRow,
} from '../services/timers'

export function useTimersRealtime(sessionId?: string) {
  const [timers, setTimers] = useState<TeamTimerRow[]>([])
  const [now, setNow] = useState(0)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const refreshRef = useRef<() => Promise<void>>(async () => undefined)

  const refresh = useCallback(async () => {
    if (!sessionId) return
    try {
      const rows = await fetchTimers(sessionId)
      setTimers(rows)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Timer sync failed')
    }
  }, [sessionId])

  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!sessionId || !supabase) return

    let active = true
    const channel = createUniqueChannel(supabase, `timers:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'team_timers',
          filter: `session_id=eq.${sessionId}`,
        },
        () => {
          void refreshRef.current()
        },
      )
      .subscribe((status) => {
        if (!active) return
        setConnected(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          void refreshRef.current()
        }
      })

    const onOnline = () => {
      void refreshRef.current()
    }
    window.addEventListener('online', onOnline)

    return () => {
      active = false
      window.removeEventListener('online', onOnline)
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId])

  const withRemaining = timers.map((timer) => ({
    ...timer,
    remaining: computeRemaining(timer, now),
  }))

  return { timers: withRemaining, connected, error, refresh, now }
}
