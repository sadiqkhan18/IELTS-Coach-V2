export interface HealthResponse {
  status: 'ok' | string
  service: string
  message: string
  version: string
}

export interface User {
  id: number
  email: string
  full_name: string
  target_band: number
  created_at: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: User
}

export interface TutorConversation {
  id: number
  title: string
  personalization_enabled: boolean
  created_at: string
  updated_at: string
}

export interface TutorQuizQuestion {
  id: string
  prompt: string
  options: string[]
  explanation?: string
}

export interface TutorQuiz {
  title: string
  topic: string
  questions: TutorQuizQuestion[]
}

export interface TutorCorrection {
  issue_id: string
  original: string
  suggestion: string
  natural_alternative?: string
  category: string
  explanation: string
  explanation_urdu: string
  roman_urdu_explanation?: string
  start: number
  end: number
  confidence: string
  source: string
  uncertainty: string | null
}

export interface TutorMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  tool_names: string[]
  sources: Array<Record<string, unknown>>
  actions: Array<{ action: string; label: string; value?: number; requires_confirmation?: boolean }>
  quiz: TutorQuiz | null
  corrections?: TutorCorrection[]
  mode?: string
  provider?: string
  uncertainty?: string | null
  timings_ms?: Record<string, number>
  created_at: string
}

export interface TutorConversationDetail extends TutorConversation {
  messages: TutorMessage[]
}

export interface TutorQuizAnswerResult {
  score: number
  total: number
  results: Array<{ question_id: string; correct: boolean; selected?: string; explanation: string }>
}

export interface TutorLearningSummary {
  period: 'today' | 'yesterday' | 'week'
  timezone: string
  start: string
  end: string
  total_activities: number
  total_mistakes: number
  skills: Record<string, { practiced: boolean; attempts: number; mistake_count: number; scores: Array<number | null>; mistakes: Array<Record<string, unknown>> }>
  message: string
}

export type SkillName = 'speaking' | 'writing' | 'reading' | 'listening'

export interface SkillProgress {
  skill: SkillName
  sessions: number
  average_score: number | null
  activity_events?: number
  active_time_seconds?: number
}

export interface DashboardSummary {
  user_name: string
  target_band: number
  total_sessions: number
  average_score: number | null
  skill_progress: SkillProgress[]
  active_time_seconds: number
  active_days_last_7: number
  current_streak_days: number
  total_activity_events: number
}

