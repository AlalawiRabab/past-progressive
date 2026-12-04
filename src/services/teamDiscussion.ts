import { getSupabase } from '../lib/supabase'
import type { TeamKey } from '../lib/teams'

export interface TeamDiscussionMessage {
  id: string
  session_id: string
  team_id: string
  team_key: string
  participant_id: string | null
  sender_role: 'student' | 'teacher'
  display_name: string
  message: string
  is_deleted: boolean
  created_at: string
}

export async function fetchTeamDiscussion(
  sessionId: string,
  teamKey?: TeamKey,
): Promise<TeamDiscussionMessage[]> {
  const supabase = getSupabase()
  let query = supabase
    .from('team_discussion_messages')
    .select('*')
    .eq('session_id', sessionId)
    .eq('is_deleted', false)
    .order('created_at', { ascending: true })
    .limit(200)
  if (teamKey) query = query.eq('team_key', teamKey)
  const { data, error } = await query
  if (error) {
    if (/does not exist|PGRST205|schema cache/i.test(error.message)) {
      throw new Error('APPLY_010_REQUIRED')
    }
    throw error
  }
  return (data ?? []) as TeamDiscussionMessage[]
}

export async function sendTeamDiscussionMessage(input: {
  sessionId: string
  teamId: string
  teamKey: TeamKey
  participantId?: string | null
  senderRole: 'student' | 'teacher'
  displayName: string
  message: string
}) {
  const supabase = getSupabase()
  const text = input.message.trim()
  if (!text) throw new Error('Message is empty')
  const { data, error } = await supabase
    .from('team_discussion_messages')
    .insert({
      session_id: input.sessionId,
      team_id: input.teamId,
      team_key: input.teamKey,
      participant_id: input.participantId ?? null,
      sender_role: input.senderRole,
      display_name: input.displayName.trim() || (input.senderRole === 'teacher' ? 'Teacher' : 'Student'),
      message: text,
    })
    .select('*')
    .single()
  if (error) {
    if (/does not exist|PGRST205|schema cache/i.test(error.message)) {
      throw new Error('APPLY_010_REQUIRED')
    }
    throw error
  }
  return data as TeamDiscussionMessage
}

export async function softDeleteTeamMessage(messageId: string) {
  const supabase = getSupabase()
  const { error } = await supabase
    .from('team_discussion_messages')
    .update({ is_deleted: true })
    .eq('id', messageId)
  if (error) throw error
}
