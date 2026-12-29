import { chromium } from '../frontend/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'

const baseURL = process.env.PHASE06_FRONTEND_URL ?? 'http://127.0.0.1:5174'
const evidenceDir = path.resolve('docs/final/ml-website-verification')
fs.mkdirSync(evidenceDir, { recursive: true })
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await context.newPage()
const consoleErrors = []
const pageErrors = []
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
page.on('pageerror', (error) => pageErrors.push(error.message))

await page.goto(`${baseURL}/register`, { waitUntil: 'domcontentloaded' })
const stamp = Date.now()
await page.getByLabel('Full name').fill('Phase 06 ML Website Learner')
await page.getByLabel('Email address').fill(`phase06-ml-${stamp}@example.test`)
await page.getByLabel('Password').fill('Phase06ML!2026')
await page.getByLabel('Target band').fill('7')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForURL('**/dashboard')

await page.goto(`${baseURL}/learning-plan`, { waitUntil: 'domcontentloaded' })
await page.getByText('ML Research Prediction').click()
for (const name of ['total_clicks', 'active_days', 'unique_resources', 'interaction_count', 'first_active_day', 'max_daily_clicks', 'avg_clicks_per_active_day', 'week1_clicks', 'week2_clicks', 'week3_clicks', 'week4_clicks', 'active_weeks', 'days_since_last_activity']) {
  await page.locator('label').filter({ hasText: name }).locator('input').fill('0.5')
}
await page.getByRole('button', { name: 'Run prediction' }).click()
await page.getByText(/Prediction: Fail\/Withdrawn warning|Prediction: Pass\/Distinction class/).waitFor({ timeout: 30000 })
await page.screenshot({ path: path.join(evidenceDir, 'study-plan-early-warning-ml.png'), fullPage: true })

await page.goto(`${baseURL}/writing`, { waitUntil: 'domcontentloaded' })
const essay = 'Learners should practise consistently because deliberate reading and writing improve confidence. '.repeat(45)
await page.locator('#writing-redesign-response').fill(essay)
await page.getByRole('button', { name: 'Run ML Research Estimate' }).click()
await page.getByText(/Task 2 research estimate:/).waitFor({ timeout: 30000 })
await page.screenshot({ path: path.join(evidenceDir, 'writing-task2-ml.png'), fullPage: true })

await page.goto(`${baseURL}/pronunciation`, { waitUntil: 'domcontentloaded' })
await page.getByText('ML Pronunciation Research').click()
await page.locator('label').filter({ hasText: 'Base phoneme' }).locator('input').fill('AA')
await page.locator('label').filter({ hasText: 'Duration in seconds' }).locator('input').fill('1.2')
await page.getByPlaceholder('Paste 768 values separated by spaces or commas').fill(Array(768).fill('0').join(' '))
await page.getByRole('button', { name: 'Run research inference' }).click()
await page.getByText(/Raw research estimate:/).waitFor({ timeout: 30000 })
await page.screenshot({ path: path.join(evidenceDir, 'pronunciation-ml-feature-vector-only.png'), fullPage: true })

const result = {
  generated_at: new Date().toISOString(),
  routes: ['/learning-plan', '/writing', '/pronunciation'],
  controls_executed: ['Run prediction', 'Run ML Research Estimate', 'Run research inference'],
  pronunciation_mode: 'precomputed feature-vector-only; not live audio-to-Wav2Vec2',
  console_error_count: consoleErrors.length,
  page_error_count: pageErrors.length,
  console_errors: consoleErrors.slice(0, 10),
  page_errors: pageErrors.slice(0, 10),
}
fs.writeFileSync(path.join(evidenceDir, 'website-verification-summary.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8')
console.log(JSON.stringify(result, null, 2))
await browser.close()
