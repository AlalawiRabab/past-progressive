import { Wifi, WifiOff, RefreshCw, AlertTriangle } from 'lucide-react'
import { cn } from '../../lib/cn'
import { syncStatusLabel, type SyncStatus } from '../../lib/syncStatus'

export function ConnectionStatus({
  online,
  status,
  label,
  className,
}: {
  /** @deprecated Prefer `status` for accurate Live/Reconnecting states */
  online?: boolean
  status?: SyncStatus
  label?: string
  className?: string
}) {
  const resolved: SyncStatus = status ?? (online ? 'live' : 'offline')
  const live = resolved === 'live'
  const warn = resolved === 'reconnecting' || resolved === 'connecting' || resolved === 'synchronizing'
  const err = resolved === 'error'

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold',
        live && 'bg-[var(--color-success-bg)] text-[#216B45]',
        warn && 'bg-[var(--color-warning-bg)] text-[#7A5B00]',
        err && 'bg-[var(--color-error-bg)] text-[#8B3A3A]',
        !live && !warn && !err && 'bg-[var(--color-warning-bg)] text-[#7A5B00]',
        className,
      )}
      role="status"
      aria-live="polite"
      data-sync-status={resolved}
    >
      {live ? (
        <Wifi className="h-3.5 w-3.5" />
      ) : err ? (
        <AlertTriangle className="h-3.5 w-3.5" />
      ) : warn ? (
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <WifiOff className="h-3.5 w-3.5" />
      )}
      <span>{label ?? syncStatusLabel(resolved)}</span>
    </div>
  )
}
