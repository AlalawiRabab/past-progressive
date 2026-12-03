import { useEffect } from 'react'
import { tryGetSupabase } from '../../lib/supabase'
import { useSessionStore } from '../../store/sessionStore'

/**
 * Restores teacher participant from an existing Supabase Auth session
 * (e.g. page refresh or Playwright storageState) without requiring re-typing.
 */
export function AuthBootstrap() {
  const participant = useSessionStore((s) => s.participant)
  const setParticipant = useSessionStore((s) => s.setParticipant)

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!supabase) return
    if (participant?.role === 'teacher') return

    let cancelled = false

    void (async () => {
      const { data: sessionData } = await supabase.auth.getSession()
      const user = sessionData.session?.user
      if (!user || cancelled) return

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, display_name')
        .eq('id', user.id)
        .maybeSingle()

      if (cancelled || !profile || profile.role !== 'teacher') return

      setParticipant({
        id: user.id,
        displayName: profile.display_name ?? user.email ?? 'Teacher',
        role: 'teacher',
      })
    })()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) return
      void supabase
        .from('profiles')
        .select('role, display_name')
        .eq('id', session.user.id)
        .maybeSingle()
        .then(({ data: profile }) => {
          if (!profile || profile.role !== 'teacher') return
          setParticipant({
            id: session.user.id,
            displayName: profile.display_name ?? session.user.email ?? 'Teacher',
            role: 'teacher',
          })
        })
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [participant?.role, setParticipant])

  return null
}
