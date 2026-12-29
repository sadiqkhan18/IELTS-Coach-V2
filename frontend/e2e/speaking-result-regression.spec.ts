import { expect, test, type Page } from '@playwright/test'

async function register(page: Page) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await page.goto('/register')
  await page.getByLabel('Full name').fill('Speaking Nullable Regression')
  await page.getByLabel('Email address').fill(`speaking-null-${suffix}@example.test`)
  await page.getByLabel('Password').fill(`SpeakingNull-${suffix}-Valid!`)
  await page.getByRole('button', { name: '6.5', exact: true }).click()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
}

const nullableSpeakingResponse = {
  part: 1,
  prompt: 'What do you usually do when you have free time?',
  session_id: 991001,
  transcript: 'I usually read books in the evening.',
  duration_seconds: null,
  feedback: {
    overall_band: null,
    summary: 'Transcript-based coaching feedback is available.',
    criteria: [
      { name: 'Fluency and coherence', score: null, comment: 'Timing evidence is unavailable.' },
      { name: 'Lexical resource', score: 6.0, comment: 'Adequate vocabulary evidence.' },
    ],
    strengths: ['The response is relevant.'],
    improvements: ['Develop the answer with one example.'],
    grammar_notes: [],
    vocabulary_notes: [],
    evaluator_source: 'regression-fixture',
    assessment_status: 'feedback_only',
    uncertainty: 'Insufficient audio evidence for a complete band.',
  },
  speech_analysis: {
    overall_score: 0,
    alignment_score: 0,
    fluency_score: 0,
    pace_wpm: 0,
    pause_count: 0,
    duration_seconds: null,
    transcript: 'I usually read books in the evening.',
    strengths: [],
    improvements: [],
    words: [],
    pronunciation: { method: 'unavailable', phoneme_level: false, message: 'Not enough evidence.' },
  },
  details: {
    pronunciation: { message: 'Not enough evidence.' },
    grammar_findings: [],
    fluency: { status: 'timing unavailable' },
    filler_words: [],
    filler_events: [],
    speaking_speed_wpm: 0,
    vocabulary: { word_count: 0, unique_word_ratio: null },
    sample_answer: null,
    sample_answer_status: 'unavailable',
    follow_up_questions: [],
    follow_up_source: 'unavailable',
    rag_sources: [],
    recording_available: false,
    model_versions: {},
  },
  word_timings: [],
  recording_url: null,
  forced_alignment: null,
  alignment_job_id: null,
}

test('Speaking result remains usable for nullable feedback and partial metrics', async ({ page }) => {
  await register(page)
  await page.route('**/speaking/evaluate-text', async (route) => route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(nullableSpeakingResponse) }))
  await page.goto('/speaking')
  await expect(page.getByRole('button', { name: 'Use optional transcript fallback' })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Use optional transcript fallback' }).click()
  await page.getByLabel('Optional speaking transcript fallback').fill('I usually read books in the evening.')
  await page.getByRole('button', { name: 'Analyze my speaking' }).click()
  await expect(page.getByText('Not available').first()).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Assessment report', { exact: true })).toBeVisible()
  await expect(page.getByText('Some speaking feedback could not be displayed.')).toHaveCount(0)
  await page.screenshot({ path: '../docs/final/manual-testing/evidence/speaking-assessment-null-feedback.png', fullPage: true })
})

test('Speaking recording lifecycle tolerates repeated stop and navigation cleanup', async ({ page }) => {
  await page.addInitScript(() => {
    class FakeTrack { stop() {} }
    class FakeStream {
      getTracks() { return [new FakeTrack()] }
    }
    class FakeAnalyser {
      fftSize = 32
      getByteTimeDomainData(values: Uint8Array) { values.fill(128) }
    }
    class FakeAudioContext {
      state: AudioContextState = 'running'
      createAnalyser() { return new FakeAnalyser() }
      createMediaStreamSource() { return { connect() {} } }
      close() { if (this.state === 'closed') return Promise.resolve(); this.state = 'closed'; return Promise.resolve() }
    }
    class FakeRecorder {
      static isTypeSupported() { return true }
      state: 'inactive' | 'recording' | 'paused' = 'inactive'
      mimeType = 'audio/webm'
      ondataavailable: ((event: { data: Blob }) => void) | null = null
      onstop: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(_: MediaStream, __?: MediaRecorderOptions) {}
      start() { this.state = 'recording' }
      pause() { this.state = 'paused' }
      resume() { this.state = 'recording' }
      requestData() { this.ondataavailable?.({ data: new Blob(['speech'], { type: 'audio/webm' }) }) }
      stop() { this.requestData(); this.state = 'inactive'; this.onstop?.() }
    }
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => new FakeStream() }, configurable: true })
    Object.defineProperty(window, 'MediaRecorder', { value: FakeRecorder, configurable: true })
    Object.defineProperty(window, 'AudioContext', { value: FakeAudioContext, configurable: true })
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await register(page)
  await page.goto('/speaking')
  await expect(page.getByRole('button', { name: 'Start recording' })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Start recording' }).click()
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByLabel('Your speaking recording playback')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Retake' }).click()
  await page.getByRole('button', { name: 'Start recording' }).click()
  await page.getByRole('button', { name: 'Stop' }).click()
  await page.goto('/dashboard')
  await expect(page.getByText('Practice rhythm')).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: '../docs/final/manual-testing/evidence/speaking-dashboard-lifecycle.png', fullPage: true })
  await page.goto('/history')
  await expect(page.getByRole('heading', { name: 'Assessment History' })).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: '../docs/final/manual-testing/evidence/speaking-history-lifecycle.png', fullPage: true })
  expect(errors.filter((message) => !message.includes('favicon'))).toEqual([])
})