export interface DashboardScorePoint { score: number; completed_at: string; label: string; series_key: string; source_session_id: number }
export interface DashboardSkillCard { skill: SkillName; latest_score: number | null; latest_score_label: string | null; latest_completed_at: string | null; assessment_count: number; activity_events: number; active_time_seconds: number; target_band: number; score_points: DashboardScorePoint[]; weaknesses: string[]; recommendation_title: string; recommendation_reason: string; recommendation_route: string }
export interface DashboardActivityPoint { date: string; event_count: number; completed_assessments: number; active_minutes: number }
export interface DashboardAssessment { id: number; skill: SkillName; title: string; source: string; assessment_status: string; score: number | null; score_label: string; completed_at: string; route: string }
export interface DashboardOverview { user_name: string; greeting: string; target_band: number; timezone: string; window: 'today' | 'week' | '30d' | 'all'; window_start: string; daily: { activities_completed: number; skills_practised: string[]; mistakes_recorded: number; vocabulary_reviews_completed: number; reading_pages_visited: number; has_activity: boolean }; skill_cards: DashboardSkillCard[]; activity_series: DashboardActivityPoint[]; recent_assessments: DashboardAssessment[]; vocabulary: { total_saved: number; due_count: number; learning_count: number; mastered_count: number; accuracy: number | null; reviewed_count: number; review_route: string }; library: { book_id: number | null; title: string | null; last_page: number | null; page_count: number | null; progress_percent: number | null; saved_word_count: number; bookmark_count: number; reader_route: string | null }; tutor: { conversation_id: number | null; title: string | null; last_updated_at: string | null; tutor_route: string }; recommendations: { title: string; reason: string; route: string; duration_minutes: number; source: 'rule_based' | 'validated_model' }[]; mistakes_route: string; history_route: string; ml_route: string }
export interface MistakeRecord { id: string; skill: string; category: string; evidence: string; correction: string; explanation: string; source_label: string; occurred_at: string; source_session_id: number | null; source_route: string; reviewed: boolean; recurring_count: number; recording_url: string | null }
export interface MistakeNotebookResponse { items: MistakeRecord[]; total: number; unresolved_count: number; recurring_count: number }
export interface MLResearchModel { name: string; status: string; dataset: string; target: string; metrics: Record<string, number | string | null>; limitations: string[] }
export interface MLResearchSection { title: string; status: string; dataset: string; target: string; models: MLResearchModel[]; metrics: Record<string, number | string | boolean | null>; limitations: string[] }
export interface MLResearchStatus { production_capability: string; production_message: string; algorithms: { name: string; task: string; purpose: string }[]; gate_reasons: string[]; oulad: MLResearchSection; speechocean762: MLResearchSection; early_warning?: MLResearchSection; pronunciation?: MLResearchSection; writing?: MLResearchSection }
export interface ResearchInferenceResponse { execution_id?: string | null; artifact_sha256?: string | null; model_identifier?: string | null; research_only: boolean; production_activation: boolean; model_version?: string | null; dataset?: string | null; algorithm?: string | null; input_source?: string | null; prediction?: number | null; probability?: number | null; threshold?: number | null; task_type?: string | null; predicted_band?: number | null; native_prediction_0_to_2?: number | null; evidence_status?: string | null; score_range?: Record<string, number> | null; uncertainty_status?: string | null; inference_latency_ms?: number | null; interpretation: string; limitations?: string[] }
export interface ActivitySupportEvidence { source: 'learning_activity_event' | 'practice_session' | 'score_availability'; statement: string; occurred_at: string | null }
export interface ActivitySupportReport { report_id: string; status: 'ON_TRACK' | 'SUPPORT_NEEDED' | 'INSUFFICIENT_EVIDENCE'; cutoff_at: string; cutoff_at_utc: string; cutoff_at_local: string; cutoff_timezone: string; generated_at: string; immutable_cutoff: boolean; eligible_event_count: number; eligible_session_count: number; eligible_scores_count: number; scored_session_count: number; scores_missing_availability_count: number; scores_available_after_cutoff_count: number; activity_only: boolean; active_days_last_14: number; last_activity_at: string | null; concerns: string[]; evidence: ActivitySupportEvidence[]; explanation: string; score_availability_explanation: string; recommended_actions: string[]; score_policy: string; research_only: boolean }
export interface PronunciationPracticeEntry { id: string; symbol: string; ipa: string; instruction: string; practice_words: string[]; practice_sentence: string; contrasting_sounds: string[]; reference_audio_note: string; content_status: string }
export interface PronunciationEvidence { assessment_status: 'NOT_ENOUGH_EVIDENCE'; native_score: null; score_range: null; weakest_phonemes: string[]; general_practice: PronunciationPracticeEntry[]; explanation: string; next_steps: string[]; research_only: boolean; production_activation: boolean; benchmark: Record<string, number | string | boolean | null> }
export interface WritingResearchSummary { task_type: 'task2'; selected_model: string; eligible_examples: number; holdout_rows: number; metrics: Record<string, number | string | null>; baseline_metrics: Record<string, number | string | null>; label_provenance: string; uncertainty_status: 'NOT_VALIDATED'; production_activation: boolean; research_only: boolean; benchmark_sample_available: boolean; limitations: string[] }

export interface SkillInsight {
  skill: SkillName
  sessions: number
  activity_events?: number
  average_score: number | null
  gap_to_target: number | null
  priority: string
  focus: string
}

export interface StudyRecommendation {
  skill: SkillName
  title: string
  reason: string
  duration_minutes: number
  route: string
}

export interface MistakeInsight {
  category: string
  message: string
  occurrences: number
}

