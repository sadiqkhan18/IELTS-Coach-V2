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
await page.getByLabel('Full name').fill('Library Speaking Check')
await page.getByLabel('Email address').fill('library-speaking-check-' + stamp + '@example.test')
await page.getByLabel('Password').fill('LibrarySpeakingCheck!2026')
await page.getByLabel('Target band').fill('7')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForURL('**/dashboard')

await page.goto(frontend + '/library', { waitUntil: 'domcontentloaded' })
await page.getByRole('heading', { name: 'Digital Library', exact: true }).waitFor()
await page.locator('.library-exact-grid .library-exact-card').first().waitFor()
assert.equal(await page.locator('.library-filter-card').count(), 1, 'library filter card must be present')
assert.equal(await page.locator('.library-upload-card').count(), 1, 'inline library upload card must be present')
assert.equal(await page.locator('#library-file').count(), 1, 'library PDF chooser must be present')
const sharedOrPrivateCount = await page.locator('.library-exact-card').count()
assert.ok(sharedOrPrivateCount >= 18, 'existing shared catalogue must remain populated')
const gridColumns = await page.locator('.library-exact-grid').evaluate((node) => getComputedStyle(node).gridTemplateColumns.trim().split(/\s+/).length)
assert.equal(gridColumns, 4, 'desktop library catalogue must use four columns')
const coverRatio = await page.locator('.library-exact-cover .relative').first().evaluate((node) => { const box = node.getBoundingClientRect(); return box.height / box.width })
assert.ok(coverRatio > 1.2 && coverRatio < 1.45, 'book covers must remain portrait and undistorted')
for (const name of ['All', 'Academic', 'General', 'Grammar', 'Vocabulary', 'Reading', 'Writing', 'Speaking', 'Listening', 'Pronunciation', 'Saved']) {
  assert.equal(await page.getByRole('button', { name, exact: true }).count(), 1, 'library filter missing: ' + name)
}
await page.getByRole('button', { name: 'Academic', exact: true }).click()
await page.getByRole('button', { name: 'All', exact: true }).click()

await page.goto(frontend + '/speaking', { waitUntil: 'domcontentloaded' })
await page.getByRole('button', { name: 'Analyze my speaking', exact: true }).waitFor()
assert.equal(await page.locator('.speaking-restored-layout').count(), 1, 'speaking restored layout must be present')
assert.equal(await page.locator('.speaking-topic-card').count(), 1, 'speaking cue card must be present')
assert.equal(await page.locator('.speaking-workspace-card').count(), 1, 'speaking must have one main workspace card')
assert.equal(await page.getByText('Start recording', { exact: true }).count(), 1, 'actual recorder must remain available')
const speakingOrder = await page.locator('.speaking-restored-layout').evaluate((node) => ['.speaking-topic-card', '.speaking-workspace-card', '.speaking-history-card'].map((selector) => { const child = node.querySelector(selector); return { selector, top: child ? Math.round(child.getBoundingClientRect().top) : -1 } }))
assert.ok(speakingOrder.find((item) => item.selector === '.speaking-workspace-card').top < speakingOrder.find((item) => item.selector === '.speaking-history-card').top, 'speaking history must be below the main workspace')

for (const [width, height] of [[1440, 900], [1366, 768], [1280, 720], [390, 844]]) {
  await page.setViewportSize({ width, height })
  for (const route of ['/library', '/speaking']) {
    await page.goto(frontend + route, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(500)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), route + ' must not overflow horizontally at ' + width)
  }
}

assert.equal(errors.length, 0, errors.join('\n'))
console.log(JSON.stringify({ library_cards: sharedOrPrivateCount, library_desktop_columns: gridColumns, cover_ratio: Number(coverRatio.toFixed(3)), speaking_single_workspace: true, mobile_overflow: false, console_error_count: errors.length }, null, 2))
await context.close()
await browser.close()
