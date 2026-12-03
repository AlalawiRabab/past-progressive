import { DEFAULT_SCHOOL_META } from '../../lib/lesson'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'

export function LearningObjectives() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Today's Mission – I Can...</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 sm:grid-cols-2">
          {DEFAULT_SCHOOL_META.learningObjectives.map((objective) => (
            <li
              key={objective}
              className="rounded-[16px] bg-[var(--color-lavender-mist)] px-4 py-3 text-sm font-semibold text-[var(--color-text-heading)]"
            >
              {objective}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-[var(--color-text-secondary)]">
          Mastery threshold: {DEFAULT_SCHOOL_META.masteryThreshold}% (editable in admin settings).
        </p>
      </CardContent>
    </Card>
  )
}
