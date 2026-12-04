import { getSupabase } from '../lib/supabase'
import type { TeamKey } from '../lib/teams'

export interface WhiteboardItemRow {
  id: string
  session_id: string
  whiteboard_id: string
  team_id: string
  author_id: string | null
  item_type: string
  content: { text?: string; [key: string]: unknown }
  position_x: number
  position_y: number
  width: number | null
  height: number | null
  color: string | null
  version: number
  status: string
  created_at: string
  updated_at: string
}

export async function ensureWhiteboard(sessionId: string) {
  const supabase = getSupabase()

  // Prefer security-definer RPC so students can bootstrap a missing board under RLS.
  const { data: rpcId, error: rpcError } = await supabase.rpc('ensure_session_whiteboard', {
    p_session_id: sessionId,
  })
  if (!rpcError && rpcId) return rpcId as string

  const existing = await supabase
    .from('whiteboards')
    .select('id')
    .eq('session_id', sessionId)
    .maybeSingle()
  if (existing.data?.id) return existing.data.id as string

  const { data, error } = await supabase
    .from('whiteboards')
    .insert({ session_id: sessionId, title: 'Detective Investigation Board' })
    .select('id')
    .single()
  if (error) {
    throw new Error(
      rpcError?.message
        ? `Whiteboard unavailable (${rpcError.message}). Apply supabase/APPLY_006_ONLY.sql then retry.`
        : error.message,
    )
  }
  return data.id as string
}

export async function loadTeamsMap(sessionId: string) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('teams')
    .select('id, team_key, name')
    .eq('session_id', sessionId)
  if (error) throw error
  const byKey: Record<string, { id: string; name: string }> = {}
  for (const row of data ?? []) {
    byKey[row.team_key as string] = { id: row.id as string, name: row.name as string }
  }
  return byKey
}

export async function fetchWhiteboardItems(
  sessionId: string,
  options?: { teamId?: string },
) {
  const supabase = getSupabase()
  let query = supabase
    .from('whiteboard_items')
    .select('*')
    .eq('session_id', sessionId)
    .eq('status', 'active')
    .order('created_at', { ascending: true })
  if (options?.teamId) {
    query = query.eq('team_id', options.teamId)
  }
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as WhiteboardItemRow[]
}

export async function addStickyCard(input: {
  sessionId: string
  whiteboardId: string
  teamId: string
  authorId?: string | null
  text: string
  x: number
  y: number
  color?: string
}) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('whiteboard_items')
    .insert({
      session_id: input.sessionId,
      whiteboard_id: input.whiteboardId,
      team_id: input.teamId,
      author_id: input.authorId ?? null,
      item_type: 'sticky',
      content: { text: input.text },
      position_x: input.x,
      position_y: input.y,
      color: input.color ?? '#FFF3BF',
      version: 1,
      status: 'active',
    })
    .select('*')
    .single()
  if (error) throw error
  return data as WhiteboardItemRow
}

export async function updateStickyCard(
  id: string,
  patch: { text?: string; x?: number; y?: number; version: number },
) {
  const supabase = getSupabase()
  const updates: Record<string, unknown> = {
    version: patch.version + 1,
    updated_at: new Date().toISOString(),
  }
  if (patch.text !== undefined) updates.content = { text: patch.text }
  if (patch.x !== undefined) updates.position_x = patch.x
  if (patch.y !== undefined) updates.position_y = patch.y

  const { data, error } = await supabase
    .from('whiteboard_items')
    .update(updates)
    .eq('id', id)
    .eq('version', patch.version)
    .select('*')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Update conflict — refresh and try again.')
  return data as WhiteboardItemRow
}

export async function deleteStickyCard(id: string) {
  const supabase = getSupabase()
  const { error } = await supabase
    .from('whiteboard_items')
    .update({ status: 'deleted', updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function setSectionLock(sessionId: string, teamKey: TeamKey, locked: boolean) {
  const supabase = getSupabase()
  const teams = await loadTeamsMap(sessionId)
  const team = teams[teamKey]
  if (!team) throw new Error('Team not found')
  const whiteboardId = await ensureWhiteboard(sessionId)

  const existing = await supabase
    .from('whiteboard_sections')
    .select('id')
    .eq('whiteboard_id', whiteboardId)
    .eq('team_id', team.id)
    .maybeSingle()

  if (existing.data?.id) {
    const { error } = await supabase
      .from('whiteboard_sections')
      .update({ is_locked: locked })
      .eq('id', existing.data.id)
    if (error) throw error
  } else {
    const { error } = await supabase.from('whiteboard_sections').insert({
      whiteboard_id: whiteboardId,
      team_id: team.id,
      is_locked: locked,
    })
    if (error) throw error
  }
}

export async function fetchSectionLocks(sessionId: string) {
  const supabase = getSupabase()
  const whiteboardId = await ensureWhiteboard(sessionId)
  const teams = await loadTeamsMap(sessionId)
  const { data, error } = await supabase
    .from('whiteboard_sections')
    .select('team_id, is_locked')
    .eq('whiteboard_id', whiteboardId)
  if (error) throw error

  const byTeamId = new Map((data ?? []).map((row) => [row.team_id as string, Boolean(row.is_locked)]))
  const result: Partial<Record<TeamKey, boolean>> = {}
  for (const [key, team] of Object.entries(teams)) {
    result[key as TeamKey] = byTeamId.get(team.id) ?? false
  }
  return result
}
