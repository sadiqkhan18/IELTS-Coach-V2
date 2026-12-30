import type { ActivitySupportReport, AdaptivePlan, AlignmentJobResponse, AuthResponse, CloudQuotaStatus, DashboardOverview, DashboardSummary, DiagnosticQuestion, DiagnosticResult, HealthResponse, LibraryAssistantResponse, LibraryBook, LibraryBookmark, LibraryCollection, LibraryDetail, LibraryHighlight, LibraryNote, ListeningAdvancedGrade, ListeningAdvancedTest, ListeningAnswerValue, ListeningGrade, ListeningHistoryItem, ListeningMistake, ListeningMock, ListeningMockGrade, ListeningModule, ListeningTestSummary, MLResearchStatus, MLPrediction, PhonemeLesson, PhonemeProgress, PhonemeQuizResponse, PhonemeSummary, PracticeActivity, PracticeSession, Preferences, PronunciationAssessment, PronunciationEvidence, PronunciationStatus, ReadingGrade, ReadingMistake, ReadingPassage, ReadingReadAloudResponse, ReadingTest, ReadingTestGrade, ReadingWordRetryResponse, SpeakingCatalog, SpeakingExaminerResponse, SpeakingHistoryItem, SpeakingMistake, SpeakingMockComplete, SpeakingPart, SpeechAnalysis, SpeechStatus, TranscriptionResponse, TutorConversation, TutorConversationDetail, TutorLearningSummary, TutorMessage, TutorQuiz, TutorQuizAnswerResult, User, VocabularyCatalogResponse, VocabularyEntry, VocabularyNotebookEntry, VocabularyQuiz, VocabularyQuizResult, VocabularySummary, WritingCatalog, WritingDraftAnalysis, WritingExaminerResponse, WritingMistake, WritingMockResponse, WritingResearchSummary, WritingTaskType, WritingType } from '../types/api'

import type { GrammarSession, GrammarSessionHistory, GrammarSubmitResult, GrammarTopic } from '../types/api'
import { getToken } from './auth'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8001').replace(/\/$/, '')
const DEFAULT_REQUEST_TIMEOUT_MS = 30_000
const AUDIO_REQUEST_TIMEOUT_MS = 120_000
const TUTOR_REQUEST_TIMEOUT_MS = 45_000

