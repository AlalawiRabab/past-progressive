import { useCallback, useEffect, useMemo, useState } from 'react'
import { tryGetSupabase } from '../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../lib/realtime'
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

export function useWhiteboardRealtime(sessionId?: string) {
  const [items, setItems] = useState<WhiteboardItemRow[]>([])
  const [whiteboardId, setWhiteboardId] = useState<string | null>(null)
  const [teams, setTeams] = useState<Record<string, { id: string; name: string }>>({})
  const [locks, setLocks] = useState<Partial<Record<TeamKey, boolean>>>({})
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const teamIdToKey = useMemo(() => {
    const map = new Map<string, TeamKey>()
    for (const [key, value] of Object.entries(teams)) {
      map.set(value.id, key as TeamKey)
    }
    return map
  }, [teams])

  const refresh = useCallback(async () => {
    if (!sessionId) return
    setLoading(true)
    setError(null)
    try {
      const id = await ensureWhiteboard(sessionId)
      setWhiteboardId(id)
      const [teamMap, rows, sectionLocks] = await Promise.all([
        loadTeamsMap(sessionId),
        fetchWhiteboardItems(sessionId),
        fetchSectionLocks(sessionId),
      ])
      setTeams(teamMap)
      setItems(rows)
      setLocks(sectionLocks)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Whiteboard sync failed')
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!sessionId || !supabase) return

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
          const old = payload.old as { id?: string } | undefined
          if (payload.eventType === 'DELETE' && old?.id) {
            setItems((prev) => prev.filter((item) => item.id !== old.id))
            return
          }
          if (!row?.id) return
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
        if (active) setConnected(status === 'SUBSCRIBED')
      })

    return () => {
      active = false
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId])

  async function addCard(teamKey: TeamKey, text: string, authorId?: string | null) {
    if (!sessionId || !whiteboardId) throw new Error('Whiteboard not ready')
    const team = teams[teamKey]
    if (!team) throw new Error('Team missing')
    if (locks[teamKey]) throw new Error('This section is locked')
    const count = items.filter((item) => item.team_id === team.id).length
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
    return created
  }

  async function removeCard(id: string) {
    await deleteStickyCard(id)
    setItems((prev) => prev.filter((item) => item.id !== id))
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
    connected,
    loading,
    error,
    teamIdToKey,
    refresh,
    addCard,
    removeCard,
    lockSection,
  }
}
