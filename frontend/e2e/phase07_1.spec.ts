import { expect, test, type Page } from '@playwright/test'

async function registerLearner(page: Page) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await page.goto('/register')
  await page.getByLabel('Full name').fill('Phase 07.1 E2E Learner')
  await page.getByLabel('Email address').fill(`phase071-e2e-${suffix}@example.test`)
  await page.getByLabel('Password').fill(`Phase071-${suffix}-Valid!`)
  await page.getByRole('button', { name: '6.5', exact: true }).click()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByText('Practice rhythm')).toBeVisible()
}

async function seedVocabulary(page: Page) {
  const token = await page.evaluate(() => localStorage.getItem('ielts_coach_token'))
  if (!token) throw new Error('The isolated E2E learner did not receive an access token.')
  for (const word of ['accurate', 'adapt', 'allocate', 'analyse']) {
    const response = await page.request.post('http://127.0.0.1:8001/vocabulary/notebook', {
      headers: { Authorization: `Bearer ${token}` },
      data: { word, source_module: 'phase07_1_e2e', source_context: 'Isolated regression fixture.' },
    })
    expect(response.ok()).toBeTruthy()
  }
}

test.describe('Phase 07.1 authenticated browser regression', () => {
  test('registration, approved sidebar, More menu, and floating Tutor greeting', async ({ page }) => {
    await registerLearner(page)

    const sidebar = page.getByRole('complementary', { name: 'Application sidebar' })
    for (const label of ['Dashboard', 'Speaking', 'Reading', 'Writing', 'Listening', 'Digital Library']) {
      await expect(sidebar.getByRole('link', { name: label, exact: true })).toBeVisible()
    }
    await sidebar.getByRole('button', { name: /More/ }).click()
    for (const label of ['Mock test', 'Phoneme practice', 'Pronunciation lab', 'Study plan and early warning', 'History', 'Grammar & Vocabulary']) {
      await expect(sidebar.getByRole('link', { name: label, exact: true })).toBeVisible()
    }

    await page.getByRole('button', { name: 'Open AI Tutor' }).click()
    const drawer = page.getByRole('dialog', { name: 'AI Tutor' })
    await drawer.getByLabel('Tutor message').fill('Hello')
    await drawer.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByText('Hi, Phase! How are you today?')).toBeVisible({ timeout: 15_000 })
    await drawer.getByRole('button', { name: 'Close AI Tutor' }).click()
    await expect(drawer).toBeHidden()
  })

  test('Reading and Grammar activities submit through the live API', async ({ page }) => {
    await registerLearner(page)

    await page.goto('/reading')
    await expect(page.getByText('Read for evidence.')).toBeVisible()
    const readingAnswer = page.locator('input[type="radio"], input[aria-label^="Answer to question"]').first()
    await expect(readingAnswer).toBeVisible({ timeout: 15_000 })
    if (await readingAnswer.getAttribute('type') === 'radio') {
      await readingAnswer.evaluate((element) => (element as HTMLInputElement).click())
    } else {
      await readingAnswer.fill('evidence')
    }
    await page.getByRole('button', { name: 'Submit Reading test' }).click()
    await expect(page.getByRole('region', { name: 'Reading results' })).toBeVisible({ timeout: 15_000 })

    await page.goto('/grammar-vocabulary')
    await expect(page.getByRole('button', { name: 'Start grammar practice' })).toBeVisible()
    await page.getByRole('button', { name: 'Start grammar practice' }).click()
    await expect(page.getByText(/Question 1 of/)).toBeVisible()
    await page.getByRole('radio').first().check()
    await page.getByRole('button', { name: 'Submit answers' }).click()
    await expect(page.getByText(/Practice result .* percentage only/)).toBeVisible({ timeout: 15_000 })
  })

  test('Vocabulary quiz, Phoneme practice, Library PDF search/bookmark, and mobile layout', async ({ page }) => {
    await registerLearner(page)
    await seedVocabulary(page)

    await page.goto('/grammar-vocabulary?tab=vocabulary')
    await page.getByRole('tab', { name: 'quiz', exact: true }).click()
    await page.getByRole('button', { name: 'Start quiz' }).click()
    const vocabularyQuestions = page.locator('fieldset')
    await expect(vocabularyQuestions).toHaveCount(4)
    for (let index = 0; index < await vocabularyQuestions.count(); index += 1) {
      await vocabularyQuestions.nth(index).getByRole('radio').first().check()
    }
    await page.getByRole('button', { name: 'Submit quiz' }).click()
    await expect(page.getByText(/correct\. Review the missed words/)).toBeVisible({ timeout: 15_000 })

    await page.goto('/phonemes')
    await expect(page.getByText('44 lessons')).toBeVisible()
    await page.getByRole('button', { name: 'Start lesson' }).first().click()
    await expect(page.getByRole('heading', { name: 'Lesson quiz' })).toBeVisible()
    const phonemeQuestions = page.locator('fieldset')
    for (let index = 0; index < await phonemeQuestions.count(); index += 1) {
      await phonemeQuestions.nth(index).getByRole('radio').first().check()
    }
    await page.getByRole('button', { name: 'Submit quiz' }).click()
    await expect(page.getByText(/correct/).last()).toBeVisible({ timeout: 15_000 })

    await page.goto('/library')
    await expect(page.getByRole('heading', { name: 'IELTS-Coach booklets' })).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: 'Read now' }).first().click()
    await expect(page.getByLabel('Search inside this book')).toBeVisible({ timeout: 15_000 })
    await page.getByLabel('Search inside this book').fill('the')
    await page.getByRole('button', { name: 'Search PDF' }).click()
    await expect(page.getByText(/Found \d+ page/)).toBeVisible({ timeout: 15_000 })
    await page.getByLabel('Bookmark this page').fill('Phase 07.1 E2E bookmark')
    await page.getByRole('button', { name: 'Bookmark page' }).click()
    await expect(page.getByText(/Bookmark saved for page/)).toBeVisible({ timeout: 15_000 })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/dashboard')
    await expect(page.getByText('Practice rhythm')).toBeVisible()
    const mobileWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(mobileWidth).toBeLessThanOrEqual(390)
  })
})
