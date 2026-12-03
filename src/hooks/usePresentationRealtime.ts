import { useEffect, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import {
  fetchPresentationState,
  type PresentationMode,
} from '../services/presentation'

export function usePresentationRealtime(sessionId?: string) {
  const [mode, setMode] = useState<PresentationMode>('lesson')
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!sessionId) return
    void fetchPresentationState(sessionId).then((row) => {
      if (row?.mode) setMode(row.mode as PresentationMode)
    })
  }, [sessionId])

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!sessionId || !supabase) return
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
        (payload) => {
          const row = payload.new as { mode?: PresentationMode } | null
          if (row?.mode) setMode(row.mode)
        },
      )
      .subscribe((status) => {
        if (active) setConnected(status === 'SUBSCRIBED')
      })
    return () => {
      active = false
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId])

  return { mode, setMode, connected }
}