export interface AdaptivePlan {
  target_band: number
  current_average: number | null
  target_gap: number | null
  headline: string
  skill_insights: SkillInsight[]
  recommendations: StudyRecommendation[]
  mistake_bank: MistakeInsight[]
  daily_goal_minutes: number
  weekly_goal_minutes: number
  days_until_exam: number | null
  weakest_skills: SkillName[]
  adaptive_difficulty: Record<string, string>
  vocabulary_recommendations: string[]
  grammar_recommendations: string[]
  pronunciation_recommendations: string[]
  spaced_repetition: string[]
  ai_feedback: string | null
  ai_feedback_source: 'qwen3' | 'rule_based'
}

export interface DiagnosticQuestion {
  id: string
  skill: SkillName
  prompt: string
  options: string[]
}

export interface DiagnosticSkillResult {
  skill: SkillName
  correct_answers: number
  total_questions: number
  estimated_band: number | null
}

export interface DiagnosticResult {
  assessment_id: number | null
  overall_band: number
  skill_results: DiagnosticSkillResult[]
  next_focus: SkillName[]
}

export interface Preferences {
  current_level: string | null
  english_variant: 'british' | 'american'
  preferred_study_minutes: number
  timezone: string
  cloud_ai_consent: boolean
  cloud_ai_consent_at: string | null
}

export interface CloudQuotaStatus {
  enabled: boolean
  consented: boolean
  usage_date: string
  request_count: number
  request_limit: number
  audio_seconds: number
  audio_seconds_limit: number
}

export interface PracticeSession {
  id: number
  skill: SkillName
  score: number | null
  duration_seconds: number
  completed_at: string
  response_text: string | null
  feedback: Feedback | null
  assessment_id?: string | null
  assessment_type?: string | null
  criterion_scores?: Record<string, number | null>
  evidence_summary?: string[]
  scoring_method?: string | null
  score_available_at?: string | null
  result_route?: string | null
}

export interface FeedbackCriterion {
  name: string
  score: number | null
  comment: string
}

export interface Feedback {
  overall_band: number | null
  summary: string
  criteria: FeedbackCriterion[]
  strengths: string[]
  improvements: string[]
  grammar_notes: string[]
  vocabulary_notes: string[]
  evaluator_source: string
  rag_sources?: Array<Record<string, unknown>>
  assessment_status?: 'estimated' | 'feedback_only'
  uncertainty?: string
  score_unavailable_reason?: string | null
  read_aloud?: ReadAloudFeedback | null
  speech_analysis?: Record<string, unknown> | null
  details?: Record<string, unknown> | null
  recording_url?: string | null
  part?: number | null
  prompt?: string | null
  assessment_id?: string | null
  assessment_type?: string | null
  scoring_method?: string | null
  score_available_at?: string | null
}

export interface ReadAloudFeedback {
  version: number
  passage_id: string
  passage: string
  transcript: string
  words: AlignedWord[]
  alignment_score: number
  pace_wpm: number
  pause_count: number
  duration_seconds: number | null
  pronunciation: Record<string, unknown>
  transcription_provider: string
  assessment_status: 'feedback_only' | 'alignment_only'
  limitation: string
}

export type WritingTaskType = 'task1' | 'task2'
export type WritingType = 'academic' | 'general'

export interface WritingExaminerResponse {
  task_type: WritingTaskType
  word_count: number
  minimum_words: number
  feedback: Feedback
  session: PracticeSession
}

export interface WritingTaskCatalogItem {
  id: string
  task_type: WritingTaskType
  writing_type: WritingType
  title: string
  prompt: string
  instructions: string[]
  checklist: string[]
  visual_type: string | null
  visual_data: Record<string, unknown> | null
  letter_tone: 'formal' | 'semi-formal' | 'informal' | null
  category: string
  source: string
  license: string
}

export interface WritingCatalog {
  counts: Record<string, number>
  academic_task1: WritingTaskCatalogItem[]
  general_task1: WritingTaskCatalogItem[]
  task2: WritingTaskCatalogItem[]
}

