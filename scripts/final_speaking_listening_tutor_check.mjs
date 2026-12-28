import { chromium } from '../frontend/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'

const frontend = process.env.PHASE08_FRONTEND_URL ?? 'http://127.0.0.1:5174'
const evidenceDir = path.resolve('docs/final/manual-testing/evidence')
fs.mkdirSync(evidenceDir, { recursive: true })
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()
const consoleErrors = []
const pageErrors = []
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
page.on('pageerror', (error) => pageErrors.push(error.message))

const stamp = Date.now()
await page.goto(`${frontend}/register`, { waitUntil: 'domcontentloaded' })
await page.getByLabel('Full name').fill('Final Improvement Learner')
await page.getByLabel('Email address').fill(`final-improvement-${stamp}@example.test`)
await page.getByLabel('Password').fill('FinalImprovement!2026')
await page.getByLabel('Target band').fill('7')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForURL('**/dashboard')

await page.goto(`${frontend}/listening`, { waitUntil: 'domcontentloaded' })
await page.getByText(/Question 1 of/).first().waitFor()
const firstQuestionCount = await page.locator('fieldset').count()
await page.screenshot({ path: path.join(evidenceDir, 'final-improvement-listening-question-1.png'), fullPage: true })
await page.getByRole('button', { name: 'Next question' }).click()
await page.getByText(/Question 2 of/).first().waitFor()
const secondQuestionCount = await page.locator('fieldset').count()

await page.goto(`${frontend}/tutor`, { waitUntil: 'domcontentloaded' })
await page.getByLabel('Tutor message').fill('I want improve my English.')
await page.getByRole('button', { name: 'Send' }).click()
await page.getByText('I want to improve my English', { exact: false }).last().waitFor({ timeout: 15_000 })
const teacherLabelVisible = await page.getByText(/English teacher · supported correction/).isVisible()
await page.screenshot({ path: path.join(evidenceDir, 'final-improvement-tutor-correction.png'), fullPage: true })

await page.goto(`${frontend}/speaking`, { waitUntil: 'domcontentloaded' })
await page.getByRole('button', { name: /Analyze my speaking/ }).waitFor()
await page.screenshot({ path: path.join(evidenceDir, 'final-improvement-speaking-retry-state.png'), fullPage: true })

console.log(JSON.stringify({
  listening_one_question_at_a_time: firstQuestionCount === 1 && secondQuestionCount === 1,
  tutor_supported_correction_visible: teacherLabelVisible,
  speaking_workspace_loaded: true,
  console_error_count: consoleErrors.length,
  page_error_count: pageErrors.length,
  console_errors: consoleErrors.slice(0, 5),
  page_errors: pageErrors.slice(0, 5),
}, null, 2))
await browser.close()
