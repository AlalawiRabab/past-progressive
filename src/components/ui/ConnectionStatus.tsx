import { Wifi, WifiOff } from 'lucide-react'
import { cn } from '../../lib/cn'

export function ConnectionStatus({
  online,
  label,
  className,
}: {
  online: boolean
  label?: string
  className?: string
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold',
        online
          ? 'bg-[var(--color-success-bg)] text-[#216B45]'
          : 'bg-[var(--color-warning-bg)] text-[#7A5B00]',
        className,
      )}
      role="status"
      aria-live="polite"
    >
      {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
      <span>{label ?? (online ? 'Live' : 'Offline')}</span>
    </div>
  )
}
