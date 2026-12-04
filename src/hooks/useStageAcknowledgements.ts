import { useCallback, useEffect, useRef, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { fetchStageAcknowledgements, type StageAckRow } from '../services/stageAck'

export function useStageAcknowledgements(
  sessionId: string | undefined,
  currentStage?: string,
  stageRevision?: number,
) {
  const [rows, setRows] = useState<StageAckRow[]>([])
  const refreshRef = useRef<() => Promise<void>>(async () => undefined)

  const refresh = useCallback(async () => {
    if (!sessionId) return
    try {
      setRows(await fetchStageAcknowledgements(sessionId))
    } catch {
      /* ignore until teacher has access */
    }
  }, [sessionId])

  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(() => {
    void refresh()
  }, [refresh, currentStage, stageRevision])

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!sessionId || !supabase) return
    const channel = createUniqueChannel(supabase, `acks:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'session_participants',
          filter: `session_id=eq.${sessionId}`,
        },
        () => {
          void refreshRef.current()
        },
      )
      .subscribe()
    const poll = window.setInterval(() => void refreshRef.current(), 3000)
    return () => {
      window.clearInterval(poll)
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId])

  const syncedCount = rows.filter(
    (r) =>
      r.confirmed_stage === currentStage &&
      Number(r.confirmed_stage_revision ?? 0) >= Number(stageRevision ?? 0),
  ).length

  return {
    rows,
    connectedCount: rows.filter((r) => r.is_online).length,
    syncedCount,
    totalStudents: rows.length,
    refresh,
  }
}
