import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AppShell } from '../../components/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { DetectiveMascot } from '../../components/brand/SoftIllustrations'
import { TeamBadge } from '../../components/teams/TeamBadge'
import { useSessionStore } from '../../store/sessionStore'
import { useSessionRealtime } from '../../hooks/useSessionRealtime'
import { ConnectionStatus } from '../../components/ui/ConnectionStatus'
import { stageTitle } from '../../lib/liveLesson'

export function StudentLobbyPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const participant = useSessionStore((s) => s.participant)
  const { syncStatus } = useSessionRealtime(session?.id)

  useEffect(() => {
    if (!session || !participant || participant.role !== 'student') {
      navigate('/student/join')
    }
  }, [session, participant, navigate])

  // Teacher-led: any active/paused lesson leaves the waiting lobby automatically.
  useEffect(() => {
    if (!session) return
    if (session.status === 'active' || session.status === 'paused') {
      navigate('/student/live', { replace: true })
    }
  }, [session?.status, session?.currentStage, session?.stageRevision, navigate, session])

  if (!session || !participant?.teamKey) return null

  return (
    <AppShell
      title="Waiting Lobby"
      subtitle={session.title}
      actions={<ConnectionStatus status={syncStatus} />}
    >
      <div className="mx-auto grid w-full max-w-3xl gap-6 overflow-x-clip">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[32px] border border-[var(--color-border)] bg-white/85 p-6 shadow-[var(--shadow-soft)]"
          data-testid="student-waiting-screen"
        >
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            <DetectiveMascot className="h-28 w-28 shrink-0" />
            <div className="min-w-0 space-y-2">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#8062B9]">
                Waiting for Teacher
              </p>
              <h2 className="break-words text-3xl font-extrabold text-[var(--color-text-heading)]">
                Hello, {participant.displayName}!
              </h2>
              <p className="text-[var(--color-text-secondary)]">
                Stay here. When your teacher presses Start Lesson, this screen will change
                automatically — you do not need to tap Start.
              </p>
              <TeamBadge teamKey={participant.teamKey} />
            </div>
          </div>
        </motion.div>

        <Card>
          <CardHeader>
            <CardTitle>Session Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-[16px] bg-[var(--color-cream)] p-3">
              <p className="text-[var(--color-text-muted)]">Join Code</p>
              <p className="text-xl font-extrabold tracking-[0.18em] text-[#8062B9]">
                {session.joinCode}
              </p>
            </div>
            <div className="rounded-[16px] bg-[var(--color-cream)] p-3">
              <p className="text-[var(--color-text-muted)]">Prepared Stage</p>
              <p className="font-bold capitalize text-[var(--color-text-heading)]">
                {stageTitle(session.currentStage)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