async function fetchWithTimeout(input: RequestInfo | URL, options: RequestInit = {}, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)
  const externalSignal = options.signal
  const abortFromCaller = () => controller.abort()
  externalSignal?.addEventListener('abort', abortFromCaller, { once: true })

  try {
    return await fetch(input, { ...options, signal: controller.signal })
  } catch (cause) {
    if (controller.signal.aborted && !externalSignal?.aborted) {
      throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)} seconds. Please try again.`)
    }
    throw cause
  } finally {
    window.clearTimeout(timeoutId)
    externalSignal?.removeEventListener('abort', abortFromCaller)
  }
}

async function uploadMultipart<T>(path: string, formData: FormData, fallbackMessage: string, timeoutMs = AUDIO_REQUEST_TIMEOUT_MS, signal?: AbortSignal): Promise<T> {
  const headers = new Headers()
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetchWithTimeout(`${apiBaseUrl}${path}`, { method: 'POST', headers, body: formData, signal }, timeoutMs)
  const body = await response.json().catch(() => null) as { detail?: string } | null
  if (!response.ok) throw new Error(body?.detail ?? `${fallbackMessage} (${response.status})`)
  return body as T
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetchWithTimeout(`${apiBaseUrl}/health`, { signal })

  if (!response.ok) {
    throw new Error(`Backend returned ${response.status}`)
  }

  return response.json() as Promise<HealthResponse>
}

async function request<T>(path: string, options: RequestInit = {}, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Content-Type', 'application/json')
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetchWithTimeout(`${apiBaseUrl}${path}`, { ...options, headers }, timeoutMs)
  const body = await response.json().catch(() => null) as { detail?: string } | null
  if (!response.ok) throw new Error(body?.detail ?? `Request failed with ${response.status}`)
  return body as T
}

export function register(payload: { full_name: string; email: string; password: string; target_band: number }) {
  return request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(payload) })
}

export function login(payload: { email: string; password: string }) {
  return request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(payload) })
}

export function getProfile() {
  return request<User>('/users/me')
}

export function getVocabularyCatalog(query = '') {
  const params = new URLSearchParams({ limit: '100' })
  if (query.trim()) params.set('query', query.trim())
  return request<VocabularyCatalogResponse>(`/vocabulary/catalog?${params.toString()}`)
}

export function lookupVocabulary(word: string) {
  return request<VocabularyEntry>(`/vocabulary/dictionary/${encodeURIComponent(word)}`)
}

export function getVocabularyNotebook() { return request<VocabularyNotebookEntry[]>('/vocabulary/notebook?limit=100') }
export function getVocabularyDue() { return request<{ entries: VocabularyNotebookEntry[]; total_due: number }>('/vocabulary/review/due?limit=50') }
export function getVocabularySummary() { return request<VocabularySummary>('/vocabulary/summary') }
export function saveVocabulary(payload: { word: string; source_module?: string; source_context?: string; personal_meaning?: string; personal_example?: string }) { return request<VocabularyNotebookEntry>('/vocabulary/notebook', { method: 'POST', body: JSON.stringify(payload) }) }
export function deleteVocabulary(id: number) { return request<void>(`/vocabulary/notebook/${id}`, { method: 'DELETE' }) }
export function reviewVocabulary(id: number, response: 'again' | 'hard' | 'good' | 'easy', clientReviewId: string) { return request(`/vocabulary/notebook/${id}/review`, { method: 'POST', body: JSON.stringify({ response, client_review_id: clientReviewId }) }) }
export function createVocabularyQuiz(payload: { topic?: string; quiz_kind?: 'meaning' | 'multiple_choice'; length?: number }) { return request<VocabularyQuiz>('/vocabulary/quiz', { method: 'POST', body: JSON.stringify(payload) }) }
export function answerVocabularyQuiz(id: number, answers: Record<string, string>) { return request<VocabularyQuizResult>(`/vocabulary/quiz/${id}/answer`, { method: 'POST', body: JSON.stringify({ answers }) }) }

export function getLibraryBooks(filters: { query?: string; category?: string; source?: string } = {}) {
  const params = new URLSearchParams({ limit: '100' })
  Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value) })
  return request<LibraryBook[]>(`/library/books?${params.toString()}`)
}
export function getLibraryBook(bookId: number) { return request<LibraryDetail>(`/library/books/${bookId}`) }
export async function fetchLibraryPdf(bookId: number, signal?: AbortSignal) {
  const token = getToken()
  const headers = new Headers(); if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetchWithTimeout(`${apiBaseUrl}/library/books/${bookId}/pdf`, { headers, signal }, 60_000)
  if (!response.ok) throw new Error(`Unable to open PDF (${response.status})`)
  return response.blob()
}
export function updateLibraryProgress(bookId: number, payload: { page_number: number; zoom_percent: number; reading_status: 'not_started' | 'reading' | 'completed'; client_sequence: number; last_position?: Record<string, unknown> }) { return request<LibraryBook['progress']>(`/library/books/${bookId}/progress`, { method: 'PUT', body: JSON.stringify(payload) }) }
export function createLibraryBookmark(bookId: number, pageNumber: number, name: string) { return request<LibraryBookmark>(`/library/books/${bookId}/bookmarks`, { method: 'POST', body: JSON.stringify({ page_number: pageNumber, name }) }) }
export function deleteLibraryBookmark(id: number) { return request<void>(`/library/bookmarks/${id}`, { method: 'DELETE' }) }
export function createLibraryHighlight(bookId: number, payload: { page_number: number; selected_text: string; text_start?: number; text_end?: number; color?: string; note?: string }) { return request<LibraryHighlight>(`/library/books/${bookId}/highlights`, { method: 'POST', body: JSON.stringify(payload) }) }
export function createLibraryNote(bookId: number, pageNumber: number, content: string) { return request<LibraryNote>(`/library/books/${bookId}/notes`, { method: 'POST', body: JSON.stringify({ page_number: pageNumber, content }) }) }
export function saveLibraryWord(bookId: number, pageNumber: number, word: string, sourceContext: string) { return request<VocabularyNotebookEntry>(`/library/books/${bookId}/save-word`, { method: 'POST', body: JSON.stringify({ page_number: pageNumber, word, source_context: sourceContext }) }) }
export function assistLibraryText(bookId: number, pageNumber: number, action: string, selectedText: string) { const form = new FormData(); form.append('page_number', String(pageNumber)); form.append('action', action); form.append('selected_text', selectedText); return uploadMultipart<LibraryAssistantResponse>(`/library/books/${bookId}/assist`, form, 'Reading assistant failed') }
export function getLibraryCollections() { return request<LibraryCollection[]>('/library/collections') }
export function createLibraryCollection(name: string) { return request<LibraryCollection>('/library/collections', { method: 'POST', body: JSON.stringify({ name }) }) }
export function addBookToLibraryCollection(collectionId: number, bookId: number) { return request<LibraryCollection>(`/library/collections/${collectionId}/books`, { method: 'POST', body: JSON.stringify({ book_id: bookId }) }) }
export function uploadLibraryBook(file: File, metadata: { title: string; author: string; category: string; description: string; rights_confirmed: boolean }) { const form = new FormData(); form.append('file', file); Object.entries(metadata).forEach(([key, value]) => form.append(key, String(value))); return uploadMultipart<LibraryBook>('/library/books/upload', form, 'Library upload failed', 120_000) }
export function deleteLibraryBook(bookId: number) { return request<void>(`/library/books/${bookId}`, { method: 'DELETE' }) }

export function getPreferences() {
  return request<Preferences>('/users/me/preferences')
}

export function updatePreferences(payload: Preferences) {
  return request<Preferences>('/users/me/preferences', { method: 'PATCH', body: JSON.stringify(payload) })
}

export function getCloudQuota() {
  return request<CloudQuotaStatus>('/ai/quota')
}

export function getDiagnosticQuestions() {
  return request<DiagnosticQuestion[]>('/diagnostic/questions')
}

export function submitDiagnostic(answers: Record<string, string>) {
  return request<DiagnosticResult>('/diagnostic/submit', { method: 'POST', body: JSON.stringify({ answers }) })
}

export function updateProfile(payload: { full_name?: string; target_band?: number }) {
  return request<User>('/users/me', { method: 'PATCH', body: JSON.stringify(payload) })
}

export function getDashboardSummary() {
  return request<DashboardSummary>('/dashboard/summary')
}

export function getDashboardOverview(window: 'today' | 'week' | '30d' | 'all' = 'week') {
  return request<DashboardOverview>(`/dashboard/overview?window=${window}`)
}

export function getMistakeNotebook(params: { skill?: string; reviewed?: boolean; category?: string } = {}) {
  const query = new URLSearchParams()
  if (params.skill) query.set('skill', params.skill)
  if (params.category) query.set('category', params.category)
  if (params.reviewed !== undefined) query.set('reviewed', String(params.reviewed))
  return request<import('../types/api').MistakeNotebookResponse>(`/mistakes${query.toString() ? `?${query}` : ''}`)
}

export function markMistakeReviewed(id: string) {
  return request<import('../types/api').MistakeRecord>(`/mistakes/${encodeURIComponent(id)}/reviewed`, { method: 'PATCH' })
}

export function getMLResearchStatus() {
  return request<MLResearchStatus>('/ml/research')
}

export function getLearningSupportReport(cutoffAt: string) {
  return request<ActivitySupportReport>(`/learning-support/report?cutoff_at=${encodeURIComponent(cutoffAt)}`)
}

export function getWritingResearchStatus() {
  return request<WritingResearchSummary>('/writing/research')
}

export function inferEarlyWarningResearch(features: Record<string, number>) {
  return request<import('../types/api').ResearchInferenceResponse>('/ml/research/early-warning/infer', { method: 'POST', body: JSON.stringify({ features }) })
}

export function inferPronunciationResearch(embedding: number[], basePhoneme: string, durationSeconds: number) {
  return request<import('../types/api').ResearchInferenceResponse>('/ml/research/pronunciation/infer', { method: 'POST', body: JSON.stringify({ embedding, base_phoneme: basePhoneme, duration_seconds: durationSeconds }) })
}

export function inferWritingResearch(essay: string, question: string) {
  return request<import('../types/api').ResearchInferenceResponse>('/ml/research/writing/infer', { method: 'POST', body: JSON.stringify({ essay, question }) }, 45_000)
}

export function getAdaptivePlan(options: { examDate?: string; dailyMinutes?: number; includeAi?: boolean } = {}) {
  const params = new URLSearchParams()
  if (options.examDate) params.set('exam_date', options.examDate)
  if (options.dailyMinutes) params.set('daily_minutes', String(options.dailyMinutes))
  if (options.includeAi) params.set('include_ai', 'true')
  return request<AdaptivePlan>(`/adaptive/plan${params.toString() ? `?${params.toString()}` : ''}`)
}

export function getTutorConversations() {
  return request<TutorConversation[]>('/tutor/conversations')
}

export function createTutorConversation(payload: { title?: string; personalization_enabled?: boolean } = {}) {
  return request<TutorConversation>('/tutor/conversations', { method: 'POST', body: JSON.stringify(payload) })
}

export function getTutorConversation(conversationId: number) {
  return request<TutorConversationDetail>(`/tutor/conversations/${conversationId}`)
}

export function deleteTutorConversation(conversationId: number) {
  return request<void>(`/tutor/conversations/${conversationId}`, { method: 'DELETE' })
}

export function sendTutorMessage(conversationId: number, content: string, personalizationEnabled?: boolean, correctionPreference: 'immediate' | 'gentle' | 'end_of_session' | 'conversation_only' = 'gentle', signal?: AbortSignal) {
  return request<TutorMessage>(`/tutor/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ content, personalization_enabled: personalizationEnabled, correction_preference: correctionPreference }), signal }, TUTOR_REQUEST_TIMEOUT_MS)
}

