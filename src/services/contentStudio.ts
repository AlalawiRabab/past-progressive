import { getSupabase } from '../lib/supabase'
import { buildDemoContentPayload } from '../lib/demoContent'

export type ContentStatus = 'draft' | 'published' | 'archived'

export interface LessonContentVersion {
  id: string
  owner_id: string
  version_label: string
  status: ContentStatus
  title: string
  subtitle: string
  grade: string
  teacher_name: string | null
  duration_minutes: number
  description: string
  objectives: unknown
  story: Record<string, unknown>
  stages: unknown[]
  missions: Record<string, unknown>
  clues: Record<string, unknown>
  assessments: Record<string, unknown>
  published_at: string | null
  updated_at: string
  created_at: string
}

export interface LessonMediaRow {
  id: string
  kind: 'image' | 'video' | 'audio' | 'document'
  title: string
  alt_text: string | null
  storage_path: string | null
  external_url: string | null
  mime_type: string | null
  size_bytes: number | null
  created_at: string
}

export interface PresentationSlideDraft {
  id: string
  title: string
  url: string
  mimeType?: string | null
  mediaId?: string
}

function isMissingRelation(error: { message?: string; code?: string } | null) {
  if (!error) return false
  const msg = (error.message ?? '').toLowerCase()
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  )
}

export async function listContentVersions(): Promise<LessonContentVersion[]> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('lesson_content_versions')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) {
    if (isMissingRelation(error)) {
      throw new Error('APPLY_008_REQUIRED')
    }
    throw error
  }
  return (data ?? []) as LessonContentVersion[]
}

export async function createDraftVersion(label = 'Draft'): Promise<LessonContentVersion> {
  const supabase = getSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Teacher authentication required')

  const demo = buildDemoContentPayload()
  const { data, error } = await supabase
    .from('lesson_content_versions')
    .insert({
      owner_id: user.id,
      version_label: label,
      status: 'draft',
      ...demo,
    })
    .select('*')
    .single()
  if (error) {
    if (isMissingRelation(error)) throw new Error('APPLY_008_REQUIRED')
    throw error
  }
  return data as LessonContentVersion
}

export async function saveContentVersion(
  id: string,
  patch: Partial<LessonContentVersion>,
): Promise<LessonContentVersion> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('lesson_content_versions')
    .update({
      ...patch,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as LessonContentVersion
}

export async function publishContentVersion(id: string): Promise<LessonContentVersion> {
  return saveContentVersion(id, {
    status: 'published',
    published_at: new Date().toISOString(),
    version_label: `Published ${new Date().toLocaleDateString()}`,
  } as Partial<LessonContentVersion>)
}

export async function listMedia(): Promise<LessonMediaRow[]> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('lesson_media')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) {
    if (isMissingRelation(error)) return []
    throw error
  }
  return (data ?? []) as LessonMediaRow[]
}

export async function addExternalMedia(input: {
  kind: 'image' | 'video' | 'audio'
  title: string
  externalUrl: string
  altText?: string
}) {
  const supabase = getSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Teacher authentication required')

  const { data, error } = await supabase
    .from('lesson_media')
    .insert({
      owner_id: user.id,
      kind: input.kind,
      title: input.title,
      external_url: input.externalUrl,
      alt_text: input.altText ?? null,
    })
    .select('*')
    .single()
  if (error) {
    if (isMissingRelation(error)) throw new Error('APPLY_008_REQUIRED')
    throw error
  }
  return data as LessonMediaRow
}

export async function uploadMediaFile(file: File, kind: 'image' | 'video' | 'audio' | 'document') {
  const supabase = getSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Teacher authentication required')

  const safeName = file.name.replace(/[^\w.\-]+/g, '_')
  const path = `${user.id}/${Date.now()}-${safeName}`
  const { error: uploadError } = await supabase.storage.from('lesson-media').upload(path, file, {
    upsert: false,
    contentType: file.type,
  })
  if (uploadError) {
    throw new Error(
      uploadError.message.includes('Bucket not found') || uploadError.message.includes('not found')
        ? 'APPLY_008_REQUIRED'
        : uploadError.message,
    )
  }

  const { data, error } = await supabase
    .from('lesson_media')
    .insert({
      owner_id: user.id,
      kind,
      title: file.name,
      storage_path: path,
      mime_type: file.type,
      size_bytes: file.size,
      alt_text: file.name,
    })
    .select('*')
    .single()
  if (error) {
    if (/kind|check|document/i.test(error.message)) {
      throw new Error('APPLY_010_REQUIRED')
    }
    throw error
  }
  return data as LessonMediaRow
}

export function mediaPublicUrl(row: Pick<LessonMediaRow, 'storage_path' | 'external_url'>) {
  if (row.external_url) return row.external_url
  if (!row.storage_path) return null
  const supabase = getSupabase()
  const { data } = supabase.storage.from('lesson-media').getPublicUrl(row.storage_path)
  return data.publicUrl || null
}
