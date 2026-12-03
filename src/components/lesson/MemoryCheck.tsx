import { useState } from 'react'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'

const QUESTIONS = [
  {
    id: 'q1',
    prompt: 'She ___ reading yesterday.',
    options: ['was', 'were', 'is'],
    answer: 'was',
    skill: 'was',
  },
  {
    id: 'q2',
    prompt: 'They ___ watching TV last night.',
    options: ['was', 'were', 'are'],
    answer: 'were',
    skill: 'were',
  },
  {
    id: 'q3',
    prompt: 'He was ___ football.',
    options: ['play', 'playing', 'played'],
    answer: 'playing',
    skill: 'verb_ing',
  },
  {
    id: 'q4',
    prompt: 'Choose the correct negative sentence.',
    options: [
      'She was not playing.',
      'She not was playing.',
      'She were not playing.',
    ],
    answer: 'She was not playing.',
    skill: 'negative',
  },
] as const

export function MemoryCheck() {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)

  const score = QUESTIONS.reduce((sum, q) => (answers[q.id] === q.answer ? sum + 1 : sum), 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Memory Check – Pre-Assessment</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {QUESTIONS.map((question) => (
          <div key={question.id} className="rounded-[18px] bg-[var(--color-cream)] p-4">
            <p className="font-semibold text-[var(--color-text-heading)]">{question.prompt}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {question.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  disabled={submitted}
                  onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: option }))}
                  className="rounded-full border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm font-semibold"
                  style={{
                    outline:
                      answers[question.id] === option ? '2px solid #8062B9' : undefined,
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        ))}
        {!submitted ? (
          <Button onClick={() => setSubmitted(true)}>Submit Memory Check</Button>
        ) : (
          <p className="rounded-[16px] bg-[var(--color-success-bg)] px-3 py-2 text-sm font-semibold text-[#216B45]">
            Saved locally for this demo view: {score}/{QUESTIONS.length}. Live sessions store
            answers in Supabase for teacher analytics.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
