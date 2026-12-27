import { chromium } from '../frontend/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'

const baseURL = process.env.PHASE08_FRONTEND_URL ?? 'http://127.0.0.1:5174'
const outputDir = path.resolve(process.env.PHASE08_SCREENSHOT_DIR ?? 'docs/final/screenshots')
fs.mkdirSync(outputDir, { recursive: true })

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })
const page = await context.newPage()
const consoleErrors = []
const pageErrors = []
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
page.on('pageerror', (error) => pageErrors.push(error.message))

async function capture(name, route = null) {
  if (route) {
    await page.goto(`${baseURL}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForTimeout(1200)
  }
  await page.screenshot({ path: path.join(outputDir, `${name}.png`), fullPage: true })
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
    title: document.title,
  }))
  return { name, route: page.url().replace(baseURL, ''), ...dimensions, horizontalOverflow: Math.max(dimensions.documentWidth, dimensions.bodyWidth) > dimensions.viewport + 2 }
}

const evidence = []
await page.goto(`${baseURL}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 })
await page.waitForTimeout(500)
evidence.push(await capture('01-login'))
await page.goto(`${baseURL}/register`, { waitUntil: 'domcontentloaded', timeout: 30000 })
await page.waitForTimeout(500)
evidence.push(await capture('02-registration'))

const stamp = Date.now()
await page.getByLabel('Full name').fill('Phase Eight Learner')
await page.getByLabel('Email address').fill(`phase08-${stamp}@example.test`)
await page.getByLabel('Password').fill('Phase08!Acceptance2026')
await page.getByLabel('Target band').fill('7')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForURL('**/dashboard', { timeout: 30000 })
await page.waitForTimeout(1500)
evidence.push(await capture('03-dashboard-light'))
const themeButton = page.getByRole('button', { name: 'Switch light or dark' })
if (await themeButton.count()) {
  await themeButton.click()
  await page.waitForTimeout(400)
}
evidence.push(await capture('04-dashboard-dark'))
if (await themeButton.count()) await themeButton.click()

const routes = [
  ['05-speaking', '/speaking'],
  ['06-listening', '/listening'],
  ['07-reading', '/reading'],
  ['08-writing', '/writing'],
  ['09-mock-exam', '/mock-exam'],
  ['10-phoneme-academy', '/phonemes'],
  ['11-pronunciation-lab', '/pronunciation'],
  ['12-study-plan-early-warning', '/learning-plan'],
  ['13-assessment-history', '/history'],
  ['14-grammar-vocabulary', '/grammar-vocabulary'],
  ['15-digital-library', '/library'],
  ['16-ai-tutor', '/tutor'],
]
for (const [name, route] of routes) {
  try { evidence.push(await capture(name, route)) } catch (error) { evidence.push({ name, route, capture_error: error.message }) }
}

await page.goto(`${baseURL}/phonemes`, { waitUntil: 'domcontentloaded', timeout: 30000 })
await page.waitForTimeout(1500)
const startLesson = page.getByRole('button', { name: /Start lesson|Continue lesson|Review lesson/ }).first()
if (await startLesson.count()) {
  await startLesson.click()
  await page.waitForTimeout(1000)
  evidence.push(await capture('17-phoneme-lesson'))
  const radios = page.locator('input[type="radio"]')
  const count = await radios.count()
  for (let index = 0; index < count; index += 1) await radios.nth(index).check()
  const submitQuiz = page.getByRole('button', { name: 'Submit quiz' })
  if (await submitQuiz.count()) {
    await submitQuiz.click()
    await page.waitForTimeout(800)
    evidence.push(await capture('18-phoneme-quiz-result'))
  }
}

await page.goto(`${baseURL}/library`, { waitUntil: 'domcontentloaded', timeout: 30000 })
await page.waitForTimeout(1200)
const bookLink = page.locator('a[href*="/library/books/"], a[href*="/library/reader/"]').first()
const bookOpen = page.getByRole('button', { name: /Read now|Continue reading/ }).first()
if (await bookLink.count()) {
  await bookLink.click()
  await page.waitForTimeout(1500)
  evidence.push(await capture('19-library-reader'))
} else if (await bookOpen.count()) {
  await bookOpen.click()
  await page.waitForTimeout(1500)
  evidence.push(await capture('19-library-reader'))
}

await page.goto(`${baseURL}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 30000 })
await page.waitForTimeout(900)
const tutorLauncher = page.getByRole('button', { name: 'Open AI Tutor' })
if (await tutorLauncher.count()) {
  await tutorLauncher.click()
  await page.waitForTimeout(1400)
  evidence.push(await capture('20-ai-tutor-drawer'))
}

const mobile = await context.newPage()
await mobile.setViewportSize({ width: 390, height: 844 })
await mobile.goto(`${baseURL}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 30000 })
await mobile.waitForTimeout(900)
await mobile.screenshot({ path: path.join(outputDir, '21-mobile-dashboard.png'), fullPage: true })
const mobileDimensions = await mobile.evaluate(() => ({ viewport: window.innerWidth, documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth }))
evidence.push({ name: '21-mobile-dashboard', route: '/dashboard', ...mobileDimensions, horizontalOverflow: Math.max(mobileDimensions.documentWidth, mobileDimensions.bodyWidth) > mobileDimensions.viewport + 2 })

const summary = {
  generated_at: new Date().toISOString(),
  base_url: baseURL,
  screenshots: evidence,
  console_error_count: consoleErrors.length,
  page_error_count: pageErrors.length,
  console_errors: consoleErrors.slice(0, 20),
  page_errors: pageErrors.slice(0, 20),
  all_captured_routes_without_overflow: evidence.filter((item) => !item.capture_error).every((item) => item.horizontalOverflow === false),
}
fs.writeFileSync(path.join(outputDir, 'acceptance-summary.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
console.log(JSON.stringify({ screenshot_count: evidence.length, console_error_count: consoleErrors.length, page_error_count: pageErrors.length, all_captured_routes_without_overflow: summary.all_captured_routes_without_overflow }, null, 2))
await browser.close()
