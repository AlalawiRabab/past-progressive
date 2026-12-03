import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'

type Mode = 'affirmative' | 'negative' | 'question'

export function GrammarTransformer() {
  const [mode, setMode] = useState<Mode>('affirmative')

  const parts = useMemo(() => {
    if (mode === 'negative') {
      return [
        { text: 'She', color: 'var(--color-grammar-subject)' },
        { text: 'was', color: 'var(--color-grammar-was-were)' },
        { text: 'not', color: 'var(--color-grammar-not)' },
        { text: 'watching', color: 'var(--color-grammar-verb-ing)' },
        { text: 'a movie.', color: 'var(--color-cream)' },
      ]
    }
    if (mode === 'question') {
      return [
        { text: 'Was', color: 'var(--color-grammar-was-were)' },
        { text: 'she', color: 'var(--color-grammar-subject)' },
        { text: 'watching', color: 'var(--color-grammar-verb-ing)' },
        { text: 'a movie', color: 'var(--color-cream)' },
        { text: '?', color: 'var(--color-grammar-question)' },
      ]
    }
    return [
      { text: 'She', color: 'var(--color-grammar-subject)' },
      { text: 'was', color: 'var(--color-grammar-was-were)' },
      { text: 'watching', color: 'var(--color-grammar-verb-ing)' },
      { text: 'a movie.', color: 'var(--color-cream)' },
    ]
  }, [mode])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Grammar Transformer Lab</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={mode === 'affirmative' ? 'primary' : 'secondary'} onClick={() => setMode('affirmative')}>
            Affirmative
          </Button>
          <Button size="sm" variant={mode === 'negative' ? 'primary' : 'secondary'} onClick={() => setMode('negative')}>
            Negative
          </Button>
          <Button size="sm" variant={mode === 'question' ? 'primary' : 'secondary'} onClick={() => setMode('question')}>
            Question
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {parts.map((part) => (
            <motion.span
              key={`${mode}-${part.text}`}
              layout
              className="rounded-[14px] px-3 py-2 text-sm font-bold"
              style={{ background: part.color }}
            >
              {part.text}
            </motion.span>
          ))}
        </div>
        {mode === 'question' ? (
          <div className="rounded-[16px] bg-[var(--color-aqua-mint)] p-3 text-sm">
            <p>Yes, she was.</p>
            <p>No, she wasn't.</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
