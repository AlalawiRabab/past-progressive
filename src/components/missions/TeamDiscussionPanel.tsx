import { useMemo, useState } from 'react'
import { Button } from '../ui/Button'
import { ConnectionStatus } from '../ui/ConnectionStatus'
import { useTeamDiscussion } from '../../hooks/useTeamDiscussion'
import type { TeamKey } from '../../lib/teams'
import { TEAM_THEMES } from '../../lib/teams'

export function TeamDiscussionPanel({
  sessionId,
  teamKey,
  teamId,
  teamIdsByKey,
  displayName,
  senderRole,
  teacherView = false,
}: {
  sessionId: string
  teamKey: TeamKey
  teamId?: string
  teamIdsByKey?: Partial<Record<TeamKey, string>>
  displayName: string
  senderRole: 'student' | 'teacher'
  teacherView?: boolean
}) {
  const { messages, syncStatus, error, send, moderateDelete } = useTeamDiscussion(
    sessionId,
    teacherView ? undefined : teamKey,
    { teacherView },
  )
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState<TeamKey | 'all'>(teacherView ? 'all' : teamKey)

  const visible = useMemo(() => {
    if (!teacherView || filter === 'all') {
      return teacherView
        ? messages.filter((m) => (filter === 'all' ? true : m.team_key === filter))
        : messages.filter((m) => m.team_key === teamKey)
    }
    return messages.filter((m) => m.team_key === filter)
  }, [messages, teacherView, filter, teamKey])

  const activeTeamKey = teacherView && filter !== 'all' ? filter : teamKey
  const activeTeamId =
    (teacherView && filter !== 'all' ? teamIdsByKey?.[filter] : undefined) || teamId

  async function onSend() {
    if (!text.trim() || !activeTeamId) return
    setBusy(true)
    try {
      await send({
        sessionId,
        teamId: activeTeamId,
        teamKey: activeTeamKey,
        senderRole,
        displayName,
        message: text,
      })
      setText('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-[20px] border border-[var(--color-border)] bg-white p-3" data-testid="team-discussion">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#8062B9]">
          Team Discussion
        </p>
        <ConnectionStatus status={syncStatus} />
      </div>
      <p className="mb-2 text-[11px] text-[var(--color-text-muted)]">
        Educational chat inside the platform (teacher can monitor). Not Microsoft Teams audio.
      </p>
      {error ? (
        <p className="mb-2 text-xs text-[#8B3A3A]">
          {error === 'APPLY_010_REQUIRED'
            ? 'Run supabase/APPLY_010_ONLY.sql to enable team discussion.'
            : error}
        </p>
      ) : null}
      {teacherView ? (
        <div className="mb-2 flex flex-wrap gap-1">
          <Button size="sm" variant={filter === 'all' ? 'primary' : 'ghost'} onClick={() => setFilter('all')}>
            All teams
          </Button>
          {(Object.keys(TEAM_THEMES) as TeamKey[]).map((key) => (
            <Button
              key={key}
              size="sm"
              variant={filter === key ? 'primary' : 'ghost'}
              onClick={() => setFilter(key)}
            >
              {TEAM_THEMES[key].name}
            </Button>
          ))}
        </div>
      ) : null}
      <div className="mb-2 max-h-48 space-y-2 overflow-y-auto rounded-[14px] bg-[var(--color-cream)] p-2">
        {visible.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">No messages yet.</p>
        ) : (
          visible.map((m) => (
            <div key={m.id} className="rounded-[12px] bg-white px-2 py-1.5 text-xs">
              <p className="font-bold text-[var(--color-text-heading)]">
                {m.display_name}
                <span className="ml-1 font-medium text-[var(--color-text-muted)]">
                  · {m.sender_role}
                  {teacherView ? ` · ${m.team_key}` : ''}
                </span>
              </p>
              <p className="break-words text-[var(--color-text-primary)]">{m.message}</p>
              {teacherView ? (
                <button
                  type="button"
                  className="mt-1 text-[10px] font-semibold text-[#8B3A3A]"
                  onClick={() => void moderateDelete(m.id)}
                >
                  Delete
                </button>
              ) : null}
            </div>
          ))
        )}
      </div>
      <div className="flex gap-2">
        <input
          className="min-w-0 flex-1 rounded-[12px] border border-[var(--color-border)] px-3 py-2 text-sm"
          value={text}
          disabled={busy || Boolean(error) || (teacherView && filter === 'all') || !activeTeamId}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            teacherView && filter === 'all'
              ? 'Pick a team to reply…'
              : 'Write a short team message…'
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter') void onSend()
          }}
        />
        <Button
          size="sm"
          disabled={busy || !text.trim() || !activeTeamId || (teacherView && filter === 'all')}
          onClick={() => void onSend()}
        >
          Send
        </Button>
      </div>
    </div>
  )
}
