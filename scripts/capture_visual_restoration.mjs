import { chromium } from '../frontend/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = path.resolve('.')
const outputRoot = path.join(root, 'docs/final/visual-restoration')
const captureDir = process.env.VISUAL_CAPTURE_DIR ?? 'baseline'
const baselineDir = path.join(outputRoot, captureDir)
const referenceDir = path.join(outputRoot, 'approved-reference')
fs.mkdirSync(baselineDir, { recursive: true })
fs.mkdirSync(referenceDir, { recursive: true })

const frontend = process.env.PHASE08_FRONTEND_URL ?? 'http://127.0.0.1:5174'
const original = `${pathToFileURL(path.join(root, 'ielts-coach-3d (1).html')).href}#`
const pages = [
  ['dashboard', '/dashboard'],
  ['digital-library', '/library'],
  ['phoneme-practice', '/phonemes'],
  ['speaking', '/speaking'],
  ['listening', '/listening'],
  ['reading', '/reading'],
  ['writing', '/writing'],
  ['pronunciation-lab', '/pronunciation'],
  ['early-warning', '/learning-plan'],
  ['history', '/history'],
  ['grammar-vocabulary', '/grammar-vocabulary?tab=grammar'],
  ['ai-tutor', '/tutor'],
]

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await context.newPage()
const errors = []
page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()} :: ${message.text()}`) })
page.on('pageerror', (error) => errors.push(`${page.url()} :: ${error.message}`))

for (const [name] of pages) {
  await page.goto(`${original}${name === 'digital-library' ? 'digital-library' : name === 'phoneme-practice' ? 'phonemes' : name === 'early-warning' ? 'study-plan' : name}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(150)
  await page.screenshot({ path: path.join(referenceDir, `${name}-1440x900.png`), fullPage: true })
}

const stamp = Date.now()
await page.goto(`${frontend}/register`, { waitUntil: 'domcontentloaded' })
await page.getByLabel('Full name').fill('Visual Restoration Learner')
await page.getByLabel('Email address').fill(`visual-restoration-${stamp}@example.test`)
await page.getByLabel('Password').fill('VisualRestoration!2026')
await page.getByLabel('Target band').fill('7')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForURL('**/dashboard')

for (const [name, route] of pages) {
  await page.goto(`${frontend}${route}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(baselineDir, `${name}-1440x900.png`), fullPage: true })
}

await page.setViewportSize({ width: 390, height: 844 })
for (const [name, route] of pages.slice(0, 5)) {
  await page.goto(`${frontend}${route}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(baselineDir, `${name}-390x844.png`), fullPage: true })
}

fs.writeFileSync(path.join(outputRoot, `${captureDir}-capture.json`), JSON.stringify({
  frontend,
  viewports: ['1440x900', '390x844'],
  pages: pages.map(([name]) => name),
  console_error_count: errors.length,
  console_errors: errors.slice(0, 10),
}, null, 2))
await browser.close()
