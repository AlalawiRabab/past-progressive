import { useCallback, useEffect, useRef, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { syncStatusFromRealtime, type SyncStatus } from '../lib/syncStatus'
import type { TeamKey } from '../lib/teams'
import {
  fetchTeamDiscussion,
  sendTeamDiscussionMessage,
  softDeleteTeamMessage,
  type TeamDiscussionMessage,
} from '../services/teamDiscussion'

export function useTeamDiscussion(
  sessionId: string | undefined,
  teamKey?: TeamKey,
  opts?: { teacherView?: boolean },
) {
  const [messages, setMessages] = useState<TeamDiscussionMessage[]>([])
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline')
  const [error, setError] = useState<string | null>(null)
  const subscribedRef = useRef(false)

  const refresh = useCallback(async () => {
    if (!sessionId) return
    try {
      const rows = await fetchTeamDiscussion(
        sessionId,
        opts?.teacherView ? undefined : teamKey,
      )
      setMessages(rows)
      setError(null)
      if (subscribedRef.current) setSyncStatus('live')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discussion sync failed')
    }
  }, [sessionId, teamKey, opts?.teacherView])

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
    const channel = createUniqueChannel(supabase, `discuss:${sessionId}:${teamKey ?? 'all'}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'team_discussion_messages',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          const row = payload.new as TeamDiscussionMessage | null
          if (!row?.id) {
            void refresh()
            return
          }
          if (!opts?.teacherView && teamKey && row.team_key !== teamKey) return
          if (row.is_deleted) {
            setMessages((prev) => prev.filter((m) => m.id !== row.id))
            return
          }
          setMessages((prev) => {
            if (prev.some((m) => m.id === row.id)) {
              return prev.map((m) => (m.id === row.id ? row : m))
            }
            return [...prev, row]
          })
        },
      )
      .subscribe((status) => {
        if (!active) return
        subscribedRef.current = status === 'SUBSCRIBED'
        setSyncStatus(syncStatusFromRealtime(status))
        if (status === 'SUBSCRIBED') void refresh()
      })
    return () => {
      active = false
      subscribedRef.current = false
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId, teamKey, opts?.teacherView, refresh])

  return {
    messages,
    syncStatus,
    error,
    refresh,
    send: sendTeamDiscussionMessage,
    moderateDelete: softDeleteTeamMessage,
  }
}
