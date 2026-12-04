import { useCallback, useEffect, useRef, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { syncStatusFromRealtime, type SyncStatus } from '../lib/syncStatus'
import {
  fetchLiveAssessmentBoard,
  type LiveStudentAssessmentRow,
} from '../services/assessments'

export function useLiveAssessment(sessionId: string | undefined, assessmentType: 'pre' | 'post') {
  const [rows, setRows] = useState<LiveStudentAssessmentRow[]>([])
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline')
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null)
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null)
  const subscribedRef = useRef(false)
  const refreshRef = useRef<(opts?: { quiet?: boolean; t0?: number }) => Promise<void>>(
    async () => undefined,
  )

  const refresh = useCallback(
    async (opts?: { quiet?: boolean; t0?: number }) => {
      if (!sessionId) return
      if (!opts?.quiet) {
        setSyncStatus((prev) =>
          prev === 'live' || subscribedRef.current ? 'synchronizing' : 'connecting',
        )
      }
      const started = opts?.t0 ?? Date.now()
      const next = await fetchLiveAssessmentBoard(sessionId, assessmentType)
      setRows(next)
      setLastSyncAt(new Date().toISOString())
      setLastLatencyMs(Date.now() - started)
      if (subscribedRef.current) setSyncStatus('live')
    },
    [sessionId, assessmentType],
  )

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
    const onChange = () => {
      void refreshRef.current({ quiet: true, t0: Date.now() })
    }

    const channel = createUniqueChannel(supabase, `assessment:${sessionId}:${assessmentType}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'assessment_attempts',
          filter: `session_id=eq.${sessionId}`,
        },
        onChange,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'assessment_answers' },
        onChange,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'session_participants',
          filter: `session_id=eq.${sessionId}`,
        },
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

    const poll = window.setInterval(() => {
      void refreshRef.current({ quiet: true })
    }, 2000)

    return () => {
      active = false
      subscribedRef.current = false
      window.clearInterval(poll)
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId, assessmentType])

  return { rows, syncStatus, lastSyncAt, lastLatencyMs, refresh }
}
