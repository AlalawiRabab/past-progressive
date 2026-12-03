export type LessonStageId =
  | 'secret_mission'
  | 'memory_check'
  | 'time_machine'
  | 'grammar_code'
  | 'grammar_transformer'
  | 'mission_rooms'
  | 'live_whiteboard'
  | 'crack_the_case'
  | 'final_assessment'
  | 'learning_passport'
  | 'awards_results'

export interface LessonStage {
  id: LessonStageId
  order: number
  title: string
  defaultMinutes: number
  description: string
}

export const DEFAULT_LESSON_STAGES: LessonStage[] = [
  {
    id: 'secret_mission',
    order: 1,
    title: 'Secret Mission',
    defaultMinutes: 4,
    description: 'Opening storyline and mission briefing.',
  },
  {
    id: 'memory_check',
    order: 2,
    title: 'Memory Check',
    defaultMinutes: 3,
    description: 'Pre-assessment of Past Progressive skills.',
  },
  {
    id: 'time_machine',
    order: 3,
    title: 'Time Machine',
    defaultMinutes: 4,
    description: 'Travel from NOW to YESTERDAY.',
  },
  {
    id: 'grammar_code',
    order: 4,
    title: 'Discover the Grammar Code',
    defaultMinutes: 3,
    description: 'Discover was/were and verb-ing patterns.',
  },
  {
    id: 'grammar_transformer',
    order: 5,
    title: 'Grammar Transformer',
    defaultMinutes: 6,
    description: 'Transform affirmative, negative, and questions.',
  },
  {
    id: 'mission_rooms',
    order: 6,
    title: 'Four Mission Rooms',
    defaultMinutes: 10,
    description: 'Team cooperative missions.',
  },
  {
    id: 'live_whiteboard',
    order: 7,
    title: 'Live Team Whiteboard',
    defaultMinutes: 3,
    description: 'Shared Detective Investigation Board.',
  },
  {
    id: 'crack_the_case',
    order: 8,
    title: 'Crack the Case',
    defaultMinutes: 2,
    description: 'Unlock clues and solve the mystery.',
  },
  {
    id: 'final_assessment',
    order: 9,
    title: 'Final Assessment',
    defaultMinutes: 7,
    description: 'Individual post-assessment.',
  },
  {
    id: 'learning_passport',
    order: 10,
    title: 'Learning Passport',
    defaultMinutes: 2,
    description: 'Self-assessment passport.',
  },
  {
    id: 'awards_results',
    order: 11,
    title: 'Awards and Results',
    defaultMinutes: 1,
    description: 'Celebrate teams and share results.',
  },
]

export const DEFAULT_SCHOOL_META = {
  projectName: 'English Detective Agency',
  lessonTitle: 'The Mystery of Yesterday',
  grammarTopic: 'Past Progressive',
  subject: 'English',
  grade: '5',
  schoolNameAr: 'الابتدائية السابعة والعشرون بعد المائة',
  educationDepartmentAr: 'إدارة تعليم منطقة المدينة المنورة',
  teacherNameEn: 'Rabab Alalawi',
  teacherNameAr: 'رباب العلوي',
  principalNameAr: 'ليلى الحربي',
  learningEnvironment: 'Microsoft Teams',
  lessonDurationMinutes: 45,
  numberOfTeams: 4,
  masteryThreshold: 80,
  openingMessage: `Attention, detectives!
Yesterday, at 8 o'clock, the school trophy disappeared!
We need your help.
What was everyone doing?
Your mission is to investigate, collect clues and solve the mystery.
Are you ready?`,
  learningObjectives: [
    'I can use was and were.',
    'I can use verbs with -ing.',
    'I can make affirmative sentences.',
    'I can make negative sentences.',
    'I can ask questions.',
    'I can use short answers.',
    'I can talk about yesterday.',
  ],
} as const

export type SessionStatus =
  | 'draft'
  | 'waiting'
  | 'active'
  | 'paused'
  | 'completed'
  | 'archived'

export type PaceMode = 'teacher_paced' | 'student_paced'