export interface WritingMistake {
  id: number
  session_id: number | null
  task_type: WritingTaskType | null
  category: string
  evidence: string
  correction: string
  explanation: string
  state: string
  occurred_at: string
}

export interface WritingCorrectionCard {
  issue_id?: string | null
  original: string
  suggestion: string
  explanation: string
  category: 'grammar' | 'spelling' | 'phrasing' | 'vocabulary' | 'coherence'
  source?: string
  uncertainty?: string | null
  start: number
  end: number
  revision: number
}

export interface WritingDraftAnalysis {
  task_type: WritingTaskType
  writing_type: WritingType
  analysis_id: string
  revision: number
  offset_encoding: 'unicode_code_points'
  word_count: number
  minimum_words: number
  minimum_reached: boolean
  ready_for_submission: boolean
  annotations: WritingCorrectionCard[]
  suggestions: string[]
  feedback: Feedback | null
}

export interface WritingMockTaskResult {
  word_count: number
  minimum_words: number
  feedback: Feedback
}

export interface WritingMockResponse {
  task1: WritingMockTaskResult
  task2: WritingMockTaskResult
  combined_band: number | null
  combined_feedback: Feedback
  session: PracticeSession
}

export type ReadingQuestionType = 'multiple_choice' | 'true_false_not_given' | 'yes_no_not_given' | 'matching_headings' | 'matching_information' | 'sentence_completion' | 'summary_completion' | 'short_answer'

export interface ReadingQuestion {
  id: string
  question_type: ReadingQuestionType
  prompt: string
  options: string[]
  word_limit: number | null
}

export interface ReadingPassage {
  id: string
  content_version: string
  title: string
  topic: string
  difficulty: string
  track: 'academic' | 'general_training'
  category: string
  source: string
  license: string
  duration_minutes: number
  passage: string
  questions: ReadingQuestion[]
}

export interface ReadingAnswerResult {
  question_id: string
  question_type: ReadingQuestionType
  correct: boolean
  selected_answer: string | null
  correct_answer: string
  evidence: string
  evidence_start?: number | null
  evidence_end?: number | null
  explanation: string
}

export interface ReadingGrade {
  passage_id: string
  session_id: number | null
  mode: 'practice' | 'mock'
  correct_answers: number
  total_questions: number
  percentage: number
  estimated_band: number | null
  results: ReadingAnswerResult[]
}

export interface ReadingTest {
  id: string
  title: string
  track: 'academic' | 'general_training'
  duration_minutes: number
  total_questions: number
  hints_available: boolean
  passages: ReadingPassage[]
}

export interface ReadingTestGrade {
  test_id: string
  track: 'academic' | 'general_training'
  session_id: number | null
  mode: 'practice' | 'mock'
  correct_answers: number
  total_questions: number
  percentage: number
  estimated_band: number | null
  raw_score?: number | null
  accuracy_percentage?: number | null
  scoring_method?: string
  evidence_status?: string
  results: ReadingAnswerResult[]
}

export interface ReadingReadAloudResponse {
  passage_id: string
  session_id: number | null
  assessment_status: 'feedback_only' | 'alignment_only'
  limitation: string
  analysis: SpeechAnalysis
  forced_alignment: ForcedAlignmentEvidence | null
  alignment_job_id: string | null
  recording_url: string | null
}

export interface ReadingWordRetryResponse {
  passage_id: string
  expected_word: string
  recognized_word: string | null
  matched: boolean
  transcription_provider: string
  timing_available: boolean
  timing: { start: number; end: number } | null
  evidence_source: 'groq_whisper' | 'faster_whisper' | 'unavailable'
  limitation: string
}

export interface ReadingMistake {
  id: number
  event_type: 'reading_mistake' | 'reading_word_retry'
  passage_id: string
  question_id: string | null
  reference_word: string | null
  recognized_word: string | null
  category: string
  evidence: Record<string, unknown>
  occurred_at: string
}

