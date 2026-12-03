import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-cream)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-secondary)]',
        className,
      )}
      {...props}
    />
  )
}
