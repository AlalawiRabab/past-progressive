import { DEFAULT_LESSON_STAGES, DEFAULT_SCHOOL_META } from './lesson'
import { TEAM_ORDER, TEAM_THEMES, type TeamKey } from './teams'

/** Explicit temporary educational content — replace via Content Studio publish. */
export const DEMO_CONTENT_MARKER = '[DEMO CONTENT — replace in Lesson Content Studio]'

export function buildDemoContentPayload() {
  const missions = Object.fromEntries(
    TEAM_ORDER.map((key) => {
      const team = TEAM_THEMES[key]
      return [
        key,
        {
          title: team.mission,
          description: `${DEMO_CONTENT_MARKER} Practice ${team.skill} with your team.`,
          goal: `Write clear Past Progressive examples for ${team.skill}.`,
          instructions: [
            'Open your team whiteboard.',
            'Add at least three sticky notes in English.',
            'Request help if you need the teacher.',
            'Ring the mission bell when finished.',
          ],
          examples: ['She was reading a mystery book.'],
          durationMinutes: 10,
          points: 10,
          clueKey: team.clue,
          teacherAnswerKey: 'Teacher-only model answers live in Content Studio after publish.',
        },
      ]
    }),
  ) as unknown as Record<TeamKey, Record<string, unknown>>

  return {
    title: DEFAULT_SCHOOL_META.lessonTitle,
    subtitle: DEFAULT_SCHOOL_META.projectName,
    grade: '5',
    teacher_name: DEFAULT_SCHOOL_META.teacherNameEn,
    duration_minutes: DEFAULT_SCHOOL_META.lessonDurationMinutes,
    description: `${DEMO_CONTENT_MARKER} Temporary description for technical testing.`,
    objectives: DEFAULT_SCHOOL_META.learningObjectives,
    story: {
      intro: DEFAULT_SCHOOL_META.openingMessage,
      characters: ['Detective Nora', 'Agent Sam', 'Principal'],
      events: [
        { order: 1, text: 'A trophy disappeared yesterday afternoon.' },
        { order: 2, text: 'Teams gather clues using Past Progressive.' },
      ],
      demo: true,
    },
    stages: DEFAULT_LESSON_STAGES.map((stage, index) => ({
      id: stage.id,
      title: stage.title,
      order: index + 1,
      durationMinutes: stage.defaultMinutes,
      audience: 'all',
      visible: true,
      blocks: [
        {
          type: 'instructions',
          text: `${DEMO_CONTENT_MARKER} ${stage.title}`,
        },
      ],
    })),
    missions,
    clues: Object.fromEntries(
      TEAM_ORDER.map((key) => [
        key,
        {
          clueKey: TEAM_THEMES[key].clue,
          text: `${DEMO_CONTENT_MARKER} Clue for ${TEAM_THEMES[key].name}`,
          unlockRule: 'teacher_approved',
        },
      ]),
    ),
    assessments: {
      pre: [{ id: 'demo-pre-1', type: 'mcq', prompt: `${DEMO_CONTENT_MARKER} She ____ reading.` }],
      post: [{ id: 'demo-post-1', type: 'short', prompt: `${DEMO_CONTENT_MARKER} Write one Past Progressive sentence.` }],
      self: [{ id: 'demo-self-1', type: 'scale', prompt: 'I can use was/were + -ing.' }],
    },
  }
}