export interface AlignmentJobResponse {
  job_id: string
  skill: 'reading' | 'pronunciation' | 'speaking'
  status: 'queued' | 'running' | 'completed' | 'failed' | 'timeout' | 'cancelled' | 'interrupted'
  created_at: string
  updated_at: string
  expires_at: string
  result: ForcedAlignmentEvidence | null
  error: string | null
  cancellation_requested: boolean
}

export interface PracticeActivity {
  id: string
  skill: SkillName | 'grammar'
  title: string
  type: string
  difficulty: string
  duration_minutes: number
  prompt: string
  instructions: string[]
}

export type GrammarDifficulty = 'basic' | 'intermediate' | 'advanced'
export type GrammarQuestionType = 'multiple_choice' | 'fill_blank' | 'correction' | 'selection' | 'transformation'
export interface GrammarQuestion { id: string; topic: string; difficulty: GrammarDifficulty; question_type: GrammarQuestionType; prompt: string; options: string[] }
export interface GrammarTopic { topic: string; question_count: number; difficulties: GrammarDifficulty[] }
export interface GrammarSession { id: number; topic: string; difficulty: GrammarDifficulty; questions: GrammarQuestion[]; total_questions: number; correct_count: number; score_percent: number | null; duration_seconds: number; status: 'started' | 'completed'; created_at: string; completed_at: string | null }
export interface GrammarQuestionResult { question_id: string; student_answer: string; correct: boolean; correct_answer: string; grammar_rule: string; explanation: string; explanation_urdu: string; correct_sentence: string; question_type: GrammarQuestionType }
export interface GrammarSubmitResult { session: GrammarSession; results: GrammarQuestionResult[]; incorrect_question_ids: string[] }
export interface GrammarSessionHistory { id: number; topic: string; difficulty: GrammarDifficulty; total_questions: number; correct_count: number; score_percent: number | null; duration_seconds: number; status: 'started' | 'completed'; created_at: string; completed_at: string | null }

export interface SpeakingPart {
  part: number
  title: string
  preparation_seconds: number
  response_seconds: number
  questions: string[]
  cue_card: string | null
  cue_cards: string[]
  bullet_points: string[]
}

export interface ListeningQuestion {
  id: string
  prompt: string
  options: string[]
}

export interface ListeningModule {
  id: string
  title: string
  accent: string
  duration_minutes: number
  audio_available: boolean
  questions: ListeningQuestion[]
}

export interface ListeningMock {
  id: string
  title: string
  duration_minutes: number
  total_questions: number
  sections: ListeningModule[]
}

export interface ListeningAnswerResult {
  question_id: string
  correct: boolean
  selected_answer: string | null
  correct_answer: string
  explanation: string
}

export interface ListeningGrade {
  module_id: string
  session_id: number | null
  correct_answers: number
  total_questions: number
  percentage: number
  estimated_band: number | null
  results: ListeningAnswerResult[]
}

export interface ListeningMockGrade {
  mock_id: string
  session_id: number | null
  mode: 'mock'
  correct_answers: number
  total_questions: number
  percentage: number
  estimated_band: number | null
  incorrect_answers: number
  unanswered_questions: number
  transcript_by_section: Record<string, string>
  results: ListeningAnswerResult[]
}

export interface ListeningTestSummary {
  id: string
  title: string
  difficulty: string
  duration_minutes: number
  total_questions: number
  section_count: number
  completed_attempts: number
  last_score: number | null
  availability: string
  audio_available: boolean
  audio_note: string
}

export interface ListeningAdvancedQuestion {
  id: string
  number: number
  question_type: string
  prompt: string
  options: string[]
  word_limit: number | null
}

export interface ListeningAdvancedSection {
  id: string
  section_number: number
  title: string
  speaker_context: string
  question_count: number
  audio_available: boolean
  audio_source: string
  audio_license: string
  questions: ListeningAdvancedQuestion[]
}

export interface ListeningAdvancedTest {
  id: string
  title: string
  difficulty: string
  duration_minutes: number
  total_questions: number
  availability: string
  audio_available: boolean
  audio_note: string
  sections: ListeningAdvancedSection[]
}

export type ListeningAnswerValue = string | string[]

