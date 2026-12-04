import { PRE_POST_QUESTIONS } from '../../lib/assessmentBank'
import { DEFAULT_SCHOOL_META } from '../../lib/lesson'
import { activityTypeForStage, stageTitle } from '../../lib/liveLesson'
import { TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { QuestionRenderer } from '../assessment/QuestionRenderer'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import type { StageAckRow } from '../../services/stageAck'

/**
 * Read-only preview of what students should see for the current shared stage.
 * Uses the same question/activity content components — not a phone screen capture.
 */
export function StudentLivePreview({
  stage,
  stageRevision,
  questionIndex = 0,
  focusAck,
  teamKey,
}: {
  stage?: string
  stageRevision?: number
  questionIndex?: number
  focusAck?: StageAckRow | null
  teamKey?: TeamKey
}) {
  const activity = activityTypeForStage(stage)
  const confirmedBehind =
    focusAck &&
    (focusAck.confirmed_stage !== stage ||
      Number(focusAck.confirmed_stage_revision ?? -1) < Number(stageRevision ?? 0))

  return (
    <Card data-testid="student-live-preview">
      <CardHeader>
        <CardTitle>Student Live Preview</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8062B9]">
          Shared stage · rev {stageRevision ?? 0}
        </p>
        <h3 className="text-xl font-extrabold text-[var(--color-text-heading)]">
          {stageTitle(stage)}
        </h3>
        {focusAck ? (
          <p className="text-sm text-[var(--color-text-secondary)]">
            Focus: <strong>{focusAck.display_name}</strong>
            {confirmedBehind
              ? ` · device still on ${focusAck.confirmed_stage ?? 'previous'} (waiting for sync)`
              : ' · confirmed current stage'}
          </p>
        ) : null}

        {activity === 'story' || activity === 'welcome' ? (
          <p className="whitespace-pre-line break-words text-sm text-[var(--color-text-primary)]">
            {DEFAULT_SCHOOL_META.openingMessage}
          </p>
        ) : null}

        {activity === 'pre_assessment' || activity === 'post_assessment' ? (
          <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-cream)] p-3">
            <QuestionRenderer
              question={PRE_POST_QUESTIONS[Math.min(questionIndex, PRE_POST_QUESTIONS.length - 1)]}
              index={Math.min(questionIndex, PRE_POST_QUESTIONS.length - 1)}
              total={PRE_POST_QUESTIONS.length}
              readOnly
            />
          </div>
        ) : null}

        {activity === 'team_mission' || activity === 'team_whiteboard' ? (
          <div className="rounded-[16px] bg-[var(--color-cream)] p-3 text-sm">
            {teamKey ? (
              <>
                <p className="font-extrabold" style={{ color: TEAM_THEMES[teamKey].accent }}>
                  {TEAM_THEMES[teamKey].mission}
                </p>
                <p className="mt-1 text-[var(--color-text-secondary)]">
                  Skill: {TEAM_THEMES[teamKey].skill}
                </p>
                <p className="mt-2">Team whiteboard + help + mission completed (own team only).</p>
              </>
            ) : (
              <p>Each student sees their own team mission and whiteboard.</p>
            )}
          </div>
        ) : null}

        {activity === 'grammar' ? (
          <p className="text-sm text-[var(--color-text-secondary)]">
            Grammar discovery activity for stage <strong>{stageTitle(stage)}</strong>.
          </p>
        ) : null}

        {activity === 'celebration' ? (
          <p className="text-sm font-semibold">Celebration / awards screen.</p>
        ) : null}

        <p className="text-[10px] text-[var(--color-text-muted)]">
          Preview is read-only. It never submits answers as a student.
        </p>
      </CardContent>
    </Card>
  )
}