export function getTutorDailySummary() {
  return request<TutorLearningSummary>('/tutor/summaries/daily')
}

export function getTutorWeeklySummary() {
  return request<TutorLearningSummary>('/tutor/summaries/weekly')
}

export async function synthesizeTutorSpeech(text: string): Promise<Blob> {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetchWithTimeout(`${apiBaseUrl}/speech/synthesize`, { method: 'POST', headers, body: JSON.stringify({ text }) }, AUDIO_REQUEST_TIMEOUT_MS)
  if (!response.ok) throw new Error(`Speech synthesis failed (${response.status})`)
  return response.blob()
}

export function createTutorQuiz(conversationId: number, topic: string) {
  return request<{ message_id: number; quiz: TutorQuiz }>(`/tutor/conversations/${conversationId}/quiz`, { method: 'POST', body: JSON.stringify({ topic, kind: 'mcq' }) })
}

export function answerTutorQuiz(messageId: number, answers: Record<string, string>) {
  return request<TutorQuizAnswerResult>(`/tutor/messages/${messageId}/quiz-answer`, { method: 'POST', body: JSON.stringify({ answers }) })
}

export function confirmTutorAction(action: string, confirmed: boolean, value?: number) {
  return request<{ applied: boolean; message: string; action: string }>('/tutor/actions/confirm', { method: 'POST', body: JSON.stringify({ action, confirmed, value }) })
}

