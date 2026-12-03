import { TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { cn } from '../../lib/cn'

export function TeamBadge({
  teamKey,
  compact = false,
  className,
}: {
  teamKey: TeamKey
  compact?: boolean
  className?: string
}) {
  const team = TEAM_THEMES[teamKey]
  const Icon = team.icon

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-full border border-white/70 px-3 py-1.5 shadow-sm',
        className,
      )}
      style={{ background: team.background, color: team.accent }}
    >
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/80"
        style={{ color: team.accent }}
      >
        <Icon className="h-4 w-4" />
      </span>
      {!compact ? <span className="text-sm font-bold">{team.name}</span> : null}
    </div>
  )
}