export interface ListeningAdvancedAnswerResult {
  question_id: string
  section_id: string
  question_type: string
  correct: boolean
  selected_answer: ListeningAnswerValue | null
  correct_answer: string
  explanation: string
  transcript_evidence: string
  audio_timestamps: { start: number; end: number } | null
}

export interface ListeningSectionPerformance {
  section_id: string
  section_number: number
  correct_answers: number
  total_questions: number
  percentage: number
}

export interface ListeningTypePerformance {
  question_type: string
  correct_answers: number
  total_questions: number
  percentage: number
}

export interface ListeningAdvancedGrade {
  test_id: string
  test_title: string
  session_id: number | null
  mode: 'mock' | 'practice'
  correct_answers: number
  total_questions: number
  incorrect_answers: number
  unanswered_questions: number
  percentage: number
  estimated_band: number | null
  duration_seconds: number
  section_performance: ListeningSectionPerformance[]
  question_type_performance: ListeningTypePerformance[]
  results: ListeningAdvancedAnswerResult[]
  transcript_by_section: Record<string, string>
  assessment_status: 'estimated' | 'practice_accuracy'
  audio_evidence_available: boolean
  raw_score?: number | null
  accuracy_percentage?: number | null
  scoring_method?: string
  evidence_status?: string
}

export interface ListeningMistake {
  id: number
  session_id: number | null
  test_id: string
  section_id: string
  question_id: string
  question_type: string
  student_answer: ListeningAnswerValue | null
  correct_answer: string
  explanation: string
  transcript_evidence: string
  audio_timestamps: { start: number; end: number } | null
  occurred_at: string
}

export interface ListeningHistoryItem {
  session_id: number
  test_id: string
  test_title: string
  score: number | null
  duration_seconds: number
  completed_at: string
  correct_answers: number
  total_questions: number
}

export interface SpeechStatus {
  whisper: { configured: boolean; dependency_available: boolean; model_path: string | null; device: string; compute_type: string }
  piper: { configured: boolean; executable_available: boolean; executable: string; model_path: string | null }
  mfa: { configured: boolean; executable_available: boolean; executable: string; dictionary_path: string | null; acoustic_model_path: string | null; phoneme_alignment_available: boolean }
  wav2vec2?: { dependency_available: boolean; artifact_configured: boolean; production_activation: boolean; live_inference_available: boolean; phoneme_correctness_available: boolean; message: string }
}

export interface TranscriptionResponse {
  text: string
  language: string
  duration_seconds: number | null
  words: Array<{ word: string; start: number; end: number }>
}

export interface AlignedWord {
  id?: string | null
  reference: string | null
  actual: string | null
  reference_surface?: string | null
  actual_surface?: string | null
  status: 'match' | 'mismatch' | 'missing' | 'unexpected' | string
  classification?: 'matched' | 'skipped' | 'repeated' | 'substituted' | 'unexpected' | 'out_of_order' | 'unattempted' | string
  match_kind?: 'exact' | 'accepted_variant' | 'substitution' | 'out_of_order' | 'repeated' | 'extra' | string | null
  reference_index?: number | null
  actual_index?: number | null
  reference_start?: number | null
  reference_end?: number | null
  actual_start?: number | null
  actual_end?: number | null
  timestamp_available?: boolean
  evidence_source?: string
  uncertainty?: string | null
  pronunciation_status?: 'NOT_ENOUGH_EVIDENCE' | string
  pronunciation_confidence?: number | null
  phonemes?: Array<Record<string, unknown>>
}

export interface SpeechAnalysis {
  overall_score: number
  alignment_score: number
  fluency_score: number
  pace_wpm: number
  pause_count: number
  duration_seconds: number | null
  transcript: string
  strengths: string[]
  improvements: string[]
  words: AlignedWord[]
  spoken_word_count?: number
  active_speech_seconds?: number | null
  pause_duration_seconds?: number | null
  transcription_provider?: string
  pronunciation: { method: string; phoneme_level: boolean; message: string; assessment_status?: string; acoustic_evidence_status?: string; phoneme_correctness_available?: boolean }
}

