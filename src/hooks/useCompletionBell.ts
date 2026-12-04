import { useEffect, useRef, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { playTeamSound } from '../lib/audio'
import type { TeamKey } from '../lib/teams'

export interface CompletionAlert {
  id: string
  teamKey: TeamKey
  completedAt: string
}

/**
 * Teacher-side completion bell: listens for new mission_completion_events,
 * dedupes by event id (refresh/reconnect safe), plays sound only when enabled.
 */
export function useCompletionBell(sessionId?: string, soundsEnabled = false) {
  const [latest, setLatest] = useState<CompletionAlert | null>(null)
  const [history, setHistory] = useState<CompletionAlert[]>([])
  const seenIds = useRef(new Set<string>())
  const hydrated = useRef(false)

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!sessionId || !supabase) return

    let active = true
    seenIds.current = new Set()
    hydrated.current = false

    void (async () => {
      const { data } = await supabase
        .from('mission_completion_events')
        .select('id, team_key, completed_at')
        .eq('session_id', sessionId)
        .order('completed_at', { ascending: false })
        .limit(40)
      if (!active) return
      for (const row of data ?? []) {
        seenIds.current.add(row.id as string)
      }
      hydrated.current = true
      setHistory(
        (data ?? []).map((row) => ({
          id: row.id as string,
          teamKey: row.team_key as TeamKey,
          completedAt: row.completed_at as string,
        })),
      )
    })()

    const channel = createUniqueChannel(supabase, `completion-bell:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'mission_completion_events',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          const row = payload.new as {
            id?: string
            team_key?: TeamKey
            completed_at?: string
          } | null
          if (!row?.id || !row.team_key || !row.completed_at) return
          if (seenIds.current.has(row.id)) return
          seenIds.current.add(row.id)
          // Ignore backlog delivered before hydrate completes
          if (!hydrated.current) return

          const alert: CompletionAlert = {
            id: row.id,
            teamKey: row.team_key,
            completedAt: row.completed_at,
          }
          setLatest(alert)
          setHistory((prev) => [alert, ...prev].slice(0, 40))
          if (soundsEnabled) {
            playTeamSound(row.team_key)
          }
        },
      )
      .subscribe()

    return () => {
      active = false
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId, soundsEnabled])

  function dismiss() {
    setLatest(null)
  }

  return { latest, history, dismiss }
}