export function getPracticeSessions(skill?: string, limit = 50) {
  return request<PracticeSession[]>(`/practice/sessions?limit=${limit}${skill ? `&skill=${encodeURIComponent(skill)}` : ''}`)
}

export function createPracticeSession(payload: { skill: string; activity_id?: string; score: number | null; duration_seconds: number; response_text?: string }) {
  return request<PracticeSession>('/practice/sessions', { method: 'POST', body: JSON.stringify(payload) })
}

export function getPracticeActivities(skill?: string) {
  return request<PracticeActivity[]>(`/practice/activities${skill ? `?skill=${encodeURIComponent(skill)}` : ''}`)
}

export function getPracticeActivity(activityId: string) {
  return request<PracticeActivity>(`/practice/activities/${encodeURIComponent(activityId)}`)
}

export function getPracticeSession(sessionId: string) {
  return request<PracticeSession>(`/practice/sessions/${encodeURIComponent(sessionId)}`)
}

export function getGrammarTopics() { return request<GrammarTopic[]>('/grammar/topics') }
export function startGrammarSession(payload: { topic: string; difficulty: 'basic' | 'intermediate' | 'advanced'; question_limit?: number }) { return request<GrammarSession>('/grammar/sessions', { method: 'POST', body: JSON.stringify(payload) }) }
export function submitGrammarSession(sessionId: number, payload: { answers: Record<string, string>; duration_seconds: number }) { return request<GrammarSubmitResult>(`/grammar/sessions/${sessionId}/submit`, { method: 'POST', body: JSON.stringify(payload) }) }
export function retryGrammarSession(sessionId: number) { return request<GrammarSession>(`/grammar/sessions/${sessionId}/retry`, { method: 'POST' }) }
export function getGrammarSessions() { return request<GrammarSessionHistory[]>('/grammar/sessions?limit=20') }

