export interface BankQuestion {
  id: string
  skill: string
  prompt: string
  options: string[]
  answer: string
  points: number
  writing?: boolean
}

export const PRE_POST_QUESTIONS: BankQuestion[] = [
  {
    id: 'q1',
    skill: 'was',
    prompt: 'She ___ reading yesterday.',
    options: ['was', 'were', 'is'],
    answer: 'was',
    points: 1,
  },
  {
    id: 'q2',
    skill: 'were',
    prompt: 'They ___ watching TV last night.',
    options: ['was', 'were', 'are'],
    answer: 'were',
    points: 1,
  },
  {
    id: 'q3',
    skill: 'verb_ing',
    prompt: 'He was ___ football.',
    options: ['play', 'playing', 'played'],
    answer: 'playing',
    points: 1,
  },
  {
    id: 'q4',
    skill: 'affirmative',
    prompt: 'Choose the correct affirmative sentence.',
    options: [
      'She was reading a book.',
      'She were reading a book.',
      'She was read a book.',
    ],
    answer: 'She was reading a book.',
    points: 1,
  },
  {
    id: 'q5',
    skill: 'negative',
    prompt: 'Choose the correct negative sentence.',
    options: [
      'She was not playing.',
      'She not was playing.',
      'She were not playing.',
    ],
    answer: 'She was not playing.',
    points: 1,
  },
  {
    id: 'q6',
    skill: 'questions',
    prompt: 'Choose the correct question.',
    options: [
      'Was she reading a book?',
      'She was reading a book?',
      'Were she reading a book?',
    ],
    answer: 'Was she reading a book?',
    points: 1,
  },
  {
    id: 'q7',
    skill: 'short_answers',
    prompt: 'Was she cooking? Choose the short answer.',
    options: ['Yes, she was.', 'Yes, she were.', 'Yes, she is.'],
    answer: 'Yes, she was.',
    points: 1,
  },
  {
    id: 'q8',
    skill: 'writing',
    prompt: 'What was she doing yesterday? Write a full sentence.',
    options: [],
    answer: 'She was doing her homework.',
    points: 2,
    writing: true,
  },
]

export const PASSPORT_SKILLS = [
  { key: 'was_were', label: 'I can use was and were.' },
  { key: 'verb_ing', label: 'I can use verbs with -ing.' },
  { key: 'affirmative', label: 'I can make affirmative sentences.' },
  { key: 'negative', label: 'I can make negative sentences.' },
  { key: 'questions', label: 'I can ask questions.' },
  { key: 'answers', label: 'I can answer questions.' },
  { key: 'yesterday', label: 'I can talk about yesterday.' },
] as const
