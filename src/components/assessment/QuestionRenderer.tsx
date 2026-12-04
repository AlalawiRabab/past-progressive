import type { BankQuestion } from '../../lib/assessmentBank'
import { cn } from '../../lib/cn'

export function QuestionRenderer({
  question,
  index,
  total,
  value,
  onChange,
  readOnly = false,
  showModelAnswer = false,
  closed = false,
  size = 'default',
  hideMeta = false,
}: {
  question: BankQuestion
  index: number
  total: number
  value?: string
  onChange?: (value: string) => void
  readOnly?: boolean
  showModelAnswer?: boolean
  closed?: boolean
  size?: 'default' | 'classroom'
  hideMeta?: boolean
}) {
  const disabled = readOnly || closed
  const classroom = size === 'classroom'

  return (
    <div className={cn('space-y-3', classroom && 'space-y-5')} data-testid="question-renderer">
      {!hideMeta ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#8062B9]">
          <span>
            Question {index + 1} / {total}
          </span>
          <span>
            {question.points} pt · {question.skill.replaceAll('_', ' ')}
          </span>
        </div>
      ) : null}
      <p
        className={cn(
          'break-words font-extrabold leading-snug text-[var(--color-text-heading)]',
          classroom ? 'text-[26px] sm:text-[28px]' : 'text-lg',
        )}
      >
        {question.prompt}
      </p>

      {question.writing ? (
        <textarea
          className={cn(
            'min-h-28 w-full max-w-full rounded-[16px] border border-[var(--color-border)] bg-white p-3',
            classroom ? 'text-[20px]' : 'text-sm',
          )}
          value={value ?? ''}
          disabled={disabled}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder="Write your sentence…"
        />
      ) : (
        <div className={cn('flex flex-col', classroom ? 'gap-3' : 'gap-2')}>
          {question.options.map((option) => {
            const selected = value === option
            return (
              <button
                key={option}
                type="button"
                disabled={disabled}
                data-testid={`option-${option}`}
                className={cn(
                  'rounded-[16px] border text-left font-semibold transition',
                  classroom ? 'px-4 py-3.5 text-[20px] sm:text-[22px]' : 'px-3 py-2.5 text-sm',
                  selected
                    ? 'border-[#8062B9] bg-[var(--color-lavender-mist)] text-[var(--color-text-heading)]'
                    : 'border-[var(--color-border)] bg-white text-[var(--color-text-primary)]',
                  disabled && 'opacity-70',
                )}
                onClick={() => onChange?.(option)}
              >
                {option}
              </button>
            )
          })}
        </div>
      )}

      {showModelAnswer ? (
        <p className="rounded-[14px] bg-[var(--color-success-bg)] px-3 py-2 text-sm text-[#216B45]">
          Model answer: <strong>{question.answer}</strong>
        </p>
      ) : null}
    </div>
  )
}
