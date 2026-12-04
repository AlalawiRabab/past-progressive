export type SyncStatus =
  | 'offline'
  | 'connecting'
  | 'live'
  | 'synchronizing'
  | 'reconnecting'
  | 'error'

export function syncStatusFromRealtime(
  status: string,
  opts?: { hasError?: boolean; synchronizing?: boolean },
): SyncStatus {
  if (opts?.hasError) return 'error'
  if (opts?.synchronizing) return 'synchronizing'
  switch (status) {
    case 'SUBSCRIBED':
      return 'live'
    case 'TIMED_OUT':
    case 'CHANNEL_ERROR':
      return 'reconnecting'
    case 'CLOSED':
      return 'offline'
    default:
      return 'connecting'
  }
}

export function syncStatusLabel(status: SyncStatus): string {
  switch (status) {
    case 'live':
      return 'Live Connected'
    case 'synchronizing':
      return 'Synchronizing'
    case 'reconnecting':
      return 'Reconnecting'
    case 'connecting':
      return 'Connecting'
    case 'error':
      return 'Synchronization Error'
    case 'offline':
    default:
      return 'Offline'
  }
}
