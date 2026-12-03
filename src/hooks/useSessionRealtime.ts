import { useEffect, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { useSessionStore } from '../store/sessionStore'
import type { LessonStageId, SessionStatus } from '../lib/lesson'

export function useSessionRealtime(sessionId?: string) {
  const storeSessionId = useSessionStore((s) => s.session?.id)
  const setSession = useSessionStore((s) => s.setSession)
  const [connected, setConnected] = useState(false)
  const id = sessionId ?? storeSessionId

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!id || !supabase) return

    let active = true

    async function hydrate() {
      const current = useSessionStore.getState().session
      const { data, error } = await supabase!.from('lesson_sessions').select('*').eq('id', id).maybeSingle()
      if (!active || error || !data || !current) return
      setSession({
        ...current,
        id: data.id,
        joinCode: data.join_code,
        title: data.title,
        status: data.status as SessionStatus,
        paceMode: data.pace_mode,
        currentStage: data.current_stage as LessonStageId,
      })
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
          const row = payload.new as Record<string, string> | null
          const current = useSessionStore.getState().session
          if (!row || !current) return
          setSession({
            ...current,
            id: row.id,
            joinCode: row.join_code,
            title: row.title,
            status: row.status as SessionStatus,
            paceMode: row.pace_mode as 'teacher_paced' | 'student_paced',
            currentStage: row.current_stage as LessonStageId,
          })
        },
      )
      .subscribe((status) => {
        if (active) setConnected(status === 'SUBSCRIBED')
      })

    return () => {
      active = false
      void safeRemoveChannel(supabase, channel)
    }
  }, [id, setSession])

  return { connected }
}
