import type { LessonStageId } from './lesson'
import { DEFAULT_LESSON_STAGES } from './lesson'

export type LiveActivityType =
  | 'waiting'
  | 'welcome'
  | 'story'
  | 'objectives'
  | 'pre_assessment'
  | 'grammar'
  | 'team_mission'
  | 'team_whiteboard'
  | 'clue_mystery'
  | 'post_assessment'
  | 'self_assessment'
  | 'celebration'
  | 'paused'

export function activityTypeForStage(stage: LessonStageId | string | undefined): LiveActivityType {
  switch (stage) {
    case 'secret_mission':
      return 'story'
    case 'memory_check':
      return 'pre_assessment'
    case 'time_machine':
    case 'grammar_code':
    case 'grammar_transformer':
      return 'grammar'
    case 'mission_rooms':
      return 'team_mission'
    case 'live_whiteboard':
      return 'team_whiteboard'
    case 'crack_the_case':
      return 'clue_mystery'
    case 'final_assessment':
      return 'post_assessment'
    case 'learning_passport':
      return 'self_assessment'
    case 'awards_results':
      return 'celebration'
    default:
      return 'welcome'
  }
}

export function stageTitle(stage: LessonStageId | string | undefined) {
  const found = DEFAULT_LESSON_STAGES.find((s) => s.id === stage)
  return found?.title ?? String(stage ?? 'Waiting').replaceAll('_', ' ')
}

export interface LiveLessonSettings {
  stageRevision?: number
  activityId?: string
  activityType?: LiveActivityType
  whiteboardOpen?: boolean
  assessmentOpen?: boolean
  activityClosed?: boolean
}

export function readLiveSettings(settings: Record<string, unknown> | null | undefined): LiveLessonSettings {
  const live = (settings?.live ?? {}) as LiveLessonSettings
  return {
    stageRevision: Number(live.stageRevision ?? 0),
    activityId: live.activityId,
    activityType: live.activityType,
    whiteboardOpen: live.whiteboardOpen !== false,
    assessmentOpen: live.assessmentOpen !== false,
    activityClosed: Boolean(live.activityClosed),
  }
}
