import type { ReactNode } from 'react'
import { ConnectionStatus } from '../ui/ConnectionStatus'
import { isSupabaseConfigured } from '../../lib/supabase'

export function AppShell({
  children,
  title,
  subtitle,
  actions,
  showConnection = true,
}: {
  children: ReactNode
  title?: string
  subtitle?: string
  actions?: ReactNode
  showConnection?: boolean
}) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8062B9]">
              English Detective Agency
            </p>
            {title ? (
              <h1 className="truncate text-lg font-extrabold text-[var(--color-text-heading)] sm:text-xl">
                {title}
              </h1>
            ) : null}
            {subtitle ? (
              <p className="truncate text-sm text-[var(--color-text-secondary)]">{subtitle}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {showConnection ? (
              <ConnectionStatus
                online={isSupabaseConfigured}
                label={isSupabaseConfigured ? 'Supabase Ready' : 'Setup Required'}
              />
            ) : null}
            {actions}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  )
}