export function evaluateWriting(payload: { task_type: WritingTaskType; writing_type?: WritingType; prompt: string; response_text: string; duration_seconds: number; attempt_id?: string; practice_mode?: boolean }) {
  return request<WritingExaminerResponse>('/writing/evaluate', { method: 'POST', body: JSON.stringify(payload) })
}

export function getWritingCatalog() {
  return request<WritingCatalog>('/writing/catalog')
}

export function getWritingMistakes() {
  return request<WritingMistake[]>('/writing/mistakes')
}

export function saveWritingVocabulary(word: string, context: string) {
  return request<{ id: number; word: string; context: string; state: 'saved' }>('/writing/vocabulary', { method: 'POST', body: JSON.stringify({ word, context }) })
}

export function analyzeWritingDraft(payload: { task_type: WritingTaskType; writing_type: WritingType; prompt: string; response_text: string; revision: number; include_estimate?: boolean }, signal?: AbortSignal) {
  return request<WritingDraftAnalysis>('/writing/analyze-draft', { method: 'POST', body: JSON.stringify(payload), signal })
}

export function evaluateWritingMock(payload: { writing_type?: WritingType; task1: { prompt: string; response_text: string }; task2: { prompt: string; response_text: string }; duration_seconds: number }) {
  return request<WritingMockResponse>('/writing/mock/evaluate', { method: 'POST', body: JSON.stringify(payload) })
}

export function getSpeakingParts() {
  return request<SpeakingPart[]>('/modules/speaking')
}

export function getSpeakingCatalog() {
  return request<SpeakingCatalog>('/speaking/catalog')
}

export async function evaluateSpeakingAudio(part: number, prompt: string, file: File): Promise<SpeakingExaminerResponse> {
  const formData = new FormData()
  formData.append('part', String(part))
  formData.append('prompt', prompt)
  formData.append('file', file)
  return uploadMultipart<SpeakingExaminerResponse>('/speaking/evaluate', formData, 'Speaking evaluation failed')
}

export async function evaluateSpeakingText(part: number, prompt: string, transcript: string): Promise<SpeakingExaminerResponse> {
  const formData = new FormData()
  formData.append('part', String(part))
  formData.append('prompt', prompt)
  formData.append('transcript', transcript)
  return uploadMultipart<SpeakingExaminerResponse>('/speaking/evaluate-text', formData, 'Text fallback evaluation failed')
}

export function getSpeakingHistory() {
  return request<SpeakingHistoryItem[]>('/speaking/history')
}

export function reanalyzeSpeakingSession(sessionId: number) {
  return request<SpeakingExaminerResponse>(`/speaking/history/${sessionId}/reanalyze`, { method: 'POST' })
}

export function getSpeakingMistakes() {
  return request<SpeakingMistake[]>('/speaking/mistakes')
}

export function completeSpeakingMock(payload: { turns: Array<{ part: 1 | 2 | 3; prompt: string; transcript: string; evidence_mode: 'audio' | 'text'; session_id: number | null; score: number | null }>; duration_seconds: number; attempt_id: string }) {
  return request<SpeakingMockComplete>('/speaking/mock/complete', { method: 'POST', body: JSON.stringify(payload) })
}

export function saveSpeakingDifficultWord(sessionId: number, word: string, context: string) {
  return request<SpeakingMistake>('/speaking/mistakes', { method: 'POST', body: JSON.stringify({ session_id: sessionId, word, context }) })
}

