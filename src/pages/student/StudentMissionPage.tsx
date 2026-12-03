import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { TeamBadge } from '../../components/teams/TeamBadge'
import { SoftClock, SoftKey, SoftTrophy } from '../../components/brand/SoftIllustrations'
import { DEFAULT_SCHOOL_META } from '../../lib/lesson'
import { TEAM_THEMES } from '../../lib/teams'
import { useSessionStore } from '../../store/sessionStore'
import { MissionBell } from '../../components/missions/MissionBell'
import { TeamSignalsBar } from '../../components/missions/TeamSignalsBar'
import { useSessionRealtime } from '../../hooks/useSessionRealtime'
import { useTimersRealtime } from '../../hooks/useTimersRealtime'
import { TimeMachine } from '../../components/lesson/TimeMachine'
import { GrammarCode } from '../../components/lesson/GrammarCode'
import { GrammarTransformer } from '../../components/lesson/GrammarTransformer'
import { LearningObjectives } from '../../components/lesson/LearningObjectives'
import { CrackTheCase } from '../../components/lesson/CrackTheCase'
import { tryGetSupabase } from '../../lib/supabase'
import { formatTimer } from '../../services/timers'

export function StudentMissionPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const participant = useSessionStore((s) => s.participant)
  useSessionRealtime(session?.id)
  const { timers } = useTimersRealtime(session?.id)
  const [answer, setAnswer] = useState('')
  const [submitStatus, setSubmitStatus] = useState<string | null>(null)

  if (!session || !participant?.teamKey) {
    return (
      <AppShell title="Mission Room">
        <Card>
          <CardContent className="space-y-3 pt-5">
            <p>Join a session first.</p>
            <Button onClick={() => navigate('/student/join')}>Join</Button>
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  const team = TEAM_THEMES[participant.teamKey]
  const teamTimer = timers.find((t) => t.scope === 'team' && t.team_key === participant.teamKey)

  async function submitTeamAnswer() {
    if (!answer.trim() || !session || !participant?.teamKey) return
    setSubmitStatus(null)
    try {
      const supabase = tryGetSupabase()
      if (!supabase) throw new Error('Supabase is not configured.')
      const { data: teamRow, error: teamError } = await supabase
        .from('teams')
        .select('id')
        .eq('session_id', session.id)
        .eq('team_key', participant.teamKey)
        .maybeSingle()
      if (teamError) throw teamError
      if (!teamRow) throw new Error('Team not found')
      const { error } = await supabase.from('team_submissions').insert({
        session_id: session.id,
        team_id: teamRow.id,
        team_key: participant.teamKey,
        stage_id: session.currentStage,
        activity_key: 'main',
        content: { text: answer.trim() },
        status: 'submitted',
        is_shared_public: false,
        created_by: participant.id,
      })
      if (error) throw error
      setSubmitStatus('Answer submitted for teacher mirror/review.')
      setAnswer('')
    } catch (err) {
      setSubmitStatus(err instanceof Error ? err.message : 'Submit failed')
    }
  }

  return (
    <AppShell
      title={team.name}
      subtitle={`${session.title} · ${session.currentStage.replaceAll('_', ' ')}`}
      actions={<TeamBadge teamKey={participant.teamKey} compact />}
    >
      <div
        className="mb-6 rounded-[32px] border border-white p-6 shadow-[var(--shadow-soft)]"
        style={{ background: team.background }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em]" style={{ color: team.accent }}>
              Mission Room
            </p>
            <h2 className="mt-1 text-3xl font-extrabold text-[var(--color-text-heading)]">
              {team.mission}
            </h2>
            <p className="mt-2 text-[var(--color-text-secondary)]">Skill focus: {team.skill}</p>
            {teamTimer ? (
              <p className="mt-2 text-xl font-extrabold" style={{ color: team.accent }}>
                Timer {formatTimer(teamTimer.remaining)}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            <SoftClock className="h-20 w-20" />
            <SoftKey className="h-16 w-16" />
            <SoftTrophy className="h-16 w-16" />
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => navigate('/student/assessment/pre')}>
          Pre-Assessment
        </Button>
        <Button size="sm" variant="secondary" onClick={() => navigate('/student/assessment/post')}>
          Final Assessment
        </Button>
        <Button size="sm" variant="secondary" onClick={() => navigate('/student/passport')}>
          Learning Passport
        </Button>
        <Button size="sm" variant="secondary" onClick={() => navigate('/student/whiteboard')}>
          Team Whiteboard
        </Button>
      </div>

      <motion.div
        key={session.currentStage}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        {session.currentStage === 'secret_mission' ? (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Secret Mission Briefing</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="whitespace-pre-line text-[var(--color-text-primary)]">
                  {DEFAULT_SCHOOL_META.openingMessage}
                </p>
                <Button onClick={() => navigate('/student/activities/secret_mission')}>
                  Start Your Mission
                </Button>
              </CardContent>
            </Card>
            <LearningObjectives />
          </>
        ) : null}
        {session.currentStage === 'memory_check' ? (
          <Button onClick={() => navigate('/student/assessment/pre')}>Open Memory Check</Button>
        ) : null}
        {session.currentStage === 'time_machine' ? <TimeMachine /> : null}
        {session.currentStage === 'grammar_code' ? <GrammarCode /> : null}
        {session.currentStage === 'grammar_transformer' ? <GrammarTransformer /> : null}
        {session.currentStage === 'crack_the_case' ? <CrackTheCase sessionId={session.id} /> : null}
        {session.currentStage === 'final_assessment' ? (
          <Button onClick={() => navigate('/student/assessment/post')}>Open Final Assessment</Button>
        ) : null}
        {session.currentStage === 'learning_passport' ? (
          <Button onClick={() => navigate('/student/passport')}>Open Passport</Button>
        ) : null}
        {['mission_rooms', 'live_whiteboard'].includes(session.currentStage) ? (
          <Card>
            <CardHeader>
              <CardTitle>Team Mission Workspace</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-[var(--color-text-secondary)]">
                Write your team answer. It appears on the teacher Live Mission Mirror.
              </p>
              <textarea
                className="min-h-28 w-full rounded-[16px] border border-[var(--color-border)] p-3 text-sm"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Example: Sara was reading a book."
              />
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void submitTeamAnswer()}>Submit Answer</Button>
                <Button variant="secondary" onClick={() => navigate('/student/whiteboard')}>
                  Open Whiteboard
                </Button>
              </div>
              {submitStatus ? (
                <p className="text-sm text-[var(--color-text-secondary)]">{submitStatus}</p>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </motion.div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
        <TeamSignalsBar teamKey={participant.teamKey} sessionId={session.id} />
        <MissionBell teamKey={participant.teamKey} sessionId={session.id} />
      </div>
    </AppShell>
  )
}
