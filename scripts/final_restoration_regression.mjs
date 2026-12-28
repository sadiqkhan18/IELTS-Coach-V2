import assert from 'node:assert/strict'
import { chromium } from '../frontend/node_modules/playwright/index.mjs'

const frontend = process.env.PHASE08_FRONTEND_URL ?? 'http://127.0.0.1:5174'
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await context.newPage()
const errors = []
page.on('console', (message) => { if (message.type() === 'error') errors.push(page.url() + ' :: ' + message.text()) })
page.on('pageerror', (error) => errors.push(page.url() + ' :: ' + error.message))

const stamp = Date.now()
await page.goto(frontend + '/register', { waitUntil: 'domcontentloaded' })
await page.getByLabel('Full name').fill('Final Restoration Learner')
await page.getByLabel('Email address').fill('final-restoration-' + stamp + '@example.test')
await page.getByLabel('Password').fill('FinalRestoration!2026')
await page.getByLabel('Target band').fill('7')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForURL('**/dashboard')

await page.waitForSelector('.approved-summary-strip')
assert.equal(await page.locator('.approved-summary-strip > section').count(), 4, 'dashboard summary must have four cells')
assert.equal(await page.locator('.approved-skill-card').count(), 4, 'dashboard must have four skill cards')
assert.equal(await page.getByRole('link', { name: 'Open', exact: true }).count(), 0, 'dashboard must not have redundant Open buttons')
assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'dashboard must not overflow horizontally')

await page.goto(frontend + '/library', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.library-exact-card')
assert.ok((await page.locator('.library-exact-card').count()) >= 1, 'library must render real book cards')
for (const name of ['All', 'Academic', 'General', 'Grammar', 'Vocabulary', 'Reading', 'Writing', 'Speaking', 'Listening', 'Pronunciation', 'Saved']) {
  assert.equal(await page.getByRole('button', { name, exact: true }).count(), 1, 'library filter missing: ' + name)
}
const cardBox = await page.locator('.library-exact-card').first().boundingBox()
const coverBox = await page.locator('.library-exact-card .relative').first().boundingBox()
const libraryCardCount = await page.locator('.library-exact-card').count()
assert.ok(cardBox && cardBox.width >= 180 && cardBox.width < 360, 'library cards must remain compact')
assert.ok(coverBox && coverBox.height / coverBox.width > 1.2 && coverBox.height / coverBox.width < 1.45, 'book covers must remain portrait and undistorted')

await page.goto(frontend + '/phonemes', { waitUntil: 'domcontentloaded' })
await page.getByText('44 lessons · 220 validated quiz questions', { exact: true }).waitFor()
await page.waitForFunction(() => document.querySelectorAll('.phoneme-practice-card').length === 44)
assert.equal(await page.locator('.phoneme-practice-card').count(), 44, 'all 44 phoneme lessons must remain visible')
const phonemeLayout = await page.locator('.phoneme-practice-card').first().evaluate((node) => {
  const parent = node.parentElement
  return parent ? { columns: getComputedStyle(parent).gridTemplateColumns, top: parent.getBoundingClientRect().top } : null
})
assert.ok(phonemeLayout && phonemeLayout.columns.split(' ').length === 4, 'phoneme practice must use four desktop columns')
await page.getByRole('button', { name: 'Start lesson', exact: true }).first().click()
await page.getByText('English explanation', { exact: true }).waitFor()
const lessonHeading = await page.getByText('English explanation', { exact: true }).boundingBox()
const firstPhonemeCard = await page.locator('.phoneme-practice-card').first().boundingBox()
assert.ok(lessonHeading && firstPhonemeCard && lessonHeading.y < firstPhonemeCard.y, 'selected phoneme lesson must precede the card grid')

await page.goto(frontend + '/listening', { waitUntil: 'domcontentloaded' })
await page.getByText(/Question 1 of/).first().waitFor()
assert.equal(await page.locator('fieldset').count(), 1, 'listening must render one active question')
const playbackPanelStyle = await page.locator('section').filter({ hasText: 'Browser speech synthesis' }).evaluate((node) => {
  const style = getComputedStyle(node)
  return { backgroundColor: style.backgroundColor, color: style.color }
})
assert.notEqual(playbackPanelStyle.backgroundColor, 'rgba(0, 0, 0, 0)', 'listening playback panel must have a solid background')
const firstInput = page.locator('fieldset input').first()
await firstInput.check()
await page.getByRole('button', { name: 'Next question', exact: true }).click()
await page.getByText(/Question 2 of/).first().waitFor()
await page.getByRole('button', { name: 'Previous', exact: true }).click()
assert.equal(await page.locator('fieldset input:checked').count(), 1, 'listening answer must persist across navigation')

await page.goto(frontend + '/speaking', { waitUntil: 'domcontentloaded' })
await page.getByRole('button', { name: 'Analyze my speaking', exact: true }).waitFor()
assert.ok(await page.getByText('Start recording', { exact: true }).count() === 1, 'speaking recorder must be present')
await page.setViewportSize({ width: 390, height: 844 })
for (const route of ['/dashboard', '/library', '/phonemes', '/listening', '/speaking']) {
  await page.goto(frontend + route, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(250)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), route + ' must not overflow horizontally on mobile')
}
assert.equal(errors.length, 0, errors.join('\\n'))
console.log(JSON.stringify({
  dashboard_summary_cells: 4,
  dashboard_skill_cards: 4,
  library_cards: libraryCardCount,
  phoneme_lessons: 44,
  listening_one_question_at_a_time: true,
  listening_playback_panel: playbackPanelStyle,
  speaking_workspace_loaded: true,
  console_error_count: errors.length,
}, null, 2))
await browser.close()
