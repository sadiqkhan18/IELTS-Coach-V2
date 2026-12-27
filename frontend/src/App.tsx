import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { ProtectedRoute } from './components/ProtectedRoute'
import { ApprovedAppShell as AppShell } from './components/ApprovedAppShell'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { useBackendHealth } from './hooks/useBackendHealth'

const DashboardEvidencePage = lazy(() => import('./pages/DashboardCompactPage').then((module) => ({ default: module.DashboardCompactPage })))
const PracticeHubRedesignPage = lazy(() => import('./pages/PracticeHubRedesignPage').then((module) => ({ default: module.PracticeHubRedesignPage })))
const PracticeSessionExperiencePage = lazy(() => import('./pages/PracticeSessionExperiencePage').then((module) => ({ default: module.PracticeSessionExperiencePage })))
const PracticeResultExperiencePage = lazy(() => import('./pages/PracticeResultExperiencePage').then((module) => ({ default: module.PracticeResultExperiencePage })))
const SpeechStudioRedesignPage = lazy(() => import('./pages/SpeechStudioRedesignPage').then((module) => ({ default: module.SpeechStudioRedesignPage })))
const SpeechAnalyticsRedesignPage = lazy(() => import('./pages/SpeechAnalyticsRedesignPage').then((module) => ({ default: module.SpeechAnalyticsRedesignPage })))
const SpeakingExaminerPage = lazy(() => import('./pages/SpeakingExaminerPage').then((module) => ({ default: module.SpeakingExaminerPage })))
const SpeakingVoiceExaminerRedesignPage = lazy(() => import('./pages/SpeakingVoiceExaminerRedesignPage').then((module) => ({ default: module.SpeakingVoiceExaminerRedesignPage })))
const SpeakingMockWorkspacePage = lazy(() => import('./pages/SpeakingMockWorkspacePage').then((module) => ({ default: module.SpeakingMockWorkspacePage })))
const ListeningExaminerRedesignPage = lazy(() => import('./pages/ListeningExaminerRedesignPage').then((module) => ({ default: module.ListeningExaminerRedesignPage })))
const ListeningMockExperienceRedesignPage = lazy(() => import('./pages/ListeningMockExperienceRedesignPage').then((module) => ({ default: module.ListeningMockExperienceRedesignPage })))
const AdvancedListeningWorkspacePage = lazy(() => import('./pages/AdvancedListeningWorkspacePage').then((module) => ({ default: module.AdvancedListeningWorkspacePage })))
const PronunciationLabRedesignPage = lazy(() => import('./pages/PronunciationLabRedesignPage').then((module) => ({ default: module.PronunciationLabRedesignPage })))
const PhonemePracticePage = lazy(() => import('./pages/PhonemePracticePage').then((module) => ({ default: module.PhonemePracticePage })))
const GrammarVocabularyPage = lazy(() => import('./pages/GrammarVocabularyPage').then((module) => ({ default: module.GrammarVocabularyPage })))
const LearningPlanRedesignPage = lazy(() => import('./pages/LearningPlanRedesignPage').then((module) => ({ default: module.LearningPlanRedesignPage })))
const DiagnosticRedesignPage = lazy(() => import('./pages/DiagnosticRedesignPage').then((module) => ({ default: module.DiagnosticRedesignPage })))
const ProfilePreferencesRedesignPage = lazy(() => import('./pages/ProfilePreferencesRedesignPage').then((module) => ({ default: module.ProfilePreferencesRedesignPage })))
const WritingWorkspaceRedesignPage = lazy(() => import('./pages/WritingWorkspaceRedesignPage').then((module) => ({ default: module.WritingWorkspaceRedesignPage })))
const WritingMockWorkspacePage = lazy(() => import('./pages/WritingMockWorkspacePage').then((module) => ({ default: module.WritingMockWorkspacePage })))
const AdvancedReadAloudCoachPage = lazy(() => import('./pages/AdvancedReadAloudCoachPage').then((module) => ({ default: module.AdvancedReadAloudCoachPage })))
const AdvancedReadingWorkspacePage = lazy(() => import('./pages/AdvancedReadingWorkspacePage').then((module) => ({ default: module.AdvancedReadingWorkspacePage })))
const AITutorRedesignPage = lazy(() => import('./pages/AITutorRedesignPage').then((module) => ({ default: module.AITutorRedesignPage })))
const MockExamHubPage = lazy(() => import('./pages/MockExamHubPage').then((module) => ({ default: module.MockExamHubPage })))
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((module) => ({ default: module.HistoryPage })))
const MLResearchAnalyticsPage = lazy(() => import('./pages/MLResearchAnalyticsPage').then((module) => ({ default: module.MLResearchAnalyticsPage })))
const VocabularyBuilderPage = lazy(() => import('./pages/VocabularyBuilderPage').then((module) => ({ default: module.VocabularyBuilderPage })))
const LibraryPage = lazy(() => import('./pages/LibraryPage').then((module) => ({ default: module.LibraryPage })))
const LibraryReaderPage = lazy(() => import('./pages/LibraryReaderPage').then((module) => ({ default: module.LibraryReaderPage })))

