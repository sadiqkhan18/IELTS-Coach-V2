import { chromium } from '../frontend/node_modules/playwright/index.mjs'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const baseURL = 'http://127.0.0.1:5174'
const evidenceDir = fileURLToPath(new URL('../docs/phase07/visual-verification/', import.meta.url))
await mkdir(evidenceDir, { recursive: true })

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()
const consoleErrors = []
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })

const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const email = `phase07-browser-${suffix}@example.test`
const password = `Phase07-${suffix}-Valid!`

await page.goto(`${baseURL}/register`)
await page.getByLabel('Full name').fill('Phase 07 QA Learner')
await page.getByLabel('Email address').fill(email)
await page.getByLabel('Password').fill(password)
await page.getByLabel('Target band').fill('6.5')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForTimeout(1500)
if (!page.url().endsWith('/dashboard')) throw new Error(`registration did not complete: ${page.url()} :: ${await page.locator('body').innerText()}`)
await page.getByText('Practice rhythm').waitFor({ timeout: 10_000 })
await page.screenshot({ path: `${evidenceDir}dashboard-1440x900.png`, fullPage: true })

const mainOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
await page.getByRole('button', { name: 'Open AI Tutor' }).click()
await page.getByRole('dialog', { name: 'AI Tutor' }).getByLabel('Tutor message').fill('Hello')
await page.waitForFunction(() => {
  const button = [...document.querySelectorAll('[role="dialog"] button')].find((item) => item.textContent?.trim() === 'Send')
  return Boolean(button && !button.disabled)
}, null, { timeout: 60_000 })
await page.getByRole('dialog', { name: 'AI Tutor' }).getByRole('button', { name: 'Send' }).click()
await page.getByText('Hi, Phase! How are you today?').waitFor({ timeout: 10_000 })
const tutorVisibleResponse = await page.getByText('Hi, Phase! How are you today?').isVisible()
await page.screenshot({ path: `${evidenceDir}tutor-drawer-1440x900.png`, fullPage: true })
await page.getByRole('button', { name: 'Close AI Tutor' }).click()

for (const route of ['/speaking', '/listening', '/reading', '/writing', '/phonemes', '/library', '/history', '/grammar-vocabulary']) {
  await page.goto(`${baseURL}${route}`)
  await page.waitForTimeout(500)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  if (overflow) consoleErrors.push(`horizontal-overflow:${route}`)
}

await page.goto(`${baseURL}/library`)
await page.getByText('Choose a source and open the page.').waitFor({ timeout: 10_000 })
await page.getByRole('button', { name: 'Read now' }).first().click()
await page.getByLabel('Search inside this book').waitFor({ timeout: 10_000 })
await page.getByLabel('Search inside this book').fill('the')
await page.getByRole('button', { name: 'Search PDF' }).click()
await page.getByText(/Found \d+ page/).waitFor({ timeout: 10_000 })
await page.getByLabel('Bookmark this page').fill('Phase 07 QA bookmark')
await page.getByRole('button', { name: 'Bookmark page' }).click()
await page.getByText(/Bookmark saved for page/).waitFor({ timeout: 10_000 })
const libraryVerified = true

await page.setViewportSize({ width: 390, height: 844 })
await page.goto(`${baseURL}/dashboard`)
await page.getByText('Practice rhythm').waitFor({ timeout: 10_000 })
await page.screenshot({ path: `${evidenceDir}dashboard-390x844.png`, fullPage: true })
const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

console.log(JSON.stringify({ registered: true, tutorVisibleResponse, libraryVerified, mainOverflow, mobileOverflow, consoleErrorCount: consoleErrors.length }))
await browser.close()
