export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type AppRole = 'teacher' | 'student' | 'observer'
export type SessionStatus =
  | 'draft'
  | 'waiting'
  | 'active'
  | 'paused'
  | 'completed'
  | 'archived'
export type PaceMode = 'teacher_paced' | 'student_paced'
export type MissionStatus =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'under_review'
  | 'revision_required'
  | 'approved'

type Relationship = {
  foreignKeyName: string
  columns: string[]
  isOneToOne: boolean
  referencedRelation: string
  referencedColumns: string[]
}

type TableDef<
  Row extends Record<string, unknown>,
  Insert extends Record<string, unknown>,
  Update extends Record<string, unknown> = Partial<Insert>,
> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: Relationship[]
}

export type Database = {
  public: {
    Tables: {
      profiles: TableDef<
        {
          id: string
          role: AppRole
          display_name: string | null
          email: string | null
          locale: string
          created_at: string
          updated_at: string
        },
        {
          id: string
          role?: AppRole
          display_name?: string | null
          email?: string | null
          locale?: string
          created_at?: string
          updated_at?: string
        }
      >
      lesson_templates: TableDef<
        {
          id: string
          slug: string
          title: string
          grammar_topic: string
          subject: string
          grade: string
          duration_minutes: number
          mastery_threshold: number
          school_name_ar: string
          education_department_ar: string
          teacher_name_en: string
          teacher_name_ar: string
          principal_name_ar: string
          opening_message: string
          learning_objectives: Json
          metadata: Json
          created_at: string
          updated_at: string
        },
        {
          id?: string
          slug: string
          title: string
          grammar_topic?: string
          subject?: string
          grade?: string
          duration_minutes?: number
          mastery_threshold?: number
          school_name_ar?: string
          education_department_ar?: string
          teacher_name_en?: string
          teacher_name_ar?: string
          principal_name_ar?: string
          opening_message?: string
          learning_objectives?: Json
          metadata?: Json
          created_at?: string
          updated_at?: string
        }
      >
      lesson_sessions: TableDef<
        {
          id: string
          template_id: string | null
          teacher_id: string
          join_code: string
          title: string
          status: SessionStatus
          pace_mode: PaceMode
          current_stage: string
          scheduled_at: string | null
          started_at: string | null
          ended_at: string | null
          duration_minutes: number
          student_capacity: number | null
          settings: Json
          created_at: string
          updated_at: string
        },
        {
          id?: string
          template_id?: string | null
          teacher_id: string
          join_code: string
          title: string
          status?: SessionStatus
          pace_mode?: PaceMode
          current_stage?: string
          scheduled_at?: string | null
          started_at?: string | null
          ended_at?: string | null
          duration_minutes?: number
          student_capacity?: number | null
          settings?: Json
          created_at?: string
          updated_at?: string
        }
      >
      teams: TableDef<
        {
          id: string
          session_id: string
          team_key: string
          name: string
          sort_order: number
          mission_status: MissionStatus
          score: number
          created_at: string
          updated_at: string
        },
        {
          id?: string
          session_id: string
          team_key: string
          name: string
          sort_order?: number
          mission_status?: MissionStatus
          score?: number
          created_at?: string
          updated_at?: string
        }
      >
      session_participants: TableDef<
        {
          id: string
          session_id: string
          team_id: string | null
          user_id: string | null
          display_name: string
          role: AppRole
          student_role: string | null
          is_online: boolean
          joined_at: string
          last_seen_at: string
        },
        {
          id?: string
          session_id: string
          team_id?: string | null
          user_id?: string | null
          display_name: string
          role: AppRole
          student_role?: string | null
          is_online?: boolean
          joined_at?: string
          last_seen_at?: string
        }
      >
      observer_invitations: TableDef<
        {
          id: string
          session_id: string
          token: string
          label: string | null
          is_active: boolean
          evaluation_open: boolean
          created_at: string
          expires_at: string | null
        },
        {
          id?: string
          session_id: string
          token: string
          label?: string | null
          is_active?: boolean
          evaluation_open?: boolean
          created_at?: string
          expires_at?: string | null
        }
      >
      whiteboards: TableDef<
        {
          id: string
          session_id: string
          title: string
          created_at: string
        },
        {
          id?: string
          session_id: string
          title?: string
          created_at?: string
        }
      >
      teacher_evaluations: TableDef<
        {
          id: string
          session_id: string
          team_key: string
          scores: Json
          private_notes: string | null
          public_feedback: string | null
          total_score: number | null
          status: string
          created_at: string
          updated_at: string
        },
        {
          id?: string
          session_id: string
          team_key: string
          scores?: Json
          private_notes?: string | null
          public_feedback?: string | null
          total_score?: number | null
          status?: string
          created_at?: string
          updated_at?: string
        }
      >
      observer_evaluations: TableDef<
        {
          id: string
          session_id: string
          team_key: string
          observer_participant_id: string
          scores: Json
          notes: string | null
          average_score: number | null
          created_at: string
        },
        {
          id?: string
          session_id: string
          team_key: string
          observer_participant_id: string
          scores?: Json
          notes?: string | null
          average_score?: number | null
          created_at?: string
        }
      >
      team_signals: TableDef<
        {
          id: string
          session_id: string
          team_key: string
          signal_type: string
          teacher_response: string | null
          created_at: string
          responded_at: string | null
        },
        {
          id?: string
          session_id: string
          team_key: string
          signal_type: string
          teacher_response?: string | null
          created_at?: string
          responded_at?: string | null
        }
      >
      mission_completion_events: TableDef<
        {
          id: string
          session_id: string
          team_key: string
          idempotency_key: string
          attempt_number: number
          completed_at: string
          elapsed_seconds: number | null
          finish_rank: number | null
          created_at: string
        },
        {
          id?: string
          session_id: string
          team_key: string
          idempotency_key: string
          attempt_number?: number
          completed_at?: string
          elapsed_seconds?: number | null
          finish_rank?: number | null
          created_at?: string
        }
      >
    }
    Views: Record<string, never>
    Functions: {
      generate_join_code: {
        Args: Record<string, never>
        Returns: string
      }
    }
    Enums: {
      app_role: AppRole
      session_status: SessionStatus
      pace_mode: PaceMode
      mission_status: MissionStatus
    }
    CompositeTypes: Record<string, never>
  }
}
