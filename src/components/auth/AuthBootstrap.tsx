import { useEffect } from 'react'
import { tryGetSupabase } from '../../lib/supabase'
import { restoreStudentMembership } from '../../services/studentSession'
import { useSessionStore } from '../../store/sessionStore'

/**
 * Restores teacher or student local session from Supabase Auth + DB membership.
 * Students: never treat zustand alone as SSOT — re-bind to session_participants.
 */
export function AuthBootstrap() {
  const participant = useSessionStore((s) => s.participant)
  const setParticipant = useSessionStore((s) => s.setParticipant)
  const setSession = useSessionStore((s) => s.setSession)

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!supabase) return

    let cancelled = false

    async function hydrateFromAuth() {
      const { data: sessionData } = await supabase!.auth.getSession()
      const user = sessionData.session?.user
      if (!user || cancelled) return

      const { data: profile } = await supabase!
        .from('profiles')
        .select('role, display_name')
        .eq('id', user.id)
        .maybeSingle()

      if (cancelled) return

      if (profile?.role === 'teacher') {
        setParticipant({
          id: user.id,
          displayName: profile.display_name ?? user.email ?? 'Teacher',
          role: 'teacher',
        })
        return
      }

      // Student / observer anonymous users have no teacher profile row.
      if (participant?.role === 'teacher') return

      const restored = await restoreStudentMembership(user.id)
      if (cancelled || !restored) return
      setSession(restored.session)
      setParticipant(restored.participant)
    }

    void hydrateFromAuth()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) return
      void hydrateFromAuth()
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [participant?.role, setParticipant, setSession])

  return null
}
