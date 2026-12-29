import { expect, test, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

async function register(page: Page) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await page.goto('/register')
  await page.getByLabel('Full name').fill('Bottom Navbar Visual Check')
  await page.getByLabel('Email address').fill(`bottom-navbar-${suffix}@example.test`)
  await page.getByLabel('Password').fill(`Navbar-${suffix}-Valid!`)
  await page.getByRole('button', { name: '6.5', exact: true }).click()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
}

const viewports = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
]

test('supplied bottom navbar matches the integrated visual matrix and live behavior', async ({ page }) => {
  const referenceUrl = pathToFileURL(resolve(process.cwd(), '../bottom-navbar.html')).href
  const evidenceRoot = '../docs/final/manual-testing/evidence'

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    for (const viewport of viewports) {
      await page.setViewportSize(viewport)
      await page.goto(referenceUrl)
      await expect(page.locator('#dk')).toBeVisible()
      await page.locator('#dk').screenshot({ path: `${evidenceRoot}/bottom-navbar-reference-${viewport.width}x${viewport.height}-${colorScheme}.png` })
    }
  }

  await register(page)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.evaluate((theme) => localStorage.setItem('ielts-coach-approved-theme', theme), colorScheme)
    for (const viewport of viewports) {
      await page.setViewportSize(viewport)
      await page.goto('/dashboard')
      const navbar = page.getByRole('navigation', { name: 'Main' })
      await expect(navbar).toBeVisible()
      await expect(page.locator('#dk')).toHaveCount(1)
      await expect(page.locator('#dk-tab')).toHaveCount(1)
      await page.locator('#dk').screenshot({ path: `${evidenceRoot}/bottom-navbar-integrated-${viewport.width}x${viewport.height}-${colorScheme}.png` })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/reading/drill')
  const navbar = page.getByRole('navigation', { name: 'Main' })
  await expect(navbar.getByRole('link', { name: 'Reading', exact: true })).toHaveAttribute('aria-current', 'page')
  await navbar.getByRole('button', { name: /More/ }).click()
  await expect(navbar.getByRole('link', { name: 'History', exact: true })).toBeVisible()
  await expect(navbar.getByRole('button', { name: '☀ / ☾ Theme' })).toBeVisible()
  await expect(navbar.getByRole('link', { name: 'Profile and Preferences', exact: true })).toBeVisible()
  await expect(navbar.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(navbar.getByRole('link', { name: 'History', exact: true })).toBeHidden()
  await navbar.getByRole('button', { name: /More/ }).click()
  await page.mouse.click(740, 300)
  await expect(navbar.getByRole('link', { name: 'History', exact: true })).toBeHidden()
  await page.goto('/history')
  await expect(navbar.getByRole('button', { name: /More/ })).toHaveAttribute('aria-current', 'page')
  await page.goto('/library')
  await expect(navbar.getByRole('link', { name: 'Digital Library', exact: true })).toHaveAttribute('aria-current', 'page')
})