export interface PronunciationStatus {
  capability: 'proxy_only' | 'phoneme_ready_not_activated' | 'phoneme_boundaries_only'
  phoneme_level: boolean
  phoneme_correctness_available: boolean
  message: string
  mfa: Record<string, unknown>
}

export interface AlignmentInterval {
  label: string
  start: number
  end: number
  tier: string
}

export interface ForcedAlignmentEvidence {
  method: 'montreal_forced_aligner'
  alignment_only: boolean
  phoneme_level: boolean
  phoneme_correctness_available: boolean
  words: AlignmentInterval[]
  phonemes: AlignmentInterval[]
  message: string
}

export interface PronunciationAssessment {
  session_id: number | null
  assessment_status: 'proxy' | 'alignment_only' | 'unavailable'
  capability: 'proxy_only' | 'phoneme_boundaries_only'
  reference_variant: 'british' | 'american'
  limitation: string
  analysis: SpeechAnalysis
  forced_alignment: ForcedAlignmentEvidence | null
  alignment_job_id: string | null
  recording_url: string | null
}

export interface PhonemeSummary {
  id: string
  symbol: string
  category: 'consonant' | 'short_vowel' | 'long_vowel' | 'diphthong' | string
  category_label: string
  sound_name: string
  example_words: string[]
}

export interface PhonemeProgress {
  lesson_id: string
  status: 'not_started' | 'in_progress' | 'completed' | string
  answered_question_count: number
  correct_answer_count: number
  attempt_count: number
  latest_accuracy: number | null
  last_practiced_at: string | null
  curriculum_version: string
}

export interface PhonemeLesson extends PhonemeSummary {
  accent: string
  english_explanation: string
  roman_urdu_explanation: string
  spelling_patterns: string[]
  practice_sentences: string[]
  similar_sound: { symbol: string | null; explanation: string } | null
  common_confusion: string
  reference_audio_note: string
  speech_identifier: string | null
  quiz: Array<{ id: string; type: string; prompt: string; options: string[]; answer: string; explanation: string }>
  curriculum_version: string
}

export interface PhonemeQuizResponse {
  lesson_id: string
  attempt_id: string
  total_questions: number
  correct_answers: number
  incorrect_answers: number
  unanswered_questions: number
  accuracy_percent: number
  results: Array<{ question_id: string; selected_answer?: string; correct_answer: string; correct: boolean; explanation: string }>
  progress: PhonemeProgress
}

export interface MLPrediction {
  capability: 'trained' | 'rule_based' | 'insufficient_data'
  skill: SkillName
  predicted_score: number | null
  readiness_probability: number | null
  learner_cluster: number | null
  recommendations: string[]
  message: string
  dataset_hash: string | null
}

export interface SpeakingExaminerResponse {
  part: 1 | 2 | 3
  prompt: string
  session_id: number
  transcript: string
  duration_seconds: number | null
  feedback: Feedback
  speech_analysis: SpeechAnalysis
  details: SpeakingDetailedFeedback
  word_timings: Array<Record<string, unknown>>
  recording_url: string | null
  forced_alignment: ForcedAlignmentEvidence | null
  alignment_job_id: string | null
}

export interface SpeakingDetailedFeedback {
  pronunciation: Record<string, unknown>
  grammar_findings: Array<{ evidence: string; correction: string; source: string; character_start?: number; character_end?: number }>
  fluency: Record<string, unknown>
  filler_words: string[]
  filler_events: Array<Record<string, unknown>>
  speaking_speed_wpm: number
  vocabulary: Record<string, unknown>
  sample_answer: string | null
  sample_answer_status: 'qwen3' | 'groq' | 'unavailable'
  follow_up_questions: string[]
  follow_up_source: 'qwen3' | 'groq' | 'catalog_fallback' | 'unavailable'
  rag_sources: Array<Record<string, unknown>>
  recording_available: boolean
  model_versions: Record<string, string | null>
}

export interface SpeakingHistoryItem {
  session_id: number
  part: 1 | 2 | 3 | null
  prompt: string
  transcript: string
  score: number | null
  duration_seconds: number
  completed_at: string
  recording_url: string | null
  score_unavailable_reason?: string | null
}

