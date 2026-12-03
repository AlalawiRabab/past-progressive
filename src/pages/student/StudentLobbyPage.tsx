import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AppShell } from '../../components/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { DetectiveMascot } from '../../components/brand/SoftIllustrations'
import { TeamBadge } from '../../components/teams/TeamBadge'
import { useSessionStore } from '../../store/sessionStore'
import { Button } from '../../components/ui/Button'
import { useSessionRealtime } from '../../hooks/useSessionRealtime'
import { ConnectionStatus } from '../../components/ui/ConnectionStatus'

export function StudentLobbyPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const participant = useSessionStore((s) => s.participant)
  const { connected } = useSessionRealtime(session?.id)

  useEffect(() => {
    if (!session || !participant || participant.role !== 'student') {
      navigate('/student/join')
    }
  }, [session, participant, navigate])

  useEffect(() => {
    if (session?.status === 'active' && session.currentStage !== 'secret_mission') {
      navigate('/student/mission')
    }
  }, [session?.status, session?.currentStage, navigate])

  if (!session || !participant?.teamKey) return null

  return (
    <AppShell
      title="Waiting Lobby"
      subtitle={session.title}
      actions={<ConnectionStatus online={connected} label={connected ? 'Synced' : 'Connecting'} />}
    >
      <div className="mx-auto grid max-w-3xl gap-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[32px] border border-[var(--color-border)] bg-white/85 p-6 shadow-[var(--shadow-soft)]"
        >
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            <DetectiveMascot className="h-32 w-32" />
            <div className="space-y-2">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#8062B9]">
                Secret Mission Incoming
              </p>
              <h2 className="text-3xl font-extrabold text-[var(--color-text-heading)]">
                Hello, {participant.displayName}!
              </h2>
              <p className="text-[var(--color-text-secondary)]">
                Please wait for your teacher to start the lesson. Stay on this page — the stage
                will update automatically.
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
              <p className="text-[var(--color-text-muted)]">Current Stage</p>
              <p className="font-bold capitalize text-[var(--color-text-heading)]">
                {session.currentStage.replaceAll('_', ' ')}
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button onClick={() => navigate('/student/mission')}>Open Mission Area</Button>
          <Button variant="secondary" onClick={() => navigate('/')}>
            Leave
          </Button>
        </div>
      </div>
    </AppShell>
  )
}
