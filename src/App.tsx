import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { HomePage } from './pages/HomePage'
import { TeacherLoginPage } from './pages/teacher/TeacherLoginPage'
import { TeacherDashboardPage } from './pages/teacher/TeacherDashboardPage'
import { CommandCenterPage } from './pages/teacher/CommandCenterPage'
import { LiveMirrorPage } from './pages/teacher/LiveMirrorPage'
import { WhiteboardPage } from './pages/teacher/WhiteboardPage'
import { ObserversPage } from './pages/teacher/ObserversPage'
import { PresentationPage } from './pages/teacher/PresentationPage'
import { LearningImpactPage } from './pages/teacher/LearningImpactPage'
import { AwardsPage } from './pages/teacher/AwardsPage'
import { ReportsPage } from './pages/teacher/ReportsPage'
import { LeaderboardPage } from './pages/teacher/LeaderboardPage'
import { ContentStudioPage } from './pages/teacher/ContentStudioPage'
import { TeacherPlaceholderPage } from './pages/teacher/TeacherPlaceholderPage'
import { StudentJoinPage } from './pages/student/StudentJoinPage'
import { StudentLobbyPage } from './pages/student/StudentLobbyPage'
import { StudentLiveLessonPage } from './pages/student/StudentLiveLessonPage'
import { AssessmentPage } from './pages/student/AssessmentPage'
import { PassportPage } from './pages/student/PassportPage'
import { ObserverJoinPage } from './pages/observer/ObserverJoinPage'
import { ObserverPortalPage } from './pages/observer/ObserverPortalPage'
import { SetupRequiredPage } from './pages/SetupRequiredPage'
import { AuthBootstrap } from './components/auth/AuthBootstrap'
import { ErrorBoundary } from './components/system/ErrorBoundary'

export default function App() {
  return (
    <HashRouter>
      <AuthBootstrap />
      <ErrorBoundary label="Routes">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/setup" element={<SetupRequiredPage />} />

        <Route path="/teacher/login" element={<TeacherLoginPage />} />
        <Route path="/teacher" element={<TeacherDashboardPage />} />
        <Route path="/teacher/command" element={<CommandCenterPage />} />
        <Route path="/teacher/mirror" element={<LiveMirrorPage />} />
        <Route path="/teacher/whiteboard" element={<WhiteboardPage />} />
        <Route path="/teacher/observers" element={<ObserversPage />} />
        <Route path="/teacher/presentation" element={<PresentationPage />} />
        <Route
          path="/teacher/students"
          element={<TeacherPlaceholderPage title="Students & Teams" />}
        />
        <Route path="/teacher/content-studio" element={<ContentStudioPage />} />
        <Route
          path="/teacher/settings"
          element={<ContentStudioPage />}
        />
        <Route path="/teacher/analytics" element={<LearningImpactPage />} />
        <Route path="/teacher/awards" element={<AwardsPage />} />
        <Route path="/teacher/reports" element={<ReportsPage />} />
        <Route path="/teacher/leaderboard" element={<LeaderboardPage />} />

        <Route path="/student/join" element={<StudentJoinPage />} />
        <Route path="/student/lobby" element={<StudentLobbyPage />} />
        <Route path="/student/live" element={<StudentLiveLessonPage />} />
        {/* Legacy mission / activity URLs redirect into the teacher-led live engine */}
        <Route path="/student/mission" element={<Navigate to="/student/live" replace />} />
        <Route path="/student/assessment/:type" element={<AssessmentPage />} />
        <Route path="/student/passport" element={<PassportPage />} />
        <Route path="/student/whiteboard" element={<Navigate to="/student/live" replace />} />
        <Route path="/student/activities/:stageId" element={<Navigate to="/student/live" replace />} />

        <Route path="/observer/join" element={<ObserverJoinPage />} />
        <Route path="/observer/session/:sessionId" element={<ObserverPortalPage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </ErrorBoundary>
    </HashRouter>
  )
}
