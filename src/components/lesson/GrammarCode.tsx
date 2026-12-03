import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { cn } from '../../lib/cn'

const PRONOUNS = ['I', 'He', 'She', 'It', 'You', 'We', 'They'] as const

export function GrammarCode() {
  const [wasBucket, setWasBucket] = useState<string[]>([])
  const [wereBucket, setWereBucket] = useState<string[]>([])
  const remaining = PRONOUNS.filter((p) => !wasBucket.includes(p) && !wereBucket.includes(p))

  function place(pronoun: string, target: 'was' | 'were') {
    setWasBucket((prev) => prev.filter((p) => p !== pronoun))
    setWereBucket((prev) => prev.filter((p) => p !== pronoun))
    if (target === 'was') setWasBucket((prev) => [...prev, pronoun])
    else setWereBucket((prev) => [...prev, pronoun])
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Discover the Grammar Code</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {remaining.map((pronoun) => (
            <button
              key={pronoun}
              type="button"
              className="rounded-full bg-[var(--color-grammar-subject)] px-3 py-1.5 text-sm font-bold"
              onClick={() => place(pronoun, ['I', 'He', 'She', 'It'].includes(pronoun) ? 'was' : 'were')}
            >
              {pronoun}
            </button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <DropZone
            title="WAS"
            items={wasBucket}
            className="bg-[var(--color-grammar-was-were)]"
            onDrop={(p) => place(p, 'was')}
          />
          <DropZone
            title="WERE"
            items={wereBucket}
            className="bg-[var(--color-soft-mint)]"
            onDrop={(p) => place(p, 'were')}
          />
        </div>
        <div className="grid gap-2 text-sm md:grid-cols-2">
          <RuleCard title="Affirmative" text="Subject + was/were + verb-ing" />
          <RuleCard title="Negative" text="Subject + was/were + not + verb-ing" />
          <RuleCard title="Yes/No Questions" text="Was/Were + subject + verb-ing?" />
          <RuleCard title="Short Answers" text="Yes, subject + was/were. / No, wasn't/weren't." />
        </div>
      </CardContent>
    </Card>
  )
}

function DropZone({
  title,
  items,
  className,
  onDrop,
}: {
  title: string
  items: string[]
  className?: string
  onDrop: (pronoun: string) => void
}) {
  return (
    <div
      className={cn('min-h-28 rounded-[20px] p-4', className)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const pronoun = e.dataTransfer.getData('text/plain')
        if (pronoun) onDrop(pronoun)
      }}
    >
      <p className="font-extrabold">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => (
          <span key={item} className="rounded-full bg-white px-3 py-1 text-sm font-semibold">
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}

function RuleCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-[16px] bg-[var(--color-cream)] p-3">
      <p className="font-bold text-[var(--color-text-heading)]">{title}</p>
      <p className="text-[var(--color-text-secondary)]">{text}</p>
    </div>
  )
}
