import { expect, test, type Page } from '@playwright/test'

async function register(page: Page) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await page.goto('/register')
  await page.getByLabel('Full name').fill('Navigation Library Upgrade')
  await page.getByLabel('Email address').fill(`navigation-library-${suffix}@example.test`)
  await page.getByLabel('Password').fill(`Navigation-${suffix}-Valid!`)
  await page.getByRole('button', { name: '6.5', exact: true }).click()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
}

test('navigation, compact Reading, Library organization, and reader controls work live', async ({ page }) => {
  await register(page)
  const sidebar = page.getByRole('complementary', { name: 'Application sidebar' })

  await page.mouse.move(10, 10)
  await sidebar.hover()
  await page.mouse.move(10, 10)
  await expect.poll(async () => sidebar.getAttribute('class'), { timeout: 2_000 }).toContain('approved-dock-collapsed')
  await sidebar.getByRole('button', { name: 'Show navigation' }).click()
  await expect(sidebar.getByRole('button', { name: 'Hide navigation' })).toBeVisible()

  await page.goto('/reading/drill')
  await expect(sidebar.getByRole('link', { name: 'Reading', exact: true })).toHaveAttribute('aria-current', 'page')
  await sidebar.getByRole('button', { name: /More/ }).click()
  await expect(sidebar.getByRole('link', { name: 'History', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sidebar.getByRole('link', { name: 'History', exact: true })).toBeHidden()
  await sidebar.getByRole('button', { name: /More/ }).click()
  await sidebar.getByRole('link', { name: 'History', exact: true }).click()
  await expect(sidebar.getByRole('button', { name: /More/ })).toHaveAttribute('aria-current', 'page')

  await page.goto('/reading')
  await expect(page.getByRole('button', { name: 'Reading setup' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Passage selection' })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Reading setup' }).click()
  await expect(page.getByRole('button', { name: 'Reading setup' })).toHaveAttribute('aria-expanded', 'false')
  await page.getByRole('button', { name: 'Reading setup' }).click()
  await expect(page.getByRole('button', { name: 'Reading setup' })).toHaveAttribute('aria-expanded', 'true')
  const readingAnswer = page.locator('input[type="radio"], input[aria-label^="Answer to question"]').first()
  await expect(readingAnswer).toBeVisible({ timeout: 15_000 })
  if (await readingAnswer.getAttribute('type') === 'radio') await readingAnswer.evaluate((element) => (element as HTMLInputElement).click())
  else await readingAnswer.fill('evidence')
  await page.getByRole('button', { name: 'Submit Reading test' }).click()
  await expect(page.getByRole('region', { name: 'Reading results' })).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: '../docs/final/manual-testing/evidence/navigation-upgrade-assessment-result.png', fullPage: true })

  await page.goto('/dashboard')
  await expect(page.getByText('Practice rhythm')).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: '../docs/final/manual-testing/evidence/navigation-upgrade-dashboard.png', fullPage: true })
  await page.goto('/history')
  await expect(page.getByRole('heading', { name: 'Assessment History' })).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: '../docs/final/manual-testing/evidence/navigation-upgrade-history.png', fullPage: true })

  await page.goto('/library')
  await expect(page.getByRole('heading', { name: 'Full-length books' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('No authorized full-length books are installed')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add your own PDF' })).toHaveAttribute('aria-expanded', 'false')
  await page.getByRole('button', { name: 'Read now' }).first().click()
  await expect(page.getByLabel('Search inside this book')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Reading focus' })).toBeVisible()
  await expect(page.getByText(/Current thumbnail/)).toBeVisible()
  await expect(page.getByLabel(/Reading progress/)).toBeVisible()
  await page.getByRole('button', { name: 'Fit page' }).click()
  await page.getByRole('button', { name: 'Continuous' }).click()
  await expect(page.getByRole('button', { name: 'Continuous' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Two-page book' }).click()
  await expect(page.getByRole('button', { name: 'Two-page book' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Single page' }).click()
  await expect(page.getByRole('button', { name: 'Single page' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Restore position' })).toBeVisible()
  await page.getByRole('button', { name: 'Hide book map' }).evaluate((element) => (element as HTMLButtonElement).click())
  await expect(page.getByRole('button', { name: 'Show book map' })).toBeVisible()
  await page.getByRole('button', { name: 'Reading focus' }).click()
  await expect(page.getByRole('button', { name: 'Exit reading focus' })).toBeVisible()
})

test('changed Reading and Library routes fit the required light/dark viewport matrix', async ({ page }) => {
  await register(page)
  const viewports = [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
  ]
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await page.goto('/reading')
    await expect(page.getByText('Read for evidence.')).toBeVisible({ timeout: 15_000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    await page.screenshot({ path: `../docs/final/manual-testing/evidence/navigation-upgrade-reading-${viewport.width}x${viewport.height}-light.png`, fullPage: true })
    await page.goto('/library')
    await expect(page.getByRole('heading', { name: 'IELTS-Coach booklets' })).toBeVisible({ timeout: 15_000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    await page.screenshot({ path: `../docs/final/manual-testing/evidence/navigation-upgrade-library-${viewport.width}x${viewport.height}-light.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.evaluate(() => localStorage.setItem('ielts-coach-approved-theme', 'dark'))
  await page.goto('/reading')
  await expect(page.getByText('Read for evidence.')).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: '../docs/final/manual-testing/evidence/navigation-upgrade-reading-1440x900-dark.png', fullPage: true })
  await page.goto('/library')
  await expect(page.getByRole('heading', { name: 'IELTS-Coach booklets' })).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: '../docs/final/manual-testing/evidence/navigation-upgrade-library-1440x900-dark.png', fullPage: true })
})