export interface SpeakingCatalogItem {
  id: string
  part: 1 | 2 | 3
  topic: string
  difficulty: string
  question_type: string
  prompt: string
  related_cue_card: string | null
  bullet_points: string[]
  preparation_seconds: number
  suggested_response_seconds: number
  source: string
}

export interface SpeakingCatalog {
  part_1_count: number
  part_2_count: number
  part_3_count: number
  part_1: SpeakingCatalogItem[]
  part_2: SpeakingCatalogItem[]
  part_3: SpeakingCatalogItem[]
}

export interface SpeakingMockComplete {
  session_id: number
  turn_count: number
  audio_turns: number
  text_only_turns: number
  duration_seconds: number
  assessment_status: 'estimated' | 'feedback_only'
  available_scoring_criteria: string[]
  pronunciation_status: 'unavailable' | 'alignment_evidence_only'
  mean_coaching_band: number | null
  summary: string
  uncertainty: string
}

export interface SpeakingMistake {
  id: number
  session_id: number | null
  part: number | null
  prompt: string
  category: string
  evidence: string
  correction: string
  character_start: number | null
  character_end: number | null
  occurred_at: string
}

export interface VocabularyEntry {
  word: string
  lemma: string
  definition: string
  urdu_meaning: string
  category: string
  part_of_speech: string
  collocations: string[]
  synonyms: string[]
  antonyms: string[]
  word_family: string[]
  example: string
  source: string
  license: string
  ipa: string | null
  pronunciation_audio: string | null
}

export interface VocabularyCatalogResponse { entries: VocabularyEntry[]; total: number; source: string; license: string }

export interface VocabularyNotebookEntry {
  id: number
  word: string
  sense_key: string
  personal_meaning: string | null
  personal_example: string | null
  tags: string[] | null
  source_module: string
  source_reference: string | null
  source_context: string | null
  review_state: string
  review_count: number
  success_count: number
  incorrect_count: number
  interval_days: number
  saved_at: string
  last_reviewed_at: string | null
  next_due_at: string | null
  dictionary: VocabularyEntry | null
}

export interface VocabularySummary { total_saved: number; new_count: number; learning_count: number; due_count: number; mastered_count: number; reviewed_count: number; accuracy: number | null; saved_today: number }
export interface VocabularyQuizQuestion { id: string; word: string; prompt: string; options: string[] }
export interface VocabularyQuiz { id: number; topic: string; quiz_kind: string; questions: VocabularyQuizQuestion[] }
export interface VocabularyQuizResult { id: number; score: number; total: number; results: Array<{ question_id: string; correct: boolean; selected: string }> }

export interface LibraryProgress { last_page: number; zoom_percent: number; reading_status: string; pages_visited: number[]; progress_percent: number; last_position: Record<string, unknown> | null; last_opened_at: string | null }
export interface LibraryBook { id: number; slug: string; title: string; author: string; description: string; category: string; language: string; difficulty: string | null; edition: string | null; source_url: string | null; license: string; attribution: string | null; page_count: number; file_size_bytes: number; is_shared: boolean; owner_user_id: number | null; progress: LibraryProgress | null }
export interface LibraryBookmark { id: number; book_id: number; page_number: number; name: string; created_at: string }
export interface LibraryHighlight { id: number; book_id: number; page_number: number; selected_text: string; text_start: number | null; text_end: number | null; coordinates: Record<string, unknown> | null; color: string; note: string | null; created_at: string }
export interface LibraryNote { id: number; book_id: number; page_number: number; content: string; created_at: string; updated_at: string }
export interface LibraryDetail extends LibraryBook { bookmarks: LibraryBookmark[]; highlights: LibraryHighlight[]; notes: LibraryNote[] }
export interface LibraryCollection { id: number; name: string; book_ids: number[] }
export interface LibraryAssistantResponse { content: string; provider: string; uncertainty: string | null; source: { book_id: number; page_number: number; selected_text_length: number } }
