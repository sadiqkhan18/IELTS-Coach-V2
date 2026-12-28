import { chromium } from '../frontend/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'

const baseURL = process.env.PHASE08_FRONTEND_URL ?? 'http://127.0.0.1:5174'
const evidenceDir = path.resolve(process.env.MANUAL_EVIDENCE_DIR ?? 'docs/final/manual-testing/evidence')
fs.mkdirSync(evidenceDir, { recursive: true })
const viewports = [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [390, 844], [1440, 1000]]
const routes = [
  ['speaking', '/speaking'], ['reading', '/reading'], ['writing', '/writing'], ['listening', '/listening'],
  ['library', '/library'], ['mock', '/mock-exam'], ['phonemes', '/phonemes'], ['pronunciation', '/pronunciation'],
  ['study-plan', '/learning-plan'], ['history', '/history'], ['grammar-vocabulary', '/grammar-vocabulary'],
]
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await context.newPage()
const consoleErrors = []
const pageErrors = []
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
page.on('pageerror', (error) => pageErrors.push(error.message))

await page.goto(`${baseURL}/register`, { waitUntil: 'domcontentloaded', timeout: 30000 })
const stamp = Date.now()
await page.getByLabel('Full name').fill('Manual Acceptance Learner')
await page.getByLabel('Email address').fill(`manual-acceptance-${stamp}@example.test`)
await page.getByLabel('Password').fill('ManualAcceptance!2026')
await page.getByLabel('Target band').fill('7')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForURL('**/dashboard', { timeout: 30000 })

const evidence = []
async function measure(name, route, screenshotName) {
  await page.goto(`${baseURL}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.waitForTimeout(700)
  const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth }))
  await page.screenshot({ path: path.join(evidenceDir, screenshotName), fullPage: true })
  evidence.push({ name, route, ...dimensions, horizontalOverflow: Math.max(dimensions.documentWidth, dimensions.bodyWidth) > dimensions.viewport + 2 })
}

for (const [width, height] of viewports) {
  await page.setViewportSize({ width, height })
  await measure(`dashboard-light-${width}x${height}`, '/dashboard', `after-dashboard-light-${width}x${height}.png`)
  const themeButton = page.getByRole('button', { name: 'Switch light or dark' })
  if (await themeButton.count()) await themeButton.click()
  await page.waitForTimeout(250)
  await page.screenshot({ path: path.join(evidenceDir, `after-dashboard-dark-${width}x${height}.png`), fullPage: true })
  if (await themeButton.count()) await themeButton.click()
}

await page.setViewportSize({ width: 1440, height: 900 })
for (const [name, route] of routes) await measure(name, route, `route-${name}-1440x900.png`)

await page.goto(`${baseURL}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 30000 })
await page.waitForTimeout(500)
const tutor = page.getByRole('button', { name: 'Open AI Tutor' })
if (await tutor.count()) {
  await tutor.click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(evidenceDir, 'tutor-drawer-1440x900.png'), fullPage: true })
}

const browserCapabilities = await page.evaluate(() => ({
  mediaDevices: Boolean(navigator.mediaDevices?.getUserMedia),
  mediaRecorder: 'MediaRecorder' in window,
  speechSynthesis: 'speechSynthesis' in window,
}))
const summary = {
  generated_at: new Date().toISOString(),
  viewports,
  route_count: evidence.length,
  evidence,
  console_error_count: consoleErrors.length,
  page_error_count: pageErrors.length,
  console_errors: consoleErrors.slice(0, 10),
  page_errors: pageErrors.slice(0, 10),
  browser_capabilities: browserCapabilities,
  no_measured_horizontal_overflow: evidence.every((item) => item.horizontalOverflow === false),
}
fs.writeFileSync(path.join(evidenceDir, 'final-browser-summary.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
console.log(JSON.stringify({ route_count: evidence.length, console_error_count: consoleErrors.length, page_error_count: pageErrors.length, no_measured_horizontal_overflow: summary.no_measured_horizontal_overflow, browser_capabilities: browserCapabilities }, null, 2))
await browser.close()
