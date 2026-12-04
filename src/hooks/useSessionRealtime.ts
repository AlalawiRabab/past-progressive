import { useEffect, useRef, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { syncStatusFromRealtime, type SyncStatus } from '../lib/syncStatus'
import { mapSessionRowToLocal, type LessonSessionRow } from '../services/sessions'
import { useSessionStore } from '../store/sessionStore'

/**
 * Teacher-led lesson sync: hydrate + realtime + light poll fallback.
 * Poll is a safety net for missed events (2.5s), not the primary path.
 */
export function useSessionRealtime(sessionId?: string) {
  const storeSessionId = useSessionStore((s) => s.session?.id)
  const setSession = useSessionStore((s) => s.setSession)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline')
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null)
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null)
  const id = sessionId ?? storeSessionId
  const appliedRevision = useRef(0)

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!id || !supabase) {
      setSyncStatus('offline')
      return
    }

    let active = true

    function applyRow(row: LessonSessionRow, source: 'hydrate' | 'realtime' | 'poll') {
      const current = useSessionStore.getState().session
      if (!current || current.id !== row.id) return
      const mapped = mapSessionRowToLocal(row)
      const rev = mapped.stageRevision ?? 0
      // Ignore stale poll/realtime that would rewind a newer local revision.
      if (source !== 'hydrate' && rev < appliedRevision.current && mapped.currentStage === current.currentStage) {
        return
      }
      appliedRevision.current = Math.max(appliedRevision.current, rev)
      setSession({ ...current, ...mapped })
      setLastSyncAt(new Date().toISOString())
      if (row.updated_at) {
        const lag = Date.now() - new Date(row.updated_at).getTime()
        if (lag >= 0 && lag < 60_000) setLastLatencyMs(lag)
      }
    }

    async function hydrate() {
      setSyncStatus((s) => (s === 'live' ? 'synchronizing' : 'connecting'))
      const { data, error } = await supabase!
        .from('lesson_sessions')
        .select('*')
        .eq('id', id)
        .maybeSingle()
      if (!active || error || !data) {
        if (error) setSyncStatus('error')
        return
      }
      applyRow(data as LessonSessionRow, 'hydrate')
    }

    void hydrate()

    const channel = createUniqueChannel(supabase, `session:${id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'lesson_sessions',
          filter: `id=eq.${id}`,
        },
        (payload) => {
          const row = payload.new as LessonSessionRow | null
          if (!row?.id) return
          applyRow(row, 'realtime')
        },
      )
      .subscribe((status) => {
        if (!active) return
        setSyncStatus(syncStatusFromRealtime(status))
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          void hydrate()
        }
      })

    const poll = window.setInterval(() => {
      void (async () => {
        const { data } = await supabase!
          .from('lesson_sessions')
          .select('id, join_code, title, status, pace_mode, current_stage, settings, updated_at')
          .eq('id', id)
          .maybeSingle()
        if (!active || !data) return
        applyRow(data as LessonSessionRow, 'poll')
      })()
    }, 2500)

    const onOnline = () => {
      setSyncStatus('reconnecting')
      void hydrate()
    }
    window.addEventListener('online', onOnline)

    return () => {
      active = false
      window.clearInterval(poll)
      window.removeEventListener('online', onOnline)
      void safeRemoveChannel(supabase, channel)
    }
  }, [id, setSession])

  return {
    connected: syncStatus === 'live',
    syncStatus,
    lastSyncAt,
    lastLatencyMs,
    refresh: async () => {
      const supabase = tryGetSupabase()
      if (!id || !supabase) return
      const { data } = await supabase.from('lesson_sessions').select('*').eq('id', id).maybeSingle()
      if (!data) return
      const current = useSessionStore.getState().session
      if (!current) return
      const mapped = mapSessionRowToLocal(data as LessonSessionRow)
      appliedRevision.current = Math.max(appliedRevision.current, mapped.stageRevision ?? 0)
      setSession({ ...current, ...mapped })
      setLastSyncAt(new Date().toISOString())
    },
  }
}
