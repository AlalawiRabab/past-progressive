import type { ReactNode } from 'react'
import { ConnectionStatus } from '../ui/ConnectionStatus'
import { isSupabaseConfigured } from '../../lib/supabase'

export function AppShell({
  children,
  title,
  subtitle,
  actions,
  showConnection = true,
  dense = false,
}: {
  children: ReactNode
  title?: string
  subtitle?: string
  actions?: ReactNode
  showConnection?: boolean
  dense?: boolean
}) {
  return (
    <div className="min-h-dvh w-full max-w-[100vw] overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl min-w-0 items-center justify-between gap-3 px-3 py-3 sm:gap-4 sm:px-6">
          <div className="min-w-0 flex-1 overflow-hidden">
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
          <div className="flex max-w-[48%] shrink-0 flex-wrap items-center justify-end gap-2">
            {showConnection ? (
              <ConnectionStatus
                online={isSupabaseConfigured}
                label={isSupabaseConfigured ? 'Configured' : 'Setup Required'}
              />
            ) : null}
            {actions}
          </div>
        </div>
      </header>
      <main
        className={
          dense
            ? 'mx-auto w-full max-w-7xl min-w-0 overflow-x-clip px-3 py-3 sm:px-6'
            : 'mx-auto w-full max-w-7xl min-w-0 overflow-x-clip px-3 py-6 sm:px-6 sm:py-8'
        }
      >
        {children}
      </main>
    </div>
  )
}