export async function getSpeakingRecording(sessionId: number): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/speaking/history/${sessionId}/recording`, { headers: { Authorization: `Bearer ${getToken() ?? ''}` } })
  if (!response.ok) throw new Error(`Recording unavailable (${response.status})`)
  return response.blob()
}

export function getListeningModules() {
  return request<ListeningModule[]>('/modules/listening')
}

export function getListeningMock() {
  return request<ListeningMock>('/modules/listening/mock')
}

export function getListeningTests() {
  return request<ListeningTestSummary[]>('/modules/listening/tests')
}

export function getListeningTest(testId: string) {
  return request<ListeningAdvancedTest>(`/modules/listening/tests/${encodeURIComponent(testId)}`)
}

export function getListeningHistory() {
  return request<ListeningHistoryItem[]>('/modules/listening/history')
}

export function getListeningMistakes() {
  return request<ListeningMistake[]>('/modules/listening/mistakes')
}

export function gradeListeningTest(testId: string, answers: Record<string, ListeningAnswerValue>, durationSeconds: number, attemptId: string) {
  return request<ListeningAdvancedGrade>(`/modules/listening/tests/${encodeURIComponent(testId)}/grade`, {
    method: 'POST',
    body: JSON.stringify({ test_id: testId, answers, duration_seconds: durationSeconds, mode: 'mock', attempt_id: attemptId }),
  })
}

export function getListeningTestPlaybackText(testId: string, sectionId: string) {
  return request<{ text: string; synthetic_voice: boolean; security_note: string }>(`/modules/listening/tests/${encodeURIComponent(testId)}/sections/${encodeURIComponent(sectionId)}/playback-text`)
}

export function gradeListeningMock(answers: Record<string, string>, durationSeconds: number) {
  return request<ListeningMockGrade>('/modules/listening/mock/grade', {
    method: 'POST',
    body: JSON.stringify({ answers, duration_seconds: durationSeconds, mode: 'mock' }),
  })
}

export function getReadingPassages(track?: 'academic' | 'general_training') {
  return request<ReadingPassage[]>(`/reading/passages${track ? `?track=${track}` : ''}`)
}

export function getReadingTest(mode: 'practice' | 'mock' = 'practice', track: 'academic' | 'general_training' = 'academic') {
  return request<ReadingTest>(`/reading/tests/${track === 'academic' ? 'academic' : 'general-training'}?mode=${mode}`)
}

export function gradeReadingTest(answers: Record<string, string>, durationSeconds: number, mode: 'practice' | 'mock', track: 'academic' | 'general_training' = 'academic') {
  return request<ReadingTestGrade>(`/reading/tests/${track === 'academic' ? 'academic' : 'general-training'}/grade`, {
    method: 'POST',
    body: JSON.stringify({ answers, duration_seconds: durationSeconds, mode }),
  })
}

export function gradeReading(passageId: string, answers: Record<string, string>, durationSeconds: number, mode: 'practice' | 'mock' = 'practice') {
  return request<ReadingGrade>(`/reading/passages/${encodeURIComponent(passageId)}/grade`, {
    method: 'POST',
    body: JSON.stringify({ answers, duration_seconds: durationSeconds, mode }),
  })
}

export async function analyzeReadAloud(passageId: string, file: File): Promise<ReadingReadAloudResponse> {
  const formData = new FormData()
  formData.append('file', file)
  return uploadMultipart<ReadingReadAloudResponse>(`/reading/passages/${encodeURIComponent(passageId)}/read-aloud`, formData, 'Read-aloud analysis failed', 45_000)
}

export async function retryReadingWord(passageId: string, expectedWord: string, file: File): Promise<ReadingWordRetryResponse> {
  const formData = new FormData()
  formData.append('passage_id', passageId)
  formData.append('expected_word', expectedWord)
  formData.append('file', file)
  return uploadMultipart<ReadingWordRetryResponse>('/reading/word-retry', formData, 'Word retry analysis failed', 30_000)
}

export function getReadingMistakes(limit = 50) {
  return request<ReadingMistake[]>(`/reading/mistakes?limit=${limit}`)
}

export async function getReadAloudRecording(sessionId: number): Promise<Blob> {
  const response = await fetchWithTimeout(`${apiBaseUrl}/reading/read-aloud/${sessionId}/recording`, { headers: { Authorization: `Bearer ${getToken() ?? ''}` } }, 30_000)
  if (!response.ok) throw new Error(`Read-aloud recording unavailable (${response.status})`)
  return response.blob()
}

export function getListeningPlaybackText(moduleId: string) {
  return request<{ text: string }>(`/modules/listening/${encodeURIComponent(moduleId)}/playback-text`)
}

export async function playListeningAudio(moduleId: string): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/modules/listening/${encodeURIComponent(moduleId)}/audio`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${getToken() ?? ''}` },
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null
    throw new Error(body?.detail ?? `Listening audio failed with ${response.status}`)
  }
  return response.blob()
}

export function gradeListening(moduleId: string, answers: Record<string, string>) {
  return request<ListeningGrade>(`/modules/listening/${encodeURIComponent(moduleId)}/grade`, { method: 'POST', body: JSON.stringify({ answers }) })
}

export function getSpeechStatus() {
  return request<SpeechStatus>('/speech/status')
}

export function getAlignmentJob(jobId: string, signal?: AbortSignal) {
  return request<AlignmentJobResponse>(`/speech/alignment/${encodeURIComponent(jobId)}`, { signal })
}

export function cancelAlignmentJob(jobId: string) {
  return request<AlignmentJobResponse>(`/speech/alignment/${encodeURIComponent(jobId)}`, { method: 'DELETE' })
}

export async function transcribeAudio(file: File): Promise<TranscriptionResponse> {
  const formData = new FormData()
  formData.append('file', file)
  return uploadMultipart<TranscriptionResponse>('/speech/transcribe', formData, 'Transcription failed')
}

export async function analyzeSpeech(file: File, referenceText: string): Promise<SpeechAnalysis> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('reference_text', referenceText)
  return uploadMultipart<SpeechAnalysis>('/speech/analyze', formData, 'Speech analysis failed')
}

export function getPronunciationStatus() {
  return request<PronunciationStatus>('/pronunciation/status')
}

export function getPronunciationPracticeCatalogue() {
  return request<PronunciationEvidence>('/pronunciation/catalogue')
}

export function getPhonemeCurriculum() { return request<PhonemeSummary[]>('/phoneme-academy/curriculum') }
export function getPhonemeLesson(lessonId: string) { return request<PhonemeLesson>(`/phoneme-academy/lessons/${encodeURIComponent(lessonId)}`) }
export function getPhonemeProgress() { return request<PhonemeProgress[]>('/phoneme-academy/progress') }
export function savePhonemeProgress(lessonId: string, payload: { status: 'not_started' | 'in_progress' | 'completed'; answered_question_count: number }) {
  return request<PhonemeProgress>(`/phoneme-academy/lessons/${encodeURIComponent(lessonId)}/progress`, { method: 'PUT', body: JSON.stringify(payload) })
}
export function submitPhonemeQuiz(lessonId: string, answers: Record<string, string>, attemptId: string) {
  return request<PhonemeQuizResponse>(`/phoneme-academy/lessons/${encodeURIComponent(lessonId)}/quiz`, { method: 'POST', body: JSON.stringify({ answers, attempt_id: attemptId }) })
}

export async function analyzePronunciation(file: File, referenceText: string, referenceVariant: 'british' | 'american'): Promise<PronunciationAssessment> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('reference_text', referenceText)
  formData.append('reference_variant', referenceVariant)
  return uploadMultipart<PronunciationAssessment>('/pronunciation/analyze', formData, 'Pronunciation analysis failed')
}

export async function getPronunciationRecording(sessionId: number): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/pronunciation/history/${sessionId}/recording`, { headers: { Authorization: `Bearer ${getToken() ?? ''}` } })
  if (!response.ok) throw new Error(`Pronunciation recording unavailable (${response.status})`)
  return response.blob()
}

export async function synthesizeSpeech(text: string): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/speech/synthesize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() ?? ''}` },
    body: JSON.stringify({ text }),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null
    throw new Error(body?.detail ?? `Speech synthesis failed with ${response.status}`)
  }
  return response.blob()
}

export function getMLPrediction(skill: 'speaking' | 'writing' | 'reading' | 'listening' = 'speaking') {
  return request<MLPrediction>(`/ml/predict?skill=${skill}`)
}
