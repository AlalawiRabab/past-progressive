import { useParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { TimeMachine } from '../../components/lesson/TimeMachine'
import { GrammarCode } from '../../components/lesson/GrammarCode'
import { GrammarTransformer } from '../../components/lesson/GrammarTransformer'
import { MemoryCheck } from '../../components/lesson/MemoryCheck'
import { LearningObjectives } from '../../components/lesson/LearningObjectives'

export function LessonActivitiesPage() {
  const { stageId = 'secret_mission' } = useParams()

  return (
    <AppShell title="Lesson Activities" subtitle={stageId.replaceAll('_', ' ')}>
      {stageId === 'memory_check' ? <MemoryCheck /> : null}
      {stageId === 'time_machine' ? <TimeMachine /> : null}
      {stageId === 'grammar_code' ? <GrammarCode /> : null}
      {stageId === 'grammar_transformer' ? <GrammarTransformer /> : null}
      {stageId === 'secret_mission' ? <LearningObjectives /> : null}
      {!['memory_check', 'time_machine', 'grammar_code', 'grammar_transformer', 'secret_mission'].includes(
        stageId,
      ) ? (
        <Card>
          <CardHeader>
            <CardTitle>Stage in progress</CardTitle>
          </CardHeader>
          <CardContent>
            Interactive content for this stage is wired through the student mission flow and
            teacher-paced session state.
          </CardContent>
        </Card>
      ) : null}
    </AppShell>
  )
}
