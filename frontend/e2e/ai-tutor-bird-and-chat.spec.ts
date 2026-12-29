import { expect, test, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

async function registerLearner(page: Page) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await page.goto('/register')
  await page.getByLabel('Full name').fill('Tutor Bird E2E Learner')
  await page.getByLabel('Email address').fill(`tutor-bird-${suffix}@example.test`)
  await page.getByLabel('Password').fill(`TutorBird-${suffix}-Valid!`)
  await page.getByRole('button', { name: '6.5', exact: true }).click()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
}

test('animated Tutor bird, fresh chats, history selection and owned deletion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(pathToFileURL(resolve(process.cwd(), '../ask-tutor-bird.html')).href)
  await expect(page.locator('.fab.bird')).toBeVisible()
  await page.locator('.fab.bird').screenshot({ path: '../docs/final/ai-tutor-bird-reference-1440x900.png' })
  await registerLearner(page)
  await expect(page.getByTestId('tutor-bird-launcher')).toBeVisible()
  await page.getByTestId('tutor-bird-launcher').screenshot({ path: '../docs/final/ai-tutor-bird-launcher-1440x900.png' })

  await page.getByTestId('tutor-bird-launcher').click()
  const drawer = page.getByRole('dialog', { name: 'AI Tutor' })
  await expect(drawer.locator('.tutor-bird-avatar')).toBeVisible()
  await drawer.getByLabel('Tutor message').fill('Hello')
  await drawer.getByRole('button', { name: 'Send' }).click()
  await expect(drawer.getByText('Hi, Tutor! How are you today?')).toHaveCount(1, { timeout: 15_000 })
  await page.waitForFunction(() => performance.getEntriesByType('measure').some((entry) => entry.name.startsWith('tutor-render-')), undefined, { timeout: 5_000 })
  const renderMs = await page.evaluate(() => Math.round((performance.getEntriesByType('measure').find((entry) => entry.name.startsWith('tutor-render-'))?.duration ?? 0) * 100) / 100)
  console.log(`Tutor frontend response-to-paint: ${renderMs} ms`)
  await drawer.screenshot({ path: '../docs/final/ai-tutor-drawer-response-1440x900.png' })

  const ownerToken = await page.evaluate(() => localStorage.getItem('ielts_coach_token'))
  const ownerChats = await page.request.get('http://127.0.0.1:8001/tutor/conversations', { headers: { Authorization: `Bearer ${ownerToken}` } })
  const ownerConversation = (await ownerChats.json() as Array<{ id: number }>)[0]
  const otherSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const otherRegistration = await page.request.post('http://127.0.0.1:8001/auth/register', { data: { full_name: 'Other Tutor Owner', email: `other-tutor-${otherSuffix}@example.test`, password: `OtherTutor-${otherSuffix}-Valid!`, target_band: 6.5 } })
  const otherToken = (await otherRegistration.json() as { access_token: string }).access_token
  const crossOwnerDelete = await page.request.delete(`http://127.0.0.1:8001/tutor/conversations/${ownerConversation.id}`, { headers: { Authorization: `Bearer ${otherToken}` } })
  expect(crossOwnerDelete.status()).toBe(404)

  await drawer.getByRole('button', { name: 'New Chat' }).click()
  await expect(drawer.getByText('Hi, Tutor! How are you today?')).toHaveCount(0)
  await expect(drawer.getByText('Start a fresh chat')).toBeVisible()

  await drawer.getByRole('button', { name: 'Chats / History' }).click()
  await expect(drawer.getByRole('button', { name: /Hello/ }).first()).toBeVisible({ timeout: 15_000 })
  await drawer.getByRole('button', { name: /Hello/ }).first().click()
  await expect(drawer.getByText('Hi, Tutor! How are you today?')).toHaveCount(1)

  page.once('dialog', async (dialog) => {
    expect(dialog.message()).toBe('Delete this conversation?')
    await dialog.accept()
  })
  await drawer.getByRole('button', { name: /Delete Hello/ }).click()
  await expect(drawer.getByText('Start a fresh chat')).toBeVisible()
  await expect(drawer.getByRole('button', { name: /Delete Hello/ })).toHaveCount(0)
  await drawer.getByRole('button', { name: 'Close AI Tutor' }).click()
  await page.getByTestId('tutor-bird-launcher').click()
  await expect(page.getByRole('dialog', { name: 'AI Tutor' }).getByText('Start a fresh chat')).toBeVisible()
})
