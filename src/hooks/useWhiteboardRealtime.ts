import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
import { syncStatusFromRealtime, type SyncStatus } from '../lib/syncStatus'
import type { TeamKey } from '../lib/teams'
import {
  addStickyCard,
  ensureWhiteboard,
  fetchSectionLocks,
  fetchWhiteboardItems,
  loadTeamsMap,
  setSectionLock,
  type WhiteboardItemRow,
  deleteStickyCard,
} from '../services/whiteboard'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'pending' | 'failed' | 'locked'

export function useWhiteboardRealtime(
  sessionId?: string,
  options?: { teamKey?: TeamKey | null; teacherView?: boolean },
) {
  const [items, setItems] = useState<WhiteboardItemRow[]>([])
  const [whiteboardId, setWhiteboardId] = useState<string | null>(null)
  const [teams, setTeams] = useState<Record<string, { id: string; name: string }>>({})
  const [locks, setLocks] = useState<Partial<Record<TeamKey, boolean>>>({})
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const refreshRef = useRef<() => Promise<void>>(async () => undefined)

  const teamFilterId = useMemo(() => {
    if (options?.teacherView || !options?.teamKey) return undefined
    return teams[options.teamKey]?.id
  }, [options?.teacherView, options?.teamKey, teams])

  const teamIdToKey = useMemo(() => {
    const map = new Map<string, TeamKey>()
    for (const [key, value] of Object.entries(teams)) {
      map.set(value.id, key as TeamKey)
    }
    return map
  }, [teams])

  const subscribedRef = useRef(false)

  const refresh = useCallback(async () => {
    if (!sessionId) return
    setLoading(true)
    setSyncStatus((prev) =>
      prev === 'live' || subscribedRef.current ? 'synchronizing' : 'connecting',
    )
    setError(null)
    try {
      const id = await ensureWhiteboard(sessionId)
      setWhiteboardId(id)
      const teamMap = await loadTeamsMap(sessionId)
      setTeams(teamMap)
      const scopedTeamId =
        options?.teacherView || !options?.teamKey ? undefined : teamMap[options.teamKey]?.id
      const [rows, sectionLocks] = await Promise.all([
        fetchWhiteboardItems(sessionId, scopedTeamId ? { teamId: scopedTeamId } : undefined),
        fetchSectionLocks(sessionId),
      ])
      setItems(rows)
      setLocks(sectionLocks)
      setLastSyncedAt(new Date().toISOString())
      setSaveStatus('saved')
      if (subscribedRef.current) setSyncStatus('live')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Whiteboard sync failed')
      setSyncStatus('error')
    } finally {
      setLoading(false)
    }
  }, [sessionId, options?.teacherView, options?.teamKey])

  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!sessionId || !supabase) {
      setSyncStatus('offline')
      return
    }

    let active = true
    const channel = createUniqueChannel(supabase, `whiteboard:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'whiteboard_items',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          const row = payload.new as WhiteboardItemRow | undefined
          const old = payload.old as { id?: string; team_id?: string } | undefined
          if (payload.eventType === 'DELETE' && old?.id) {
            setItems((prev) => prev.filter((item) => item.id !== old.id))
            return
          }
          if (!row?.id) return
          if (teamFilterId && row.team_id !== teamFilterId) return
          if (row.status !== 'active') {
            setItems((prev) => prev.filter((item) => item.id !== row.id))
            return
          }
          setItems((prev) => {
            const index = prev.findIndex((item) => item.id === row.id)
            if (index === -1) return [...prev, row]
            const next = [...prev]
            next[index] = row
            return next
          })
          setLastSyncedAt(new Date().toISOString())
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'whiteboard_sections' },
        () => {
          void fetchSectionLocks(sessionId).then(setLocks).catch(() => undefined)
        },
      )
      .subscribe((status) => {
        if (!active) return
        subscribedRef.current = status === 'SUBSCRIBED'
        setSyncStatus(syncStatusFromRealtime(status))
        if (status === 'SUBSCRIBED') {
          void refreshRef.current()
        }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          void refreshRef.current()
        }
      })

    const onOnline = () => {
      setSyncStatus('reconnecting')
      void refreshRef.current()
    }
    window.addEventListener('online', onOnline)

    return () => {
      active = false
      subscribedRef.current = false
      window.removeEventListener('online', onOnline)
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId, teamFilterId])

  async function addCard(teamKey: TeamKey, text: string, authorId?: string | null) {
    if (!sessionId || !whiteboardId) throw new Error('Whiteboard not ready')
    const team = teams[teamKey]
    if (!team) throw new Error('Team missing')
    if (locks[teamKey]) {
      setSaveStatus('locked')
      throw new Error('This section is locked by the teacher')
    }
    setSaveStatus('saving')
    const count = items.filter((item) => item.team_id === team.id).length
    try {
      const created = await addStickyCard({
        sessionId,
        whiteboardId,
        teamId: team.id,
        authorId,
        text,
        x: 8 + (count % 4) * 18,
        y: 12 + Math.floor(count / 4) * 16,
      })
      setItems((prev) => (prev.some((item) => item.id === created.id) ? prev : [...prev, created]))
      setSaveStatus('saved')
      setLastSyncedAt(new Date().toISOString())
      return created
    } catch (err) {
      setSaveStatus('failed')
      throw err
    }
  }

  async function removeCard(id: string) {
    setSaveStatus('saving')
    try {
      await deleteStickyCard(id)
      setItems((prev) => prev.filter((item) => item.id !== id))
      setSaveStatus('saved')
    } catch (err) {
      setSaveStatus('failed')
      throw err
    }
  }

  async function lockSection(teamKey: TeamKey, locked: boolean) {
    if (!sessionId) return
    await setSectionLock(sessionId, teamKey, locked)
    setLocks((prev) => ({ ...prev, [teamKey]: locked }))
  }

  return {
    items,
    teams,
    locks,
    connected: syncStatus === 'live',
    syncStatus,
    loading,
    error,
    saveStatus,
    lastSyncedAt,
    teamIdToKey,
    refresh,
    addCard,
    removeCard,
    lockSection,
  }
}
