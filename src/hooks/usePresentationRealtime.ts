import { useEffect, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { syncStatusFromRealtime, type SyncStatus } from '../lib/syncStatus'
import {
  fetchPresentationState,
  type PresentationMode,
} from '../services/presentation'
import type { TeamKey } from '../lib/teams'

export function usePresentationRealtime(sessionId?: string) {
  const [mode, setMode] = useState<PresentationMode>('lesson')
  const [focusTeam, setFocusTeam] = useState<TeamKey | null>(null)
  const [payload, setPayload] = useState<Record<string, unknown>>({})
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline')

  useEffect(() => {
    if (!sessionId) return
    void fetchPresentationState(sessionId).then((row) => {
      if (row?.mode) setMode(row.mode as PresentationMode)
      const nextPayload = (row?.payload ?? {}) as Record<string, unknown>
      setPayload(nextPayload)
      if (typeof nextPayload.focusTeam === 'string') {
        setFocusTeam(nextPayload.focusTeam as TeamKey)
      }
    })
  }, [sessionId])

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!sessionId || !supabase) {
      setSyncStatus('offline')
      return
    }
    let active = true
    const channel = createUniqueChannel(supabase, `presentation:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'presentation_states',
          filter: `session_id=eq.${sessionId}`,
        },
        (payloadEvent) => {
          const row = payloadEvent.new as {
            mode?: PresentationMode
            payload?: Record<string, unknown>
          } | null
          if (row?.mode) setMode(row.mode)
          if (row?.payload) {
            setPayload(row.payload)
            if (typeof row.payload.focusTeam === 'string') {
              setFocusTeam(row.payload.focusTeam as TeamKey)
            }
          }
        },
      )
      .subscribe((status) => {
        if (!active) return
        setSyncStatus(syncStatusFromRealtime(status))
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          void fetchPresentationState(sessionId).then((row) => {
            if (row?.mode) setMode(row.mode as PresentationMode)
            const nextPayload = (row?.payload ?? {}) as Record<string, unknown>
            setPayload(nextPayload)
            if (typeof nextPayload.focusTeam === 'string') {
              setFocusTeam(nextPayload.focusTeam as TeamKey)
            }
          })
        }
      })
    return () => {
      active = false
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId])

  return {
    mode,
    setMode,
    focusTeam,
    payload,
    connected: syncStatus === 'live',
    syncStatus,
  }
}
