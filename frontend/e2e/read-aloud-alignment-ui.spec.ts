import { expect, test, type Page } from '@playwright/test'

async function register(page: Page) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await page.goto('/register')
  await page.getByLabel('Full name').fill('Read Aloud Alignment Fixture')
  await page.getByLabel('Email address').fill(`read-aloud-${suffix}@example.test`)
  await page.getByLabel('Password').fill(`ReadAloud-${suffix}-Valid!`)
  await page.getByRole('button', { name: '6.5', exact: true }).click()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
}

test('Read-Aloud fixture renders evidence categories and selected-word correction details', async ({ page }) => {
  const passage = 'The colour is in the centre.'
  await page.route('**/reading/passages', (route) => route.fulfill({ json: [{ id: 'read-aloud-fixture', content_version: 'fixture-v1', title: 'Evidence fixture', topic: 'Testing', difficulty: 'intermediate', track: 'academic', category: 'Regression fixture', source: 'test', license: 'test', duration_minutes: 1, passage, questions: [] }] }))
  await page.route('**/reading/passages/read-aloud', (route) => route.fulfill({ status: 404, body: 'not found' }))
  await page.route('**/reading/passages/read-aloud-fixture/read-aloud', (route) => route.fulfill({ json: {
    passage_id: 'read-aloud-fixture',
    session_id: 990001,
    assessment_status: 'feedback_only',
    limitation: 'Transcript and timing only. Pronunciation status: NOT_ENOUGH_EVIDENCE. Confidence, IPA and phoneme evidence are unavailable.',
    forced_alignment: null,
    alignment_job_id: null,
    recording_url: null,
    analysis: {
      overall_score: 80,
      alignment_score: 66.7,
      fluency_score: 80,
      pace_wpm: 120,
      pause_count: 1,
      duration_seconds: 2.5,
      spoken_word_count: 6,
      active_speech_seconds: 1.8,
      pause_duration_seconds: 0.7,
      transcript: 'The color is on the centre centre.',
      strengths: ['Transcript timing is available.'],
      improvements: ['Review the highlighted words.'],
      pronunciation: { method: 'whisper_word_alignment_proxy', phoneme_level: false, phoneme_correctness_available: false, assessment_status: 'NOT_ENOUGH_EVIDENCE', message: 'Word alignment only.' },
      words: [
        { id: 'reference-0', reference: 'the', actual: 'the', status: 'match', classification: 'matched', match_kind: 'exact', reference_index: 0, actual_index: 0, reference_start: 0, reference_end: 3, actual_start: 0, actual_end: 0.2, timestamp_available: true, pronunciation_status: 'NOT_ENOUGH_EVIDENCE' },
        { id: 'reference-1', reference: 'colour', actual: 'color', status: 'match', classification: 'matched', match_kind: 'accepted_variant', reference_index: 1, actual_index: 1, reference_start: 4, reference_end: 10, actual_start: 0.3, actual_end: 0.5, timestamp_available: true, pronunciation_status: 'NOT_ENOUGH_EVIDENCE' },
        { id: 'reference-2', reference: 'is', actual: 'is', status: 'match', classification: 'matched', match_kind: 'exact', reference_index: 2, actual_index: 2, reference_start: 11, reference_end: 13, actual_start: 0.6, actual_end: 0.8, timestamp_available: true, pronunciation_status: 'NOT_ENOUGH_EVIDENCE' },
        { id: 'reference-3', reference: 'in', actual: 'on', status: 'mismatch', classification: 'substituted', match_kind: 'substitution', reference_index: 3, actual_index: 3, reference_start: 14, reference_end: 16, actual_start: 0.9, actual_end: 1.1, timestamp_available: true, uncertainty: 'Transcript token differs from the reference.', pronunciation_status: 'NOT_ENOUGH_EVIDENCE' },
        { id: 'reference-4', reference: 'the', actual: null, status: 'missing', classification: 'skipped', reference_index: 4, reference_start: 17, reference_end: 20, timestamp_available: false, uncertainty: 'The reference token was not present.', pronunciation_status: 'NOT_ENOUGH_EVIDENCE' },
        { id: 'reference-5', reference: 'centre', actual: 'centre', status: 'match', classification: 'matched', match_kind: 'exact', reference_index: 5, actual_index: 4, reference_start: 21, reference_end: 27, actual_start: 1.2, actual_end: 1.4, timestamp_available: true, pronunciation_status: 'NOT_ENOUGH_EVIDENCE' },
        { id: 'actual-5', reference: null, actual: 'centre', status: 'unexpected', classification: 'repeated', match_kind: 'repeated', actual_index: 5, actual_start: 1.5, actual_end: 1.7, timestamp_available: true, pronunciation_status: 'NOT_ENOUGH_EVIDENCE' },
      ],
    },
  } }))

  await register(page)
  await page.goto('/reading/drill')
  await expect(page.getByRole('heading', { name: 'Evidence fixture' })).toBeVisible()
  await page.locator('input[type="file"]').setInputFiles({ name: 'read-aloud-fixture.webm', mimeType: 'audio/webm', buffer: Buffer.from('fixture-audio') })
  await page.getByRole('button', { name: 'Analyze read-aloud' }).click()
  await expect(page.getByText('Initial transcript feedback is ready.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Expected colour; recognized color; matched/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Expected in; recognized on; mismatches/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Repeated', exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Expected in; recognized on; mismatches/ }).click()
  await expect(page.getByText('Word feedback')).toBeVisible()
  await expect(page.getByText('Pronunciation status:')).toBeVisible()
  await page.screenshot({ path: '../docs/final/manual-testing/evidence/read-aloud-alignment-ui-fixture.png', fullPage: true })
})