function App() {
  const { status, health } = useBackendHealth()

  return (
    <BrowserRouter>
      <Suspense fallback={<div className="min-h-screen bg-[var(--shell-background)] p-8 text-sm font-semibold text-[var(--shell-muted)]">Loading workspace...</div>}>
        <Routes>
          <Route path="/" element={<LandingPage status={status} health={health} />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardEvidencePage />} />
            <Route path="/practice" element={<PracticeHubRedesignPage />} />
            <Route path="/practice/:activityId" element={<PracticeSessionExperiencePage />} />
            <Route path="/practice/results/:sessionId" element={<PracticeResultExperiencePage />} />
            <Route path="/grammar" element={<Navigate to="/grammar-vocabulary?tab=grammar" replace />} />
            <Route path="/grammar-vocabulary" element={<GrammarVocabularyPage />} />
            <Route path="/vocabulary" element={<Navigate to="/grammar-vocabulary?tab=vocabulary" replace />} />
            <Route path="/speech" element={<SpeechStudioRedesignPage />} />
            <Route path="/speech/analytics" element={<SpeechAnalyticsRedesignPage />} />
            <Route path="/speaking" element={<SpeakingVoiceExaminerRedesignPage />} />
            <Route path="/speaking/mock" element={<SpeakingMockWorkspacePage />} />
            <Route path="/speaking/text" element={<SpeakingExaminerPage />} />
            <Route path="/listening" element={<AdvancedListeningWorkspacePage />} />
            <Route path="/listening/modules" element={<ListeningExaminerRedesignPage />} />
            <Route path="/pronunciation" element={<PronunciationLabRedesignPage />} />
            <Route path="/phonemes" element={<PhonemePracticePage />} />
            <Route path="/learning-plan" element={<LearningPlanRedesignPage />} />
            <Route path="/diagnostic" element={<DiagnosticRedesignPage />} />
            <Route path="/writing" element={<WritingWorkspaceRedesignPage />} />
            <Route path="/writing/mock" element={<WritingMockWorkspacePage />} />
            <Route path="/reading" element={<AdvancedReadingWorkspacePage />} />
            <Route path="/reading/drill" element={<AdvancedReadAloudCoachPage />} />
            <Route path="/profile/preferences" element={<ProfilePreferencesRedesignPage />} />
            <Route path="/tutor" element={<AITutorRedesignPage />} />
            <Route path="/vocabulary" element={<VocabularyBuilderPage />} />
            <Route path="/library/books/:bookId" element={<LibraryReaderPage />} />
            <Route path="/library/reader/:bookId" element={<LibraryReaderPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/mock-exam" element={<MockExamHubPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/mistakes" element={<Navigate to="/history?section=mistakes" replace />} />
            <Route path="/ml-analytics" element={<MLResearchAnalyticsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
